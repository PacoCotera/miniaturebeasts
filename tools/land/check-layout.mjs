// The layout's checker (docs/land-maker-port.md rule 7; job rewrite-land-layout-1). Two proofs, one line each:
//   layout files: the port's grid and fits against the `grid` of every place file in baked/land/f901589-2/seeds/<seed>/places/ (no
//   reference; `raised` is left out: the join gets it from rewrite-land-ir-1's raisedAt).
//   layout:       the reference's layout7 and the port's lay the same record, for the open layout and for each of the sixteen sets of shut
//   sides: every key of the grid whole, then the fits against bake-place's fitsOf
//                 (copied here: it is not exported), and the IR the port makes (land_ir_read) against readBaked(writeBaked(...)).ir, every
//                 key. `raised` is left out of the grid for the same reason.
// usage: node tools/land/check-layout.mjs [--all] [--cells N] [--seed S] [--jobs J] [--no-files]
//   default: 3 seeds, 20 cells each (the home cell, sea cells, coast cells and cells spread over the map); --all: the
//   48 seeds and all 320 cells, 4 seeds at a time.
//   --seed S runs one seed in this process and prints one JSON line (the way the parent runs them).
import { readFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { canon } from '../canon.mjs';
import { openReference, seeds_of, diff_record, run_module, parts_line } from './ref.mjs';
import { land_ir_read } from '../../src/land/placeir.mjs';
import { land_layout, land_layout_rules, land_grid } from '../../src/land/layout.mjs';
import { land_fits } from '../../src/land/layout-fit.mjs';

const SELF = fileURLToPath(import.meta.url);
const ROOT = new URL('../../', import.meta.url).pathname;
const HOME_SLOT = [2, 2];
const BIOME_V = 3;
const MAP_CELLS = 320;
// the land the reference's baker made: it stays the reference here; the port's own land (f901589-3) is checked by tools/land/check-join.mjs
const LAND_VERSION = 'f901589-2';
const SHUT_BIT = { N: 1, S: 2, W: 4, E: 8 };
const FIT_KEYS = ['feats', 'findSlots', 'podSlots', 'strikes'];
const FIND_KINDS = ['pod', 'fruit', 'dew', 'stone', 'material'];
const L_WATER = 4;

function args(argv) {
  const options = { all: false, cells: 20, seed: 0, jobs: 0, files: true };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--all') options.all = true;
    else if (argv[i] === '--cells') options.cells = Number(argv[++i]);
    else if (argv[i] === '--seed') options.seed = Number(argv[++i]);
    else if (argv[i] === '--jobs') options.jobs = Number(argv[++i]);
    else if (argv[i] === '--no-files') options.files = false;
    else throw new Error('unknown argument ' + argv[i]);
  }
  return options;
}

// Typed arrays become plain arrays and functions go (what bake-place writes of a grid).
function plain(x) {
  if (typeof x === 'function') return undefined;
  if (ArrayBuffer.isView(x)) return Array.from(x);
  if (Array.isArray(x)) return x.map(plain);
  if (x && typeof x === 'object') {
    const copy = {};
    for (const k of Object.keys(x)) { const value = plain(x[k]); if (value !== undefined) copy[k] = value; }
    return copy;
  }
  return x;
}

const GRID_KEYS = ['w', 'h', 'name', 'cave', 'shade', 'tiles', 'terr', 'reach', 'clear', 'shelter', 'press', 'steep', 'rimSteps', 'compId',
  'mainComp', 'compOfSide',
  'spawnPt', 'openings', 'spawns', 'feats', 'stamps', 'strikes', 'signs', 'traces', 'findSlots', 'podSlots'];

function grid_of(lay) {
  const grid = {};
  for (const k of GRID_KEYS) grid[k] = plain(lay[k]);
  return grid;
}

// the cells a seed's run takes: the home cell, up to three sea cells, up to three coast cells, then cells spread over the map, n in all
function cells_of(world, count) {
  if (count >= MAP_CELLS) return Array.from({ length: MAP_CELLS }, (_, i) => i);
  const out = [];
  const add = (cell) => { if (cell >= 0 && cell < MAP_CELLS && !out.includes(cell) && out.length < count) out.push(cell); };
  add(world.spawns[0]);
  let k = 0;
  for (let cell = 0; cell < MAP_CELLS && k < 3; cell++) if (world.land[cell] === L_WATER) { add(cell); k++; }
  k = 0;
  for (let cell = 0; cell < MAP_CELLS && k < 3; cell++) if (world.coast && world.coast[cell] && world.land[cell] !== L_WATER) { add(cell);
    k++; }
  for (let cell = 7; out.length < count; cell += 16) add(cell % MAP_CELLS === 0 ? cell + 1 : cell % MAP_CELLS);
  for (let cell = 0; out.length < count && cell < MAP_CELLS; cell++) add(cell);
  return out;
}

