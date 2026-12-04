// Shows that the four packs of a seed make the same records as the four JSON files (docs/place-format-2.md, 'The order', step 3): for each
// seed of the land in force, each record is made twice, from the JSON with the old loader and from the pack with the new one, and the two
// are compared number for number. One line a seed ("seed N: realm, manifest, roam, stones equal") or the first field that differs, then
// the total. It holds both loaders of each file, so it lives only until the step that deletes the JSON loaders and goes with them: after
// that `node tools/seed-pack.mjs --land --check` and the replays are the standing checks.
//   node tools/seed-check.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { realm_load, realm_load_pack } from '../src/store/realm.mjs';
import { roam_load, roam_load_pack } from '../src/store/roam.mjs';
import { stones_load, stones_load_pack } from '../src/store/stones.mjs';
import { manifest_load_pack, creatures_ranks, creatures_ranks_pack } from '../src/store/creatures.mjs';
import { stones_new } from '../src/state/stones.mjs';
import { SET_SEEDS, SET_LAND_VERSION } from '../src/data/sets.mjs';
import { MAP_CELLS } from '../src/data/expedition.mjs';
import { ID_MAX } from '../src/data/night.mjs';
import { ROAM_FIELDS, MANIFEST_WAYS_BITS } from '../src/data/seed-file.mjs';

const ROOT = new URL('..', import.meta.url).pathname;

const json_of = (dir, name) => JSON.parse(readFileSync(join(dir, name), 'utf8'));
// The pack's bytes as their own array, which starts on a multiple of 4 in its buffer as pack_open needs.
const bytes_of = (dir, name) => new Uint8Array(readFileSync(join(dir, name)));

// The first field of `old` whose numbers `now` does not hold, or '' when every one is the same. A field named in `counts` is compared over
// its first `counts[field]` numbers only (the record holds room for more than a seed fills).
function first_difference(old, now, counts) {
  for (const field of Object.keys(old)) {
    const length = field in counts ? counts[field] : undefined;
    const before = typeof old[field] === 'object' ? Array.from(old[field]).slice(0, length) : [old[field]];
    const after = typeof now[field] === 'object' ? Array.from(now[field]).slice(0, length) : [now[field]];
    if (before.length !== after.length || before.some((number, i) => number !== after[i])) return field;
  }
  return '';
}

// The realm record with the roam read into it, from the JSON and from the packs.
function realms_of(dir) {
  const old = realm_load(json_of(dir, 'realm.json')).realm;
  roam_load(old, json_of(dir, 'roam.json'));
  const now = realm_load_pack(bytes_of(dir, 'realm.bin')).realm;
  roam_load_pack(now, bytes_of(dir, 'roam.bin'));
  return { old, now };
}

function realm_roam_difference(dir) {
  const { old, now } = realms_of(dir);
  const fields = { roam_cr: old.roam_n * ROAM_FIELDS };
  const wrong = first_difference(old, now, fields);
  return wrong === '' ? '' : (wrong.startsWith('roam') || wrong === 'edge' || wrong === 'gate' ? 'roam ' : 'realm ') + wrong;
}

function stones_difference(dir) {
  const old = stones_new();
  stones_load(old, json_of(dir, 'stones.json'));
  const now = stones_new();
  stones_load_pack(now, bytes_of(dir, 'stones.bin'));
  const wrong = first_difference(old, now, { id: old.n, x: old.n, y: old.n, ch: old.n });
  return wrong === '' ? '' : 'stones ' + wrong;
}

// The ways a place has, as the manifest's bits: bit i set where the way in number i is open.
function ways_bits(ways) {
  return ways.reduce((bits, way, bit) => bits | (way << bit), 0);
}

function same_numbers(first, second) {
  return first.length === second.length && Array.from(first).every((number, i) => number === second[i]);
}

// What a cell with no place holds in the manifest, and what a place of a manifest before the sides were baked lacks: all open.
const NO_PLACE = { sides: [0, 0, 0, 0], ways: [], loika: [] };
const ALL_OPEN = [0, 0, 0, 0];

// One cell: the JSON's row (undefined for a cell with no place) against the manifest's tables. Returns the first table that differs, or ''.
function cell_difference(row, manifest, cell) {
  const place = row === undefined ? NO_PLACE : row;
  const sides = place.sides || ALL_OPEN;
  const checks = [
    ['has', manifest.has[cell] === (row === undefined ? 0 : 1)],
    ['sides', same_numbers(manifest.sides.subarray(cell * 4, cell * 4 + 4), sides)],
    ['ways', manifest.ways[cell] === ways_bits(place.ways) && place.ways.length <= MANIFEST_WAYS_BITS],
    ['loika', same_numbers(manifest.loika.subarray(manifest.loika_at[cell], manifest.loika_at[cell + 1]), place.loika)],
  ];
  const wrong = checks.find(([, same]) => !same);
  return wrong === undefined ? '' : wrong[0];
}

function manifest_difference(dir) {
  const rec = json_of(dir, 'creatures.json');
  const made = manifest_load_pack(bytes_of(dir, 'manifest.bin'));
  if (made.manifest === null) return 'manifest (not whole, code ' + made.err + ')';
  const by_cell = new Array(MAP_CELLS);
  for (const id of Object.keys(rec.places)) by_cell[rec.places[id].cell] = rec.places[id];
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const wrong = cell_difference(by_cell[cell], made.manifest, cell);
    if (wrong !== '') return 'manifest cell ' + cell + ' ' + wrong;
  }
  const old = new Int16Array(ID_MAX);
  const now = new Int16Array(ID_MAX);
  creatures_ranks(rec, old);
  creatures_ranks_pack(made.manifest, now);
  return first_difference({ rank: old }, { rank: now }, {}) === '' ? '' : 'manifest ranks';
}

let differ = 0;
for (const seed of SET_SEEDS) {
  const dir = join(ROOT, 'baked', 'land', SET_LAND_VERSION, 'seeds', String(seed));
  const wrong = [realm_roam_difference(dir), manifest_difference(dir), stones_difference(dir)].filter((text) => text !== '');
  if (wrong.length === 0) console.log('seed ' + seed + ': realm, manifest, roam, stones equal');
  else { console.log('seed ' + seed + ': DIFFERENT ' + wrong[0]); differ += 1; }
}
console.log('seed-check: ' + SET_SEEDS.length + ' seeds, ' + differ + ' differ');
process.exit(differ === 0 ? 0 : 1);
