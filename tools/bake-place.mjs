// Bakes one place of a seed's realm into the rewrite's data format (docs/place-format.md), by the
// land maker's port (src/land/): no reference tree.
//   node tools/bake-place.mjs --seed 1 [--cell N] [--out baked]            write the place file
//   node tools/bake-place.mjs --seed 1 [--cell N] [--out baked] --check    bake again and compare with the file
//   node tools/bake-place.mjs --ref <reference tree> --seed 1 ...          the same by the reference's own baker
//   (tools/bake-place-ref.mjs), and the tile set's sources in assets/tiles/ too (with --check: they are the files in git)
// The land is the reference's (f901589); its maker is src/land/. The tile set's sources (assets/tiles/, tools/tileset-source.mjs) come from
// the reference's bytes and are in git: only the --ref path writes them.
// A Station runs this: Node on a board with 1 GB, one seed in one process. It reads, outside src/land/, only what rules_read()
// and the environment of tools/land/check-ir-env.mjs read.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { open_ir_env, env_ir_seed } from './land/check-ir-env.mjs';
import { land_ir } from '../src/land/ir.mjs';
import { land_ir_words } from '../src/land/ir-words.mjs';
import { land_raised_grid } from '../src/land/ir-grid.mjs';
import { land_bake } from '../src/land/bake.mjs';
import { land_ir_read } from '../src/land/placeir.mjs';
import { land_layout, land_grid } from '../src/land/layout.mjs';
import { land_fits } from '../src/land/layout-fit.mjs';
import { MW, MH } from '../src/land/realm-k.mjs';
import { CW, CH } from '../src/land/levels-k.mjs';
import { HOME_SLOT, region_index, slot_biome_word } from './land-slot.mjs';

const ROOT = new URL('../', import.meta.url).pathname;
export const REF_COMMIT = 'f901589';
export { HOME_SLOT };   // the home region's slot (tools/land-slot.mjs); the first world of a seed lives there
export const BIOME_V = 3;   // the playtest seeds' kind version (data/playtest-seeds.mjs PLAYTEST_BIOME_V)
export const FORMAT = 1;

// The grid's keys, in the order the file lists them; `raised` and `fits` follow.
export const GRID_KEYS = ['w', 'h', 'name', 'cave', 'shade', 'tiles', 'terr', 'reach', 'clear', 'shelter', 'press', 'steep', 'rimSteps',
  'compId', 'mainComp', 'compOfSide',
  'spawnPt', 'openings', 'spawns', 'feats', 'stamps', 'strikes', 'signs', 'traces', 'findSlots', 'podSlots'];

