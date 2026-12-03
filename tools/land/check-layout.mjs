// The layout's checker (docs/land-maker-port.md rule 7; job rewrite-land-layout-1). Two proofs, one line each:
//   layout files: the port's grid and fits against the `grid` of every place file in baked/land/f901589-2/seeds/<seed>/places/ (no reference; `raised` is left out: the join gets it from rewrite-land-ir-1's raisedAt).
//   layout:       the reference's layout7 and the port's lay the same record, for the open layout and for each of the sixteen sets of shut sides: every key of the grid whole, then the fits against bake-place's fitsOf
//                 (copied here: it is not exported), and the IR the port makes (land_ir_read) against readBaked(writeBaked(...)).ir, every key. `raised` is left out of the grid for the same reason.
// usage: node tools/land/check-layout.mjs [--all] [--cells N] [--seed S] [--jobs J] [--no-files]
//   default: 3 seeds, 20 cells each (the home cell, sea cells, coast cells and cells spread over the map); --all: the 48 seeds and all 320 cells, 4 seeds at a time.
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
const LAND_VERSION = 'f901589-2';   // the land the reference's baker made: it stays the reference here; the port's own land (f901589-3) is checked by tools/land/check-join.mjs
const SHUT_BIT = { N: 1, S: 2, W: 4, E: 8 };
const FIT_KEYS = ['feats', 'findSlots', 'podSlots', 'strikes'];
const FIND_KINDS = ['pod', 'fruit', 'dew', 'stone', 'material'];
const L_WATER = 4;

function args(argv) {
  const a = { all: false, cells: 20, seed: 0, jobs: 0, files: true };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--all') a.all = true;
    else if (argv[i] === '--cells') a.cells = Number(argv[++i]);
    else if (argv[i] === '--seed') a.seed = Number(argv[++i]);
    else if (argv[i] === '--jobs') a.jobs = Number(argv[++i]);
    else if (argv[i] === '--no-files') a.files = false;
    else throw new Error('unknown argument ' + argv[i]);
  }
  return a;
}

// Typed arrays become plain arrays and functions go (what bake-place writes of a grid).
function plain(x) {
  if (typeof x === 'function') return undefined;
  if (ArrayBuffer.isView(x)) return Array.from(x);
  if (Array.isArray(x)) return x.map(plain);
  if (x && typeof x === 'object') {
    const o = {};
    for (const k of Object.keys(x)) { const v = plain(x[k]); if (v !== undefined) o[k] = v; }
    return o;
  }
  return x;
}

const GRID_KEYS = ['w', 'h', 'name', 'cave', 'shade', 'tiles', 'terr', 'reach', 'clear', 'shelter', 'press', 'steep', 'rimSteps', 'compId', 'mainComp', 'compOfSide',
  'spawnPt', 'openings', 'spawns', 'feats', 'stamps', 'strikes', 'signs', 'traces', 'findSlots', 'podSlots'];

function grid_of(lay) {
  const g = {};
  for (const k of GRID_KEYS) g[k] = plain(lay[k]);
  return g;
}

// the cells a seed's run takes: the home cell, up to three sea cells, up to three coast cells, then cells spread over the map, n in all
function cells_of(G, n) {
  if (n >= MAP_CELLS) return Array.from({ length: MAP_CELLS }, (_, i) => i);
  const out = [];
  const add = (c) => { if (c >= 0 && c < MAP_CELLS && !out.includes(c) && out.length < n) out.push(c); };
  add(G.spawns[0]);
  let k = 0;
  for (let c = 0; c < MAP_CELLS && k < 3; c++) if (G.land[c] === L_WATER) { add(c); k++; }
  k = 0;
  for (let c = 0; c < MAP_CELLS && k < 3; c++) if (G.coast && G.coast[c] && G.land[c] !== L_WATER) { add(c); k++; }
  for (let c = 7; out.length < n; c += 16) add(c % MAP_CELLS === 0 ? c + 1 : c % MAP_CELLS);
  for (let c = 0; out.length < n && c < MAP_CELLS; c++) add(c);
  return out;
}

