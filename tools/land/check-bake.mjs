// The bake's checker (docs/land-maker-port.md, rule 7): for a seed and a cell the reference's own path (bakedCell) makes the IR and its
// place; src/land/bake.mjs bakes the same IR; every key is compared
// whole (typed arrays by their numbers and their kind, lists in order). It also reads the reference's place back through the format's
// bytes (readBaked(writeBaked(...))) and lists every key the bytes change.
//   node tools/land/check-bake.mjs [--all] [--seeds N] [--cells N]    default 3 seeds and 20 cells each (the home cell and the sea cells
//   among them); --all: the 48 seeds, all 320 cells, four seeds at a time
//   node tools/land/check-bake.mjs --worker <seed> <cells>            one seed, prints one RESULT line (used by --all)
// The reference tree is LAND_REF, else .scratch/refx (tools/land/ref.mjs).
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { openReference, seeds_of, run_module, ref_root, parts_line } from './ref.mjs';
import { rules_read } from './rules-read.mjs';
import { land_bake, land_bake_words } from '../../src/land/bake.mjs';

const SLOT = [2, 2];   // the home region's slot
const BIOME_V = 3;     // the playtest seeds' kind version
const CELLS = 320;
const PARALLEL = 4;
const OWN_KEYS = ['dgErrors', 'dgCode'];   // keys the port adds (the dual grid's fault count and code); the reference throws instead

const kind_of = (x) => Object.prototype.toString.call(x);

// The path of the first difference between two values, or null. strict: the kind of each typed array and array must
// be the same too, else only the numbers count.
export function deep_diff(mine, reference, path, strict) {
  const ta = ArrayBuffer.isView(mine), tb = ArrayBuffer.isView(reference);
  if (ta || tb) return ta && tb && mine.length === reference.length && (!strict || mine.constructor === reference.constructor)
    && mine.every((value, i) => Object.is(value, reference[i])) ? null : path
    + (ta !== tb || strict && mine.constructor !== reference.constructor ? ' (kind)' : '');
  if (Array.isArray(mine) || Array.isArray(reference)) return array_diff(mine, reference, path, strict);
  if (mine && reference && typeof mine === 'object' && typeof reference === 'object') return object_diff(mine, reference, path, strict);
  return Object.is(mine, reference) ? null : path;
}

function array_diff(mine, reference, path, strict) {
  if (!Array.isArray(mine) || !Array.isArray(reference) || mine.length !== reference.length) return path;
  for (let i = 0; i < mine.length; i++) {
    const difference = deep_diff(mine[i], reference[i], path + '[' + i + ']', strict);
    if (difference) return difference;
  }
  return null;
}

function object_diff(mine, reference, path, strict) {
  const ka = Object.keys(mine).sort(), kb = Object.keys(reference).sort();
  if (ka.join() !== kb.join()) return path + ' (keys)';
  for (const k of ka) {
    const difference = deep_diff(mine[k], reference[k], path + '.' + k, strict);
    if (difference) return difference;
  }
  return null;
}

// The first key that differs between the port's place and the reference's: { key, index } for run_module, or null.
export function place_diff(mine, ref) {
  for (const k of Object.keys(ref)) {
    const difference = deep_diff(mine[k], ref[k], k, true);
    if (difference) return { key: difference, index: -1 };
  }
  for (const k of Object.keys(mine)) if (!(k in ref) && !OWN_KEYS.includes(k)) return { key: k + ' (not in the reference)', index: -1 };
  return null;
}

// What the bytes change of the reference's own place: per top-level key, 'value' when the numbers or the lists change, 'type'
// when only the kind of array does; into `acc`.
function bytes_changes(ref, back, acc, where) {
  for (const k of new Set([...Object.keys(ref), ...Object.keys(back)])) {
    const loose = deep_diff(ref[k], back[k], k, false), strict = loose ? loose : deep_diff(ref[k], back[k], k, true);
    if (!strict) continue;
    const id = k + ' ' + (loose ? 'value' : 'type'), at = acc[id] || (acc[id] = { count: 0, path: strict + ' at ' + where });
    at.count++;
  }
}

function pick_cells(reference, seed, world, count) {
  const sea = [], rest = [];
  for (let cell = 0; cell < CELLS; cell++) {
    const [world_x, world_y] = reference.w7.cellWorldXY(SLOT, cell);
    if (reference.sea.isSeaCell(seed, world_x, world_y)) sea.push(cell);
    else if (cell !== world.spawns[0]) rest.push(cell);
  }
  const out = [world.spawns[0], ...sea.slice(0, 3)], want = Math.max(0, count - out.length);
  for (let i = 0; i < want; i++) out.push(rest[Math.floor((i * rest.length) / want)]);
  return out.slice(0, count);
}

