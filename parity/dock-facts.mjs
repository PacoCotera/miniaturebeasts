// What the step 9e comparison reads of the rewrite and how it compares the Station's part: the rewrite's stored save decoded in node (store/save, state/restore: the same decode the page's own reload uses) into a
// game record, the hold's pods and the crates of the Bay in the reference's spelling (parity/crate-whole.mjs), and the Station's part of the shared old save with its real times and the Companion's id left out.
import { readFileSync } from 'node:fs';
import { place_new, place_view, PLACE_VIEW_OK } from '../src/store/place.mjs';
import { place_json_bytes } from '../tools/place-pack.mjs';
import { tile_set } from './set-files.mjs';
import { level_make } from '../src/store/level.mjs';
import { realm_load, REALM_OK } from '../src/store/realm.mjs';
import { realm_json_bytes } from '../tools/seed-pack.mjs';
import { world_new, world_add } from '../src/state/world.mjs';
import { game_new } from '../src/state/game.mjs';
import { restore_load } from '../src/state/restore.mjs';
import { codec_read } from '../src/store/save/codec.mjs';
import { SAVE_OK } from '../src/data/save-limits.mjs';
import { WORD_GROUND } from '../src/data/hold-words.mjs';
import { POD_MAX, NO_CELL } from '../src/data/hold.mjs';
import { NO_LOIKA } from '../src/data/night.mjs';
import { pod_id_text } from '../src/data/pod-id.mjs';
import { NAME_MAX } from '../src/data/dock.mjs';
import { loika_name_of } from '../src/data/loika-names.mjs';

const ROOT = new URL('../baked/', import.meta.url).pathname;
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const HOW_WORD = ['ground', 'slab', 'night'];
const PLACES = ['g7-35-52', 'g7-36-52', 'g7-37-52', 'g7-35-53'];   // cells 195, 196, 197, 211 of the realm of seed 1

// The world of the replay's four places.
export function world_of_chain() {
  const realm = realm_load(realm_json_bytes(json(ROOT + 'realm.json')));
  const walk = { blocked: tile_set().blocked };
  if (realm.err !== REALM_OK) throw new Error('a baked file is not whole');
  const w = world_new(realm.realm);
  for (const name of PLACES) {
    const place = place_new();
    if (place_view(place_json_bytes(json(ROOT + 'places/' + name + '.json')), place) !== PLACE_VIEW_OK) throw new Error('place ' + name + ' is not whole');
    world_add(w, place.cell, level_make(place, walk.blocked));
  }
  return w;
}

// The rewrite's game as its own stored save holds it (the page saves after each press), or null when the save does not read.
export function game_of_save(text, w) {
  const read = codec_read(text);
  if (read.err !== SAVE_OK) return null;
  const g = game_new();
  restore_load(read.record, g, w);
  return g;
}

// The pods in the case, in the reference's spelling (ref-9e-lines.mjs `cargo_of`).
export function cargo_of_game(g) {
  const h = g.hold, out = [];
  for (let i = 0; i < h.pod_n; i++) {
    const her = h.pod_loika[i] !== NO_LOIKA;
    out.push({ id: pod_id_text(h.pod_idk[i], h.pod_ida[i], h.pod_idb[i]), how: HOW_WORD[h.pod_how[i]], g: WORD_GROUND[h.pod_ground[i]], gs: her ? null : h.pod_gs[i], k: h.pod_cell[i] === NO_CELL ? null : String(h.pod_cell[i]), d: h.pod_day[i],
      loika: her ? String(h.pod_loika[i]) : null, nm: her ? loika_name_of(h.pod_name[i]) : null, bx: her ? h.pod_bx[i] : null, by: her ? h.pod_by[i] : null });
  }
  return out;
}

export const POD_ROWS = POD_MAX;

// What the rewrite's Companion holds of the Station's mibis, as the recorder reads it off the reference's S (ref-9e-lines.mjs `companion_facts`): who, their kind, birth and name, who is with him, the numbers taken.
export function companion_of_game(g) {
  const d = g.dock, row = NAME_MAX + 1, mibis = [];
  for (let i = 0; i < d.mibi_n; i++) {
    let name = '';
    for (let c = 0; c < NAME_MAX && d.mibi_name[i * row + c] !== 0; c++) name += String.fromCharCode(d.mibi_name[i * row + c]);
    mibis.push({ id: d.mibi_id[i], sp: d.mibi_sp[i], name, born: d.mibi_born[i] });
  }
  return { mibis, carried: Array.from(d.carried.subarray(0, d.carried_n)), dock_seen: d.dock_seen, carry_seen: d.carry_seen };
}

// ---- the Station's part ----
// Real times: the clock of the Companion's dock, of the sitting, of the room, of the door and the log's stamps: left out on both sides, as is the Companion's id and the world's id (spelled in the crate ids).
const TIMES = new Set(['at', 'since', 'roomSince', 'doorAt', 'stamp', 'ts', 'sinceFloor', 'saved', 'seen']);
export function scrub(value, ids) {
  let text = JSON.stringify(value, (k, v) => (TIMES.has(k) ? undefined : v));
  for (const id of ids.filter(Boolean)) text = text.split(id).join('<id>');
  return JSON.parse(text);
}

// Every path where two scrubbed documents differ: [path, reference, rewrite] each.
export function diff(a, b, path = '', out = []) {
  if (JSON.stringify(a) === JSON.stringify(b)) return out;
  const plain = (v) => v !== null && typeof v === 'object';
  if (!plain(a) || !plain(b) || Array.isArray(a) !== Array.isArray(b)) { out.push([path || '.', a, b]); return out; }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) diff(a[k], b[k], path + (Array.isArray(a) ? '[' + k + ']' : '.' + k), out);
  return out;
}
