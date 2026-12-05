// Row 26 of docs/maintainability.md (section 7.5): every entry of every art pack is read by its loader, and an entry that is loaded and
// never drawn is on a named list with its reason. The half by machine (here): each loader of src/store/ is run on its pack in baked/pack/
// under the counting reader (tools/pack-reads.mjs, put in place of src/store/pack.mjs by tools/pack-reads-hook.mjs: no loader is edited),
// and an entry no loader asked for fails, by its manifest name. The half by reading (docs/assets.md): the list `loaded_never_drawn` of
// the floor file, entry name -> why, is what a person found by following each loader's result to the code that draws or uses it. The
// machine holds the list to its floor `loaded_never_drawn_floor` (it only falls) and to real entries a loader reads; that an entry on it
// is still not drawn is not something it can see.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { register } from 'node:module';
import { PACK_NAME, PACK_EXT } from '../src/data/pack-file.mjs';

export const LIST_NEVER_DRAWN = 'loaded_never_drawn';
export const FLOOR_NEVER_DRAWN = 'loaded_never_drawn_floor';

// The loader of each pack: the file of src/store/, the function and what it takes after the bytes. Every pack of baked/pack/ has one row.
const NO_EXTRA = [];
const LOADERS = {
  tiles: ['tiles.mjs', 'tiles_load', NO_EXTRA], walk: ['walkart.mjs', 'walkart_load', NO_EXTRA],
  creature: ['creatureart.mjs', 'creatureart_load', [new Uint8Array(768)]], hud: ['hudart.mjs', 'hudart_load', NO_EXTRA],
  look: ['lookart.mjs', 'lookart_load', NO_EXTRA], fx: ['fxart.mjs', 'fxart_load', NO_EXTRA],
  weather: ['weatherart.mjs', 'weatherart_load', NO_EXTRA], mapmarks: ['mapart.mjs', 'mapart_load', NO_EXTRA],
  hold: ['holdart.mjs', 'holdart_load', NO_EXTRA], pieces: ['piecesart.mjs', 'piecesart_load', NO_EXTRA],
  light: ['light.mjs', 'light_load', NO_EXTRA], daystrip: ['daystrip.mjs', 'daystrip_load', NO_EXTRA],
  faces: ['faceart.mjs', 'faceart_load', NO_EXTRA], cards: ['cardart.mjs', 'cardart_load', NO_EXTRA],
  probe: ['probeart.mjs', 'probeart_load', NO_EXTRA],
};
const HOW = ' (docs/assets.md, row 26)';
const ON_LIST = ' is on ' + LIST_NEVER_DRAWN;

// The pack's loader run on the pack in root/baked/pack; the failure when the pack has no loader or the loader refuses the pack.
async function run_loader(root, pack, store) {
  const row = LOADERS[pack];
  if (row === undefined) return pack + ': no loader is named for this pack in tools/check-assets-reads.mjs' + HOW;
  const loader = (await import(new URL(row[0], store).href))[row[1]];
  const bytes = Uint8Array.from(readFileSync(join(root, 'baked', 'pack', pack + PACK_EXT)));
  const out = loader(bytes, ...row[2]);
  return out.err === 0 ? null : pack + ': ' + row[1] + ' refuses the pack in git (code ' + out.err + ')' + HOW;
}

// Runs each pack's loader under the counting reader. `packs` is [{ pack }]. Returns { read, failures }: read is pack name -> the set
// of entry numbers some loader asked for.
async function run_loaders(root, packs) {
  register('./pack-reads-hook.mjs', import.meta.url, { data: { counting: new URL('pack-reads.mjs', import.meta.url).href } });
  const counting = await import('./pack-reads.mjs');
  const store = new URL('../src/store/', import.meta.url).href;
  const failures = [];
  for (const { pack } of packs) failures.push(await run_loader(root, pack, store));
  const read = new Map([...counting.reads].map(([family, ids]) => [PACK_NAME[family], ids]));
  return { read, failures: failures.filter((failure) => failure !== null) };
}