async function check_seed(reference, rules, seed, cells) {
  const world = reference.w7.genWorld7(seed, SLOT), list = cells === 0 ? Array.from({ length: CELLS }, (_, cell) => cell)
    : pick_cells(reference, seed, world, cells);
  const res = { seed, cells: list.length, equal: 0, first: null, bytes: {}, wordsBad: 0 };
  for (const cell of list) {
    const baked = reference.w7.bakedCell(reference.ctx, seed, SLOT, cell, BIOME_V);
    const mine = land_bake(structuredClone(baked.ir), rules), difference = place_diff(mine, baked.place);
    if (difference === null) res.equal++;
    else if (res.first === null) res.first = { cell: cell, key: difference.key };
    if (words_differ(mine, baked, rules)) res.wordsBad++;
    bytes_changes(baked.place, reference.baked.readBaked(reference.baked.writeBaked(baked.ir, baked.place, { seed, cell: cell })).place,
      res.bytes, 'seed ' + seed + ' cell ' + cell);
  }
  return res;
}

// The words written out must give the IR's own words back (props, decals and canopy by kind; finds by kind).
function words_differ(mine, reference_baked, rules) {
  const words = land_bake_words(mine, rules), kinds = (list) => list.map((piece) => piece.kind).join();
  const finds = (list) => list.map((find) => find.kinds.join('+')).join();
  return kinds(words.props) !== kinds(reference_baked.ir.props) || kinds(words.canopy) !== kinds(reference_baked.ir.canopy)
    || finds(words.finds) !== finds(reference_baked.ir.finds);
}

async function open_all() {
  const reference = await openReference(), root = ref_root() + '/prototypes/exploration/src/gen7/';
  reference.sea = await import(pathToFileURL(root + 'sea.mjs').href);
  return reference;
}

function run_worker(seed, cells) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [new URL(import.meta.url).pathname, '--worker', String(seed), String(cells)], { env
      : process.env });
    let out = '';
    child.stdout.on('data', (chunk) => { out += chunk; });
    child.stderr.on('data', (chunk) => { out += chunk; });
    child.on('close', () => {
      const line = out.split('\n').find((line) => line.startsWith('RESULT '));
      resolve(line ? JSON.parse(line.slice(7)) : { seed, cells: 0, equal: 0, first: { cell: -1, key: 'worker failed: ' + out.slice(-300) },
        bytes: {}, wordsBad: 0 });
    });
  });
}

async function run_parallel(seeds, cells) {
  const results = [];
  let next = 0;
  const lane = async () => {
    while (next < seeds.length) {
      const seed = seeds[next++], result = await run_worker(seed, cells);
      results.push(result);
      console.log(`seed ${seed}: ${result.equal} of ${result.cells} cells equal`
        + (result.first ? `; first difference cell ${result.first.cell}, key ${result.first.key}` : ''));
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, lane));
  return results;
}

function report_bytes(results) {
  const all = {};
  for (const result of results) for (const [k, entry] of Object.entries(result.bytes)) { const total = all[k]
    || (all[k] = { count: 0, path: entry.path }); total.count += entry.count; }
  const keys = Object.keys(all).sort();
  console.log(keys.length === 0 ? 'the bytes change no key' : 'the bytes change: '
    + keys.map((k) => `${k} (${all[k].count} cells, e.g. ${all[k].path})`).join('; '));
  const bad = results.reduce((sum, result) => sum + result.wordsBad, 0);
  if (bad > 0) console.log(`the words written out differ from the IR's on ${bad} cells`);
}

async function main() {
  const argv = process.argv.slice(2), all = argv.includes('--all');
  const arg = (name, dflt) => (argv.includes(name) ? Number(argv[argv.indexOf(name) + 1]) : dflt);
  if (argv[0] === '--worker') {
    const result = await check_seed(await open_all(), rules_read(), Number(argv[1]), Number(argv[2]));
    console.log('RESULT ' + JSON.stringify(result));
    return 0;
  }
  const seeds = seeds_of(all).slice(0, arg('--seeds', all ? 48 : 3)), cells = all ? 0 : arg('--cells', 20);
  const results = await run_parallel(seeds, cells);
  const by = Object.fromEntries(results.map((result) => [result.seed, result.first ? { key: result.first.key, index: result.first.cell }
    : null]));
  report_bytes(results);
  const code = await run_module('bake', seeds, (seed) => by[seed]);
  parts_line('bake', ['cells', 'words']);
  return code;
}

// importing it (the unit test) runs nothing
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) process.exitCode = await main();