// bake-place.mjs fitsOf, on the reference's layouts of every set (a set masked to the sides with a way in is a set already laid)
function fits_ref(grids) {
  let ways = 0;
  for (const opening of grids[0].openings) ways |= SHUT_BIT[opening.side];
  const by = new Array(16).fill(0), list = [], index = new Map(), own = canon(FIT_KEYS.map((k) => grids[0][k])), done = new Map();
  for (let set = 1; set < 16; set++) {
    const mask = set & ways;
    if (mask === 0) continue;
    if (!done.has(mask)) {
      const fit = FIT_KEYS.map((k) => grids[mask][k]), text = canon(fit);
      if (text === own) done.set(mask, 0);
      else {
        if (!index.has(text)) { index.set(text, list.length + 1); list.push(Object.fromEntries(FIT_KEYS.map((k, i) => [k, fit[i]]))); }
        done.set(mask, index.get(text));
      }
    }
    by[set] = done.get(mask);
  }
  return { by, list };
}

function tag(difference, cell, set) {
  return difference ? { key: difference.key, index: difference.index, cell, set } : null;
}

// one cell against the reference: the IR, the sixteen layouts, the fits. Returns null or the first difference.
function check_cell(reference, rules, world, seed, cell) {
  const baked = reference.w7.bakedCell(reference.ctx, seed, HOME_SLOT, cell, BIOME_V);
  const bytes = reference.baked.writeBaked(baked.ir, baked.place, { seed, cell });
  const ir = land_ir_read(baked.ir, baked.place), dIr = diff_record(reference.baked.readBaked(bytes).ir, ir);
  if (dIr) return tag({ key: 'ir.' + dIr.key, index: dIr.index }, cell, -1);
  const grids = [], mine = [];
  for (let set = 0; set < 16; set++) {
    const read = reference.baked.readBaked(bytes);
    const shut = (side) => (set & SHUT_BIT[side]) !== 0;
    grids.push(grid_of(reference.w7.layout7(reference.ctx, world, seed, HOME_SLOT, String(cell), shut, BIOME_V, read)));
    const lay = land_layout(read.place, ir, rules,
      { key: String(cell), cell, land: world.land[cell], spawns: world.spawns, gate: world.gate, deep: world.deep, seed, shut: set });
    const difference = diff_record(grids[set], land_grid(lay));
    if (difference) return tag(difference, cell, set);
  }
  const read = reference.baked.readBaked(bytes);
  const fits = land_fits(read.place, ir, rules,
    { key: String(cell), cell, land: world.land[cell], spawns: world.spawns, gate: world.gate, deep: world.deep, seed });
  return tag(diff_record(fits_ref(grids), fits), cell, 16);
}

async function check_ref(reference, seed, ncells) {
  const world = reference.w7.genWorld7(seed, HOME_SLOT), rules = land_layout_rules(reference.ts.sprites, reference.ctx.terrains);
  let made = 0;
  for (const cell of cells_of(world, ncells)) {
    try { made += 1; const difference = check_cell(reference, rules, world, seed, cell); if (difference) return difference;
      } catch (error) {
      if (/not aboard|no place/i.test(String(error.message))) { made -= 1; continue; }
      return { key: 'threw: ' + String(error.message).slice(0, 80), index: -1, cell, set: -1 };
    }
  }
  return null;
}

// ---- the files: no reference ----