// Half one for one pack: the entries no loader asked for that are not on the list fail; the counts of the pack.
function pack_check({ pack, entries, rows }, asked, listed) {
  const named = (entry) => rows.find((row) => row.entry === entry)?.name ?? '(no manifest row)';
  const failures = entries.filter(({ entry }) => !asked.has(entry) && !Object.hasOwn(listed, named(entry)))
    .map(({ entry }) => pack + ': entry ' + entry + ' "' + named(entry) + '" is read by no loader: read it, or take it out' + HOW);
  const count = { pack, entries: entries.length, read: entries.filter(({ entry }) => asked.has(entry)).length,
    listed: entries.filter(({ entry }) => Object.hasOwn(listed, named(entry))).length };
  return { failures, count };
}

// Half two: the list against the entries (name -> whether a loader reads it) and its floor. Returns { failures, drop }; drop is the names
// that are no entry of any pack.
function list_check(listed, read_by_name, kept) {
  const failures = [];
  const drop = [];
  for (const [name, why] of Object.entries(listed)) {
    if (!read_by_name.has(name)) {
      failures.push(name + ON_LIST + ' and is not an entry of any pack: take it off' + HOW);
      drop.push(name);
    } else if (!read_by_name.get(name)) {
      failures.push(name + ON_LIST + ' but no loader reads it: it is listed only when a loader reads it' + HOW);
    }
    if (typeof why !== 'string' || why === '') failures.push(name + ON_LIST + ' with no reason: one line of why' + HOW);
  }
  const length = Object.keys(listed).length;
  if (kept === undefined) {
    failures.push(FLOOR_NEVER_DRAWN + ' is missing from tools/assets-floor.json: node tools/check-assets.mjs --row 26 --write-floor');
  } else if (length > kept) {
    failures.push(LIST_NEVER_DRAWN + ' has ' + length + ' names, over its floor ' + kept + ': the list only shrinks, the lead adds');
  }
  return { failures, drop };
}

// `packs`: [{ pack, entries: [{ entry }], rows: [{ entry, name }] }] as tools/check-assets.mjs reads them; `floor` the floor file's text.
// Returns { failures, counts, drop, length, kept }: counts is [{ pack, entries, read, listed }], drop the names the list can lose.
export async function reads_check(root, packs, floor) {
  const { read, failures } = await run_loaders(root, packs);
  const listed = floor[LIST_NEVER_DRAWN] ?? {};
  const read_by_name = new Map();
  const counts = [];
  for (const one of packs) {
    const asked = read.get(one.pack) ?? new Set();
    for (const row of one.rows) read_by_name.set(row.name, asked.has(row.entry));
    const checked = pack_check(one, asked, listed);
    failures.push(...checked.failures);
    counts.push(checked.count);
  }
  const kept = floor[FLOOR_NEVER_DRAWN];
  const on_list = list_check(listed, read_by_name, kept);
  failures.push(...on_list.failures);
  if (counts.every((one) => one.read === 0)) failures.push('the counting reader saw no read: a loader was imported too soon' + HOW);
  return { failures, counts, drop: on_list.drop, length: Object.keys(listed).length, kept };
}

export function reads_lines({ counts, length, kept }) {
  const total = (field) => counts.reduce((sum, one) => sum + one[field], 0);
  const listed = (one) => (one.listed > 0 ? ' (' + one.listed + ' listed)' : '');
  const per_pack = counts.map((one) => one.pack + ' ' + one.read + '/' + one.entries + listed(one));
  return ['check-assets row 26: ' + per_pack.join(', '),
    'check-assets reads: ' + total('entries') + ' entries in ' + counts.length + ' packs, ' + total('read') + ' read by a loader, '
    + length + ' on the list loaded_never_drawn (floor ' + (kept ?? 'missing') + ')'];
}

// The floor file's text with row 26's two keys as they are now: the list loses names that are gone, the floor falls to the list's
// length.
export function reads_floor(floor, result) {
  const list = Object.fromEntries(Object.entries(floor[LIST_NEVER_DRAWN] ?? {}).filter(([name]) => !result.drop.includes(name)));
  const lower = Math.min(floor[FLOOR_NEVER_DRAWN] ?? Infinity, Object.keys(list).length);
  return { ...floor, [LIST_NEVER_DRAWN]: list, [FLOOR_NEVER_DRAWN]: lower };
}