// Typed arrays become plain arrays and functions go; the result is what JSON.stringify writes.
export function plain(x) {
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

// The port's environment: the context and the rules, made once a process (a seed's records are made when bakePlace first meets the seed).
export async function portOpen() {
  return open_ir_env(false);
}

// The home region's first spawn cell: the cell a tool bakes when it is given none.
export function homeCell(env, seed) {
  if (env.E.C.seed !== seed) env_ir_seed(env, seed);
  return env.E.C.W.regions[region_index(HOME_SLOT)].spawns[0];
}

const fells_of = new Map();   // seed:slot -> whether the land is of the fells (the Cliffs), asked once a land
function in_fells(seed, slot) {
  const key = seed + ':' + slot;
  if (!fells_of.has(key)) fells_of.set(key, slot_biome_word(seed, slot) === 'fells');
  return fells_of.get(key);
}

// What land_layout asks of a cell of a region: the region's own land, its spawn cells (the first `nsp` of the list:
// the rest is padding), its gate and deep cells.
function layoutOf(region, cell, seed, cliffs) {
  return { cliffs, key: String(cell), cell, land: region.land[cell], spawns: region.spawns.subarray(0, region.nsp), gate: region.gate, deep
    : region.deep, seed, shut: 0 };
}

// The page's layout of the place as a grid: the keys of GRID_KEYS, the raised land (where a walk lifts the veil six tiles
// round, not four) one byte a tile, then the fits.
function gridOf(lay, raised, fits) {
  const fields = land_grid(lay);
  const grid = {};
  for (const k of GRID_KEYS) grid[k] = fields[k];
  grid.raised = Array.from(raised);
  grid.fits = fits;
  return grid;
}

// what a find holds beyond x, y, kinds and chance, when it is set (placeir.mjs finds_read)
const FIND_EXTRAS = ['what', 'herd', 'hollow', 'forced', 'spot'];
const PORT_ONLY = ['dgErrors', 'dgCode'];   // keys of the port's place the format does not hold

// The place file's `place`: what the reference's reader gives back of the place's .mbplace bytes. The place's own keys, then the hold's
// lists as the bytes hold them: the port reads them
// from the IR the layout reads (placeir.mjs: readBaked's own record, made without the bytes), a find's extras onto its place find.
function filePlace(place, read, seed, cell) {
  const out = {};
  // rimSteps comes with the hold's keys, as the reader lists it
  for (const key of Object.keys(place)) if (!PORT_ONLY.includes(key) && key !== 'rimSteps') out[key] = place[key];
  out.finds = place.finds.map((find, i) => {
    const kept = { x: find.x, y: find.y, kinds: find.kinds, chance: find.chance };
    for (const key of FIND_EXTRAS) if (read.finds[i][key] !== undefined) kept[key] = read.finds[i][key];
    return kept;
  });
  const lm = read.landmarks[0];
  const point = (xy) => ({ x: xy[0], y: xy[1] });
  return Object.assign(out, { seed, cell, rimSteps: place.rimSteps, groundAt: read.ground, softWade: read.soft.wade.map(point),
    softScree: read.soft.scree, pieces: read.pieces, shelter: read.shelter.map(point),
    strikes: read.strikes, signs: read.signs, traces: read.traces, stamps: read.stamps, banks: read.banks || [],
    holdLandmark: lm ? { kind: lm.kind, name: lm.name, slot: lm.slot, x: lm.x, y: lm.y } : null });
}

export const GROUND_FAULT = 'ground fault';   // the start of the message of a place whose tile step failed (no ground)

// One place of the seed's land at `slot` (the Meadows when none is given): { id, seed, cell, slot, grid, place, origin }, plain data. The
// context and the records of the seed are made once, by the first call for a seed.
export function bakePlace(env, seed, cell, slot = HOME_SLOT) {
  if (env.E.C.seed !== seed) env_ir_seed(env, seed);
  const ctx = env.E.C;
  const slot_x = slot[0] * MW + (cell % MW);
  const slot_y = slot[1] * MH + Math.floor(cell / MW);
  const ir = land_ir_words(land_ir(ctx, slot_x, slot_y, BIOME_V, env.O));
  const place = land_bake(ir, env.rules);
  if (place.dgErrors > 0) {
    throw new Error(GROUND_FAULT + ': place ' + place.id + ' (seed ' + seed + ', slot ' + slot.join('-') + ', cell ' + cell
      + ') has no ground, tile step code ' + place.dgCode);
  }
  const read = land_ir_read(ir, place);
  const layout_in = layoutOf(ctx.W.regions[region_index(slot)], cell, seed, in_fells(seed, slot));
  const raised = new Uint8Array(CW * CH);
  land_raised_grid(ctx, slot_x, slot_y, raised);
  const grid = gridOf(land_layout(place, read, env.lay, layout_in), raised, land_fits(place, read, env.lay, layout_in));
  return { id: place.id, seed, cell, slot, grid, place: plain(filePlace(place, read, seed, cell)), origin: plain(read.origin) };
}

// The file: a record, one top-level key to a line, so a change reads in a diff.
export function placeFile(baked) {
  const rec = { format: FORMAT, id: baked.id, seed: baked.seed, cell: baked.cell, slot: baked.slot, biomeV: BIOME_V, reference: REF_COMMIT,
    origin: baked.origin, place: baked.place, grid: baked.grid };
  return '{\n' + Object.keys(rec).map((k) => JSON.stringify(k) + ':' + JSON.stringify(rec[k])).join(',\n') + '\n}\n';
}

function args(argv) {
  const options = { ref: '', seed: 1, cell: -1, out: 'baked', check: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--check') options.check = true;
    else if (argv[i] === '--ref') options.ref = argv[++i];
    else if (argv[i] === '--seed') options.seed = Number(argv[++i]);
    else if (argv[i] === '--cell') options.cell = Number(argv[++i]);
    else if (argv[i] === '--out') options.out = argv[++i];
    else throw new Error('unknown argument ' + argv[i]);
  }
  return options;
}

function sameFile(path, want) {
  try { return Buffer.compare(readFileSync(path), Buffer.from(want)) === 0; } catch { return false; }
}

// Writes the files, or with check compares them with what is there; returns how many differ.
function put(files, check) {
  let bad = 0;
  for (const [path, body] of files) {
    if (check) {
      const ok = sameFile(path, body);
      console.log((ok ? 'same  ' : 'DIFF  ') + path);
      if (!ok) bad++;
    } else {
      mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true });
      writeFileSync(path, body);
      console.log('wrote ' + path + ' (' + Buffer.byteLength(body) + ' bytes)');
    }
  }
  return bad;
}

// The tile set's sources, saved to assets/tiles/ with their rows, or with check compared with the files and rows in git;
// returns how many of them differ.
async function put_tiles(tiles, check) {
  if (tiles.length === 0) return 0;   // the port alone makes no tile set; the picture readers are not loaded on a Station
  const { manifest_read, sources_write } = await import('./art-source.mjs');
  if (!check) {
    sources_write(ROOT, 'tiles', tiles);
    for (const { file } of tiles) console.log('wrote assets/tiles/' + file);
    return 0;
  }
  const rows = manifest_read(ROOT, 'tiles').sources;
  let bad = 0;
  for (const { row, file, bytes, text } of tiles) {
    const kept = rows.find((one) => one.name === row.name);
    const same = sameFile(ROOT + 'assets/tiles/' + file, bytes ?? text) && kept !== undefined && kept.path_sha256 === row.path_sha256;
    console.log((same ? 'same  ' : 'DIFF  ') + 'assets/tiles/' + file);
    if (!same) bad++;
  }
  return bad;
}

async function main() {
  const options = args(process.argv.slice(2));
  let baked;
  let files;
  let tiles = [];
  let bad = 0;   // what the reference's own path found wrong before any file
  if (options.ref) {
    const ref = await import('./bake-place-ref.mjs');
    ({ p: baked, files, tiles, bad } = await ref.bakeFiles(options.ref, options.seed, options.cell, options.out));
  } else {
    const env = await portOpen();
    baked = bakePlace(env, options.seed, options.cell < 0 ? homeCell(env, options.seed) : options.cell);
    files = [[`${options.out}/places/${baked.id}.json`, placeFile(baked)]];
  }
  if (put(files, options.check) + await put_tiles(tiles, options.check) + bad) process.exit(1);
  console.log(`place ${baked.id}: seed ${baked.seed}, cell ${baked.cell}`);
}

// run as a tool; importing it (tools/bake-all.mjs) runs nothing
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main();