function read_json(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

// readBaked's place and ir, from a place file's `place` (what readPlace returned, as plain data) and `origin`
function rec_inputs(rec) {
  const recorded = rec.place, lm = recorded.holdLandmark;
  const ir = {
    origin: rec.origin, seed: recorded.seed, names: recorded.names,
      openings: recorded.openings.map((opening) => ({ side: opening.side, from: opening.from, to: opening.to })), spawns: recorded.spawns,
    finds: recorded.finds.map((find) => ({ ...find, kinds: find.kinds.map((k) => FIND_KINDS[k]) })),
    landmarks: lm ? [{ kind: lm.kind, name: lm.name, label: lm.name, slot: lm.slot, x: lm.x, y: lm.y }] : [],
    ground: recorded.groundAt, soft: { wade: recorded.softWade.map((point) => [point.x, point.y]), scree: recorded.softScree },
      pieces: recorded.pieces, shelter: recorded.shelter.map((point) => [point.x, point.y]), strikes: recorded.strikes,
    signs: recorded.signs, traces: recorded.traces, stamps: recorded.stamps, ...(recorded.banks.length ? { banks: recorded.banks } : {}),
  };
  const place = { ...recorded, finds: recorded.finds.map((find) => ({ x: find.x, y: find.y, kinds: find.kinds, chance: find.chance })) };
  for (const k of ['seed', 'cell', 'groundAt', 'softWade', 'softScree', 'pieces', 'shelter', 'strikes', 'signs', 'traces', 'stamps',
    'banks', 'holdLandmark']) delete place[k];
  return { ir, place };
}

function has_feat(rec, id) {
  return rec.grid.feats.some((feat) => feat.id === id);
}

function file_grid(rec) {
  const grid = {};
  for (const k of GRID_KEYS) grid[k] = rec.grid[k];
  return grid;
}

// one place file: the grid of the layout and its fits. A spawn cell's first bush is the one thing the files do not hold (the region's
// spawn list is not baked): the open layout is tried without it, then with it.
function check_file(rules, realm, rec) {
  const { ir, place } = rec_inputs(rec), cell = rec.cell;
  const base = { key: String(cell), cell, land: realm.land[cell], gate: has_feat(rec, 'g') ? cell : -1, deep: has_feat(rec, 'd')
    ? cell : -1, seed: rec.seed };
  let inputs = { ...base, spawns: [], shut: 0 }, spawn = 0;
  let difference = diff_record(file_grid(rec), land_grid(land_layout(place, ir, rules, inputs)));
  if (difference) {
    inputs = { ...base, spawns: [cell], shut: 0 };
    if (diff_record(file_grid(rec), land_grid(land_layout(place, ir, rules, inputs))) === null) { difference = null; spawn = 1; }
  }
  if (difference) return { d: tag(difference, cell, 0), spawn };
  const fits = land_fits(place, ir, rules, { ...inputs, shut: undefined });
  return { d: tag(diff_record(rec.grid.fits, fits), cell, 16), spawn };
}

function check_files(seed) {
  const dir = ROOT + 'baked/land/' + LAND_VERSION + '/seeds/' + seed + '/';
  if (!existsSync(dir + 'realm.json')) return { skipped: true };
  const realm = read_json(dir + 'realm.json'), tiles = read_json(ROOT + 'baked/tiles/ninja-test.json'),
    terrains = read_json(ROOT + 'baked/land-rules/terrain-baked.json').terrains;
  const rules = land_layout_rules(tiles.sprites, terrains), man = read_json(dir + 'creatures.json').places;
  let count = 0, spawns = 0;
  for (const id of Object.keys(man)) {
    if (!man[id] || typeof man[id] !== 'object' || man[id].cell === undefined) continue;
    const result = check_file(rules, realm, read_json(dir + 'places/' + id + '.json'));
    count += 1;
    spawns += result.spawn;
    if (result.d) return { d: result.d, n: count };
  }
  return { d: null, n: count, spawns };
}

// ---- the run ----

async function one_seed(options) {
  const out = { seed: options.seed, ref: null, files: null, notes: '' };
  const reference = await openReference();
  out.ref = await check_ref(reference, options.seed, options.cells);
  if (options.files) {
    const files = check_files(options.seed);
    out.files = files.skipped ? { skipped: true } : files.d;
    out.notes = files.skipped ? 'files skipped (no baked/land link)' : 'files ' + files.n + ' places, ' + files.spawns + ' as spawn cells';
  }
  console.log(JSON.stringify(out));
}

function run_child(seed, options) {
  return new Promise((resolve) => {
    const argv = [SELF, '--seed', String(seed), '--cells', String(options.all ? MAP_CELLS : options.cells)];
    if (!options.files) argv.push('--no-files');
    const child = spawn(process.execPath, argv, { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    child.stdout.on('data', (chunk) => { text += chunk; });
    child.on('close', () => {
      const line = text.trim().split('\n').pop();
      try { resolve(JSON.parse(line)); } catch { resolve({ seed, ref: { key: 'child failed', index: -1 }, files: null, notes: '' }); }
    });
  });
}

async function pool(seeds, jobs, options) {
  const res = {};
  let next = 0;
  const worker = async () => { while (next < seeds.length) { const seed = seeds[next++]; res[seed] = await run_child(seed, options); } };
  await Promise.all(Array.from({ length: jobs }, worker));
  return res;
}

async function main() {
  const options = args(process.argv.slice(2));
  if (options.seed) { await one_seed(options); return; }
  const seeds = seeds_of(options.all), res = await pool(seeds, options.jobs || (options.all ? 4 : 3), options);
  let code = 0;
  if (options.files) {
    const skipped = seeds.every((seed) => res[seed].files && res[seed].files.skipped);
    if (skipped) console.log('layout files: skipped (link baked/land first: ln -s <main tree>/baked/land baked/land)');
    else code |= await run_module('layout files', seeds, async (seed) => (res[seed].files && res[seed].files.skipped ? null
      : res[seed].files));
    for (const seed of seeds) if (res[seed].notes) console.log('  seed ' + seed + ': ' + res[seed].notes);
  }
  code |= await run_module('layout', seeds, async (seed) => res[seed].ref);
  parts_line('layout', options.files ? ['files', 'layout'] : ['layout']);
  process.exit(code);
}

main();