// bake-place.mjs fitsOf, on the reference's layouts of every set (a set masked to the sides with a way in is a set already laid)
function fits_ref(grids) {
  let ways = 0;
  for (const o of grids[0].openings) ways |= SHUT_BIT[o.side];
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

function tag(d, cell, set) {
  return d ? { key: d.key, index: d.index, cell, set } : null;
}

// one cell against the reference: the IR, the sixteen layouts, the fits. Returns null or the first difference.
function check_cell(R, rules, G, seed, cell) {
  const b = R.w7.bakedCell(R.ctx, seed, HOME_SLOT, cell, BIOME_V);
  const bytes = R.baked.writeBaked(b.ir, b.place, { seed, cell });
  const ir = land_ir_read(b.ir, b.place), dIr = diff_record(R.baked.readBaked(bytes).ir, ir);
  if (dIr) return tag({ key: 'ir.' + dIr.key, index: dIr.index }, cell, -1);
  const grids = [], mine = [];
  for (let set = 0; set < 16; set++) {
    const read = R.baked.readBaked(bytes);
    const shut = (side) => (set & SHUT_BIT[side]) !== 0;
    grids.push(grid_of(R.w7.layout7(R.ctx, G, seed, HOME_SLOT, String(cell), shut, BIOME_V, read)));
    const lay = land_layout(read.place, ir, rules, { key: String(cell), cell, land: G.land[cell], spawns: G.spawns, gate: G.gate, deep: G.deep, seed, shut: set });
    const d = diff_record(grids[set], land_grid(lay));
    if (d) return tag(d, cell, set);
  }
  const read = R.baked.readBaked(bytes);
  const fits = land_fits(read.place, ir, rules, { key: String(cell), cell, land: G.land[cell], spawns: G.spawns, gate: G.gate, deep: G.deep, seed });
  return tag(diff_record(fits_ref(grids), fits), cell, 16);
}

async function check_ref(R, seed, ncells) {
  const G = R.w7.genWorld7(seed, HOME_SLOT), rules = land_layout_rules(R.ts.sprites, R.ctx.terrains);
  let made = 0;
  for (const cell of cells_of(G, ncells)) {
    try { made += 1; const d = check_cell(R, rules, G, seed, cell); if (d) return d; } catch (e) {
      if (/not aboard|no place/i.test(String(e.message))) { made -= 1; continue; }
      return { key: 'threw: ' + String(e.message).slice(0, 80), index: -1, cell, set: -1 };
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
  const p = rec.place, lm = p.holdLandmark;
  const ir = {
    origin: rec.origin, seed: p.seed, names: p.names, openings: p.openings.map((o) => ({ side: o.side, from: o.from, to: o.to })), spawns: p.spawns,
    finds: p.finds.map((f) => ({ ...f, kinds: f.kinds.map((k) => FIND_KINDS[k]) })),
    landmarks: lm ? [{ kind: lm.kind, name: lm.name, label: lm.name, slot: lm.slot, x: lm.x, y: lm.y }] : [],
    ground: p.groundAt, soft: { wade: p.softWade.map((q) => [q.x, q.y]), scree: p.softScree }, pieces: p.pieces, shelter: p.shelter.map((q) => [q.x, q.y]), strikes: p.strikes,
    signs: p.signs, traces: p.traces, stamps: p.stamps, ...(p.banks.length ? { banks: p.banks } : {}),
  };
  const place = { ...p, finds: p.finds.map((f) => ({ x: f.x, y: f.y, kinds: f.kinds, chance: f.chance })) };
  for (const k of ['seed', 'cell', 'groundAt', 'softWade', 'softScree', 'pieces', 'shelter', 'strikes', 'signs', 'traces', 'stamps', 'banks', 'holdLandmark']) delete place[k];
  return { ir, place };
}

function has_feat(rec, id) {
  return rec.grid.feats.some((f) => f.id === id);
}

function file_grid(rec) {
  const g = {};
  for (const k of GRID_KEYS) g[k] = rec.grid[k];
  return g;
}

// one place file: the grid of the layout and its fits. A spawn cell's first bush is the one thing the files do not hold (the region's spawn list is not baked): the open layout is tried without it, then with it.
function check_file(rules, realm, rec) {
  const { ir, place } = rec_inputs(rec), cell = rec.cell;
  const base = { key: String(cell), cell, land: realm.land[cell], gate: has_feat(rec, 'g') ? cell : -1, deep: has_feat(rec, 'd') ? cell : -1, seed: rec.seed };
  let o = { ...base, spawns: [], shut: 0 }, spawn = 0;
  let d = diff_record(file_grid(rec), land_grid(land_layout(place, ir, rules, o)));
  if (d) {
    o = { ...base, spawns: [cell], shut: 0 };
    if (diff_record(file_grid(rec), land_grid(land_layout(place, ir, rules, o))) === null) { d = null; spawn = 1; }
  }
  if (d) return { d: tag(d, cell, 0), spawn };
  const fits = land_fits(place, ir, rules, { ...o, shut: undefined });
  return { d: tag(diff_record(rec.grid.fits, fits), cell, 16), spawn };
}

function check_files(seed) {
  const dir = ROOT + 'baked/land/' + LAND_VERSION + '/seeds/' + seed + '/';
  if (!existsSync(dir + 'realm.json')) return { skipped: true };
  const realm = read_json(dir + 'realm.json'), tiles = read_json(ROOT + 'baked/tiles/ninja-test.json'), terrains = read_json(ROOT + 'baked/land-rules/terrain-baked.json').terrains;
  const rules = land_layout_rules(tiles.sprites, terrains), man = read_json(dir + 'creatures.json').places;
  let n = 0, spawns = 0;
  for (const id of Object.keys(man)) {
    if (!man[id] || typeof man[id] !== 'object' || man[id].cell === undefined) continue;
    const r = check_file(rules, realm, read_json(dir + 'places/' + id + '.json'));
    n += 1;
    spawns += r.spawn;
    if (r.d) return { d: r.d, n };
  }
  return { d: null, n, spawns };
}

// ---- the run ----

async function one_seed(a) {
  const out = { seed: a.seed, ref: null, files: null, notes: '' };
  const R = await openReference();
  out.ref = await check_ref(R, a.seed, a.cells);
  if (a.files) {
    const f = check_files(a.seed);
    out.files = f.skipped ? { skipped: true } : f.d;
    out.notes = f.skipped ? 'files skipped (no baked/land link)' : 'files ' + f.n + ' places, ' + f.spawns + ' as spawn cells';
  }
  console.log(JSON.stringify(out));
}

function run_child(seed, a) {
  return new Promise((resolve) => {
    const argv = [SELF, '--seed', String(seed), '--cells', String(a.all ? MAP_CELLS : a.cells)];
    if (!a.files) argv.push('--no-files');
    const p = spawn(process.execPath, argv, { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    p.stdout.on('data', (d) => { text += d; });
    p.on('close', () => {
      const line = text.trim().split('\n').pop();
      try { resolve(JSON.parse(line)); } catch { resolve({ seed, ref: { key: 'child failed', index: -1 }, files: null, notes: '' }); }
    });
  });
}

async function pool(seeds, jobs, a) {
  const res = {};
  let next = 0;
  const worker = async () => { while (next < seeds.length) { const s = seeds[next++]; res[s] = await run_child(s, a); } };
  await Promise.all(Array.from({ length: jobs }, worker));
  return res;
}

async function main() {
  const a = args(process.argv.slice(2));
  if (a.seed) { await one_seed(a); return; }
  const seeds = seeds_of(a.all), res = await pool(seeds, a.jobs || (a.all ? 4 : 3), a);
  let code = 0;
  if (a.files) {
    const skipped = seeds.every((s) => res[s].files && res[s].files.skipped);
    if (skipped) console.log('layout files: skipped (link baked/land first: ln -s <main tree>/baked/land baked/land)');
    else code |= await run_module('layout files', seeds, async (s) => (res[s].files && res[s].files.skipped ? null : res[s].files));
    for (const s of seeds) if (res[s].notes) console.log('  seed ' + s + ': ' + res[s].notes);
  }
  code |= await run_module('layout', seeds, async (s) => res[s].ref);
  parts_line('layout', a.files ? ['files', 'layout'] : ['layout']);
  process.exit(code);
}

main();
