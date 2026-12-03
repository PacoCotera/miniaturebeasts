// The bake's checker (docs/land-maker-port.md, rule 7): for a seed and a cell the reference's own path (bakedCell) makes the IR and its place; src/land/bake.mjs bakes the same IR; every key is compared
// whole (typed arrays by their numbers and their kind, lists in order). It also reads the reference's place back through the format's bytes (readBaked(writeBaked(...))) and lists every key the bytes change.
//   node tools/land/check-bake.mjs [--all] [--seeds N] [--cells N]    default 3 seeds and 20 cells each (the home cell and the sea cells among them); --all: the 48 seeds, all 320 cells, four seeds at a time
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

// The path of the first difference between two values, or null. strict: the kind of each typed array and array must be the same too, else only the numbers count.
export function deep_diff(a, b, path, strict) {
  const ta = ArrayBuffer.isView(a), tb = ArrayBuffer.isView(b);
  if (ta || tb) return ta && tb && a.length === b.length && (!strict || a.constructor === b.constructor) && a.every((v, i) => Object.is(v, b[i])) ? null : path + (ta !== tb || strict && a.constructor !== b.constructor ? ' (kind)' : '');
  if (Array.isArray(a) || Array.isArray(b)) return array_diff(a, b, path, strict);
  if (a && b && typeof a === 'object' && typeof b === 'object') return object_diff(a, b, path, strict);
  return Object.is(a, b) ? null : path;
}

function array_diff(a, b, path, strict) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return path;
  for (let i = 0; i < a.length; i++) {
    const d = deep_diff(a[i], b[i], path + '[' + i + ']', strict);
    if (d) return d;
  }
  return null;
}

function object_diff(a, b, path, strict) {
  const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
  if (ka.join() !== kb.join()) return path + ' (keys)';
  for (const k of ka) {
    const d = deep_diff(a[k], b[k], path + '.' + k, strict);
    if (d) return d;
  }
  return null;
}

// The first key that differs between the port's place and the reference's: { key, index } for run_module, or null.
export function place_diff(mine, ref) {
  for (const k of Object.keys(ref)) {
    const d = deep_diff(mine[k], ref[k], k, true);
    if (d) return { key: d, index: -1 };
  }
  for (const k of Object.keys(mine)) if (!(k in ref) && !OWN_KEYS.includes(k)) return { key: k + ' (not in the reference)', index: -1 };
  return null;
}

// What the bytes change of the reference's own place: per top-level key, 'value' when the numbers or the lists change, 'type' when only the kind of array does; into `acc`.
function bytes_changes(ref, back, acc, where) {
  for (const k of new Set([...Object.keys(ref), ...Object.keys(back)])) {
    const loose = deep_diff(ref[k], back[k], k, false), strict = loose ? loose : deep_diff(ref[k], back[k], k, true);
    if (!strict) continue;
    const id = k + ' ' + (loose ? 'value' : 'type'), at = acc[id] || (acc[id] = { count: 0, path: strict + ' at ' + where });
    at.count++;
  }
}

function pick_cells(R, seed, G, n) {
  const sea = [], rest = [];
  for (let c = 0; c < CELLS; c++) {
    const [X, Y] = R.w7.cellWorldXY(SLOT, c);
    if (R.sea.isSeaCell(seed, X, Y)) sea.push(c);
    else if (c !== G.spawns[0]) rest.push(c);
  }
  const out = [G.spawns[0], ...sea.slice(0, 3)], want = Math.max(0, n - out.length);
  for (let i = 0; i < want; i++) out.push(rest[Math.floor((i * rest.length) / want)]);
  return out.slice(0, n);
}

