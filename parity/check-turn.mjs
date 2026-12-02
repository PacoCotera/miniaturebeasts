// The world turn's stream, the reference's own regionTurn beside the rewrite's turn, for each of the 83 saves (rewrite-turn-stream-1). The reference's page loads the save as it is, the Probe's partner is taken
// off (none is along in the rewrite: a cliff edge, a wade and an earth bank are not crossed), then regionTurn runs for three nights, t, t + 1 and t + 2, each with the same marked cells laid in (when
// MARKS is set: a few cells of the save's places, in the order the reference's turnPending gives). The rewrite opens the same save and runs turn_stream_run for the same nights. Compared after each night:
// the realm's creatures cell by cell and cave flag by cave flag (the first n the save lists: the young and a missing kind's herd come at the end of the reference's list and are not built here, so they
// move none of these draws).
// usage: node parity/check-turn.mjs [<label> ...]     labels: bug-NN, loop-NN, owner-NN (parity/rerun-all-12.sh's); none: all. Prints one JSON line a save and a total.
import { readFileSync, readdirSync } from 'node:fs';
import { page_from_save } from './ref-from-save.mjs';
import { save_convert } from '../src/convert/convert.mjs';
import { set_build, SET_OK } from '../src/store/set.mjs';
import { set_files_at, cells_of_save } from './set-files-at.mjs';
import { resume_open } from '../src/rules/resume.mjs';
import { game_new } from '../src/state/game.mjs';
import { trip_set_turn } from '../src/state/bay.mjs';
import { turn_stream_run } from '../src/rules/turn-stream.mjs';
import { SAVE_OK } from '../src/data/save-limits.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const lines = (name) => readFileSync(ROOT + '.scratch/' + name, 'utf8').split('\n').filter((l) => l.length > 0);
const LISTS = { bug: lines('bugsaves.txt'), loop: lines('loopsaves.txt'), owner: lines('owner-saves.txt') };
const NIGHTS = 3;

function labels_all() {
  return readdirSync(ROOT + '.scratch/parity12').filter((f) => /^(bug|loop|owner)-[0-9]+\.json$/.test(f)).map((f) => f.replace(/\.json$/, '')).sort();
}

function save_of(label) {
  const family = label.slice(0, label.lastIndexOf('-'));
  const n = parseInt(label.slice(label.lastIndexOf('-') + 1), 10);
  return LISTS[family][n - 1];
}

// What the reference's creatures are after each night: [id, cell, cave] of the first n the save listed.
const REF_RUN = `JSON.stringify((() => {
  const R = regionById(S, S.here), n0 = S.cr.length, t0 = S.turn, out = [];
  if (S.exp) S.exp.pt = null;
  const last = { trail: [], entered: S.lastEntered || [] }, far = c => awayFromLast(c, last);
  for (let k = 0; k < ${NIGHTS}; k++) {
    regionTurn(R, t0 + k, { trail: [], storm: [] }, far);
    out.push(S.cr.slice(0, n0).map(w => [w.id, w.c, w.cv ? 1 : 0]));
  }
  return { t0, n0, seed: S.seed, rseed: R.seed, out };
})())`;

function one(label) {
  const file = save_of(label);
  const p = page_from_save(file);
  const ref = JSON.parse(p.run(REF_RUN));
  const converted = save_convert(json(file), Date.UTC(2026, 11, 1));
  if (converted.err !== SAVE_OK) return { label, error: 'convert ' + converted.err };
  const built = set_build(set_files_at(ref.seed, null, cells_of_save(converted.record)));
  if (built.err !== SET_OK) return { label, error: 'set ' + built.err + ' ' + built.what };
  const g = game_new();
  const opened = resume_open(converted.record, g, built.world);
  if (opened !== SAVE_OK) return { label, error: 'open ' + opened };
  const r = g.roster;
  const res = { label, creatures: r.n, ref_creatures: ref.n0, seed_same: ref.seed === ref.rseed, turn_same: g.trip.turn === ref.t0, moved: 0, wrong: 0, first_wrong: null };
  const start = Array.from(r.cell.slice(0, r.n));
  for (let k = 0; k < NIGHTS; k++) {
    trip_set_turn(g.trip, ref.t0 + k, g.trip.camps);
    turn_stream_run(g);
    for (let i = 0; i < ref.n0 && i < r.n; i++) {
      const want = ref.out[k][i];
      if (r.id[i] !== want[0] || r.cell[i] !== want[1] || r.cv[i] !== want[2]) {
        res.wrong++;
        if (res.first_wrong === null) res.first_wrong = { night: k, i, rewrite: [r.id[i], r.cell[i], r.cv[i]], ref: want };
      }
    }
  }
  for (let i = 0; i < r.n; i++) if (r.cell[i] !== start[i]) res.moved++;
  return res;
}

const want = process.argv.length > 2 ? process.argv.slice(2) : labels_all();
let bad = 0;
let moving = 0;
for (const label of want) {
  const res = one(label);
  if (res.error || res.wrong > 0 || res.creatures !== res.ref_creatures || !res.seed_same || !res.turn_same) bad++;
  if (res.moved > 0) moving++;
  console.log(JSON.stringify(res));
}
console.log(JSON.stringify({ saves: want.length, differ: bad, saves_with_a_creature_that_moves: moving }));