async function check_seed(R, rules, seed, cells) {
  const G = R.w7.genWorld7(seed, SLOT), list = cells === 0 ? Array.from({ length: CELLS }, (_, c) => c) : pick_cells(R, seed, G, cells);
  const res = { seed, cells: list.length, equal: 0, first: null, bytes: {}, wordsBad: 0 };
  for (const c of list) {
    const b = R.w7.bakedCell(R.ctx, seed, SLOT, c, BIOME_V);
    const mine = land_bake(structuredClone(b.ir), rules), d = place_diff(mine, b.place);
    if (d === null) res.equal++;
    else if (res.first === null) res.first = { cell: c, key: d.key };
    if (words_differ(mine, b, rules)) res.wordsBad++;
    bytes_changes(b.place, R.baked.readBaked(R.baked.writeBaked(b.ir, b.place, { seed, cell: c })).place, res.bytes, 'seed ' + seed + ' cell ' + c);
  }
  return res;
}

// The words written out must give the IR's own words back (props, decals and canopy by kind; finds by kind).
function words_differ(mine, b, rules) {
  const w = land_bake_words(mine, rules), kinds = (l) => l.map((p) => p.kind).join();
  const finds = (l) => l.map((f) => f.kinds.join('+')).join();
  return kinds(w.props) !== kinds(b.ir.props) || kinds(w.canopy) !== kinds(b.ir.canopy) || finds(w.finds) !== finds(b.ir.finds);
}

async function open_all() {
  const R = await openReference(), root = ref_root() + '/prototypes/exploration/src/gen7/';
  R.sea = await import(pathToFileURL(root + 'sea.mjs').href);
  return R;
}

function run_worker(seed, cells) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [new URL(import.meta.url).pathname, '--worker', String(seed), String(cells)], { env: process.env });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('close', () => {
      const line = out.split('\n').find((l) => l.startsWith('RESULT '));
      resolve(line ? JSON.parse(line.slice(7)) : { seed, cells: 0, equal: 0, first: { cell: -1, key: 'worker failed: ' + out.slice(-300) }, bytes: {}, wordsBad: 0 });
    });
  });
}

async function run_parallel(seeds, cells) {
  const results = [];
  let next = 0;
  const lane = async () => {
    while (next < seeds.length) {
      const seed = seeds[next++], r = await run_worker(seed, cells);
      results.push(r);
      console.log(`seed ${seed}: ${r.equal} of ${r.cells} cells equal` + (r.first ? `; first difference cell ${r.first.cell}, key ${r.first.key}` : ''));
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, lane));
  return results;
}

function report_bytes(results) {
  const all = {};
  for (const r of results) for (const [k, v] of Object.entries(r.bytes)) { const a = all[k] || (all[k] = { count: 0, path: v.path }); a.count += v.count; }
  const keys = Object.keys(all).sort();
  console.log(keys.length === 0 ? 'the bytes change no key' : 'the bytes change: ' + keys.map((k) => `${k} (${all[k].count} cells, e.g. ${all[k].path})`).join('; '));
  const bad = results.reduce((n, r) => n + r.wordsBad, 0);
  if (bad > 0) console.log(`the words written out differ from the IR's on ${bad} cells`);
}

async function main() {
  const argv = process.argv.slice(2), all = argv.includes('--all');
  const arg = (name, dflt) => (argv.includes(name) ? Number(argv[argv.indexOf(name) + 1]) : dflt);
  if (argv[0] === '--worker') {
    const r = await check_seed(await open_all(), rules_read(), Number(argv[1]), Number(argv[2]));
    console.log('RESULT ' + JSON.stringify(r));
    return 0;
  }
  const seeds = seeds_of(all).slice(0, arg('--seeds', all ? 48 : 3)), cells = all ? 0 : arg('--cells', 20);
  const results = await run_parallel(seeds, cells);
  const by = Object.fromEntries(results.map((r) => [r.seed, r.first ? { key: r.first.key, index: r.first.cell } : null]));
  report_bytes(results);
  const code = await run_module('bake', seeds, (s) => by[s]);
  parts_line('bake', ['cells', 'words']);
  return code;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) process.exitCode = await main();   // importing it (the unit test) runs nothing
