// The checker of the land's numbers (docs/land-maker-port.md job 1): runs the reference's function and the port's on the same input and compares by bits.
//   node tools/land/check-num.mjs [--all] [num] [noise-q] [simplex] [heap] [stream]
// With no module named, all five run; --all runs the 48 seeds where a module takes seeds (three seeds without it). Prints one line a module, "equal" or the first difference; exit 1 on any difference.
// The reference tree is LAND_REF, else .scratch/refx (tools/land/ref.mjs). The reference is read only; nothing is tapped or exported for this checker.
import { pathToFileURL } from 'node:url';
import { openReference, ref_root, seeds_of, same_double, parts_line } from './ref.mjs';
import { dice_stream_new, dice_stream_next, dice_stream_below } from '../../src/rules/dice.mjs';
import { num_round, num_hypot, num_sin, num_cos, num_sort, num_div, num_shr, num_quot, num_scale, num_isqrt } from '../../src/land/num.mjs';
import { noise_hash1, noise_hash2, noise_sub_seed, noise_fade, noise_grad2, noise_fbm, noise_warp_x, noise_warp_y, noise_detail } from '../../src/land/noise-q.mjs';
import { simplex_field, simplex_at } from '../../src/land/simplex.mjs';
import { heap_new, heap_push, heap_pop, heap_peek_value } from '../../src/land/heap.mjs';

const HOME_SLOT = [2, 2];
const BIOME_V = 3;
const MILLION = 1000000;

// The checker's own inputs come from a seeded stream (the dice's, a whole-number generator).
function stream_of(seed) {
  return dice_stream_new(seed);
}
function share(st) {
  return dice_stream_next(st) / 4294967296;
}
function whole(st, lo, hi) {
  return lo + dice_stream_below(st, hi - lo + 1);
}
// A double of a random sign and a random size, 10^-2 .. 10^5.
function wide(st) {
  let m = 0.01;
  for (let k = whole(st, 0, 7); k > 0; k--) m *= 10;
  return (share(st) - 0.5) * 2 * m;
}

// ---- num ----

const EDGES = [0, -0, 0.5, -0.5, 1.5, -1.5, 2.5, -2.5, 0.49999999999999994, -0.49999999999999994, 4503599627370495.5, 4503599627370496, 1e300, -1e300, Infinity, -Infinity, NaN, 1e-300, 5e-324, Math.PI, -Math.PI, Math.PI / 2, Math.PI / 4, 3 * Math.PI / 4, 1e5, 823549, 2e-9, 7.450580596923828e-9];

function angle(st) {
  const k = whole(st, 0, 5);
  if (k === 0) return (share(st) - 0.5) * 16;
  if (k === 1) return (share(st) - 0.5) * 2 * 823000;
  if (k === 2) return whole(st, -100, 100) * (Math.PI / 2) + (share(st) - 0.5) * 1e-6;
  if (k === 3) return (share(st) - 0.5) * 1e-7;
  return wide(st);
}

// One function pair on the million inputs and the edges: the count of inputs and the first input that differs (null when equal).
function compare_one(name, mine, ref, make_args, seed) {
  const st = stream_of(seed);
  for (let i = 0; i < MILLION + EDGES.length; i++) {
    const args = i < MILLION ? make_args(st) : [EDGES[i - MILLION], EDGES[(i * 7) % EDGES.length]];
    // num_sin and num_cos answer for |x| up to 823,549 (their stated range); a finite argument beyond is not asked.
    if ((name === 'sin' || name === 'cos') && Number.isFinite(args[0]) && Math.abs(args[0]) > 823549) continue;
    if (!same_double(mine(args[0], args[1]), ref(args[0], args[1]))) return { name, args };
  }
  return null;
}

// Every argument list the reference's Math.round, hypot, sin and cos get while the reference bakes cells: compared on the fly, counted.
async function reference_calls(R) {
  const original = { round: Math.round, hypot: Math.hypot, sin: Math.sin, cos: Math.cos };
  const mine = { round: num_round, hypot: num_hypot, sin: num_sin, cos: num_cos };
  const out = { calls: { round: 0, hypot: 0, sin: 0, cos: 0 }, bad: null, cells: 0 };
  for (const k of Object.keys(mine)) {
    Math[k] = function (a, b) {
      const r = original[k].apply(Math, arguments);
      out.calls[k]++;
      const m = k === 'hypot' && arguments.length !== 2 ? r : mine[k](a, b);
      if (!same_double(m, r) && !out.bad) out.bad = { name: k, args: Array.from(arguments), got: m, want: r };
      return r;
    };
  }
  try {
    for (const seed of seeds_of(false)) {
      R.w7.genWorld7(seed, HOME_SLOT);
      for (let i = 0; i < 40; i++, out.cells++) R.w7.bakedCell(R.ctx, seed, HOME_SLOT, i * 8, BIOME_V);
    }
  } finally {
    Object.assign(Math, original);
  }
  return out;
}

function sort_check(seed) {
  const st = stream_of(seed);
  for (let run = 0; run < 2000; run++) {
    const n = whole(st, 0, 60);
    const keys = new Int32Array(n);
    for (let i = 0; i < n; i++) keys[i] = whole(st, 0, 7);
    const want = Array.from({ length: n }, (_, i) => i).sort((a, b) => keys[a] - keys[b]);
    const idx = Int32Array.from({ length: n }, (_, i) => i);
    num_sort(idx, n, by_key, keys, new Int32Array(n));
    if (want.some((v, i) => v !== idx[i])) return { name: 'sort', args: [run, n] };
  }
  return null;
}

function by_key(a, b, keys) {
  return keys[a] - keys[b];
}

async function reference_whole(ref) {
  const W = await import(pathToFileURL(ref + '/prototypes/core/base/whole.mjs').href);
  const st = stream_of(77);
  for (let i = 0; i < 200000; i++) {
    const a = whole(st, 0, 2 ** 30) * whole(st, 1, 1000);
    const b = whole(st, 1, 100000);
    const s = whole(st, -(2 ** 40), 2 ** 40);
    const bits = whole(st, 0, 32);
    const n = whole(st, 0, 2 ** 24);
    const m = whole(st, 0, 2 ** 20);
    const sb = whole(st, 1, 32);
    const equal = num_div(a, b) === W.div(a, b) && num_shr(s, bits) === W.shr(s, bits) && num_quot(s, b) === W.quot(s, b) && num_scale(n, m, sb) === W.scale(n, m, sb) && num_isqrt(a) === W.isqrt(a);
    if (!equal) return { name: 'whole', args: [a, b, s, bits, n, m, sb] };
  }
  return null;
}

async function check_num(R, ref) {
  const rs = Math;
  const pairs = [
    ['round', num_round, rs.round, (st) => [wide(st)]],
    ['hypot', num_hypot, rs.hypot, (st) => [wide(st), wide(st)]],
    ['sin', num_sin, rs.sin, (st) => [angle(st)]],
    ['cos', num_cos, rs.cos, (st) => [angle(st)]],
  ];
  const lines = [];
  for (const [name, mine, theirs, args] of pairs) {
    const d = compare_one(name, mine, theirs, args, 1000 + lines.length);
    if (d) return `num: DIFFERENT ${d.name} at ${JSON.stringify(d.args)}`;
    lines.push(`${name} ${MILLION} inputs`);
  }
  const bad = sort_check(5) || (await reference_whole(ref));
  if (bad) return `num: DIFFERENT ${bad.name} at ${JSON.stringify(bad.args)}`;
  const r = await reference_calls(R);
  if (r.bad) return `num: DIFFERENT ${r.bad.name} on the reference's own call ${JSON.stringify(r.bad.args)}: got ${r.bad.got}, want ${r.bad.want}`;
  const c = r.calls;
  return `num: equal (${lines.join(', ')}, sort 2000 runs, whole 200000 draws, and on bakedCell ${r.cells} cells: round ${c.round}, hypot ${c.hypot}, sin ${c.sin}, cos ${c.cos} calls)`;
}

// ---- noise-q ----

const NAMES = ['oct', 'warpx', 'warpy', 'detail', 'a', 'forest'];

function noise_seed(N, seed, st) {
  for (let i = 0; i < 20000; i++) {
    const px = whole(st, -1048576, 1048576);
    const py = whole(st, -1048576, 1048576);
    const s = whole(st, 0, 8);
    const s0 = whole(st, 3, 8);
    const oct = whole(st, 1, 4);
    const t = whole(st, 0, 65535);
    const name = NAMES[i % NAMES.length];
    const reach = i % 3 === 0 ? 6 : whole(st, 1, 12);
    const w = N.warp(px, py, seed, reach);
    const got = [noise_hash1(px, seed), noise_hash2(px, py, seed), noise_sub_seed(seed, name, i % 5), noise_fade(t), noise_grad2(px, py, s, seed), noise_fbm(px, py, s0, oct, seed), noise_warp_x(px, py, seed, reach), noise_warp_y(px, py, seed, reach), noise_detail(px >> 8, py >> 8, seed, reach)];
    const want = [N.hash1(px, seed), N.hash2(px, py, seed), N.subSeed(seed, name, i % 5), N.fade(t), N.grad2(px, py, s, seed), N.fbm(px, py, s0, oct, seed), w.x, w.y, N.detail(px >> 8, py >> 8, seed, reach)];
    for (let k = 0; k < got.length; k++) if (got[k] !== want[k]) return { seed, k, px, py };
  }
  return null;
}

async function check_noise_q(ref, seeds) {
  const N = await import(pathToFileURL(ref + '/prototypes/core/base/noise.mjs').href);
  const st = stream_of(3);
  for (const seed of seeds) {
    const d = noise_seed(N, seed, st);
    if (d) return `noise-q: DIFFERENT seed ${d.seed}, function ${['hash1', 'hash2', 'subSeed', 'fade', 'grad2', 'fbm', 'warp.x', 'warp.y', 'detail'][d.k]}, at ${d.px}, ${d.py}`;
  }
  return `noise-q: equal (hash1, hash2, subSeed, fade, grad2, fbm, warp x and y, detail: ${seeds.length} seeds, 20000 positions each, negatives among them)`;
}

// ---- simplex ----

// Every noiseField call of gen7/ (world.mjs fieldsAt and the realm, place.mjs tile context, levels.mjs, decor.mjs): tag, frequency, fractal, octaves. Found by tapping the reference's noiseField while it bakes (see the report).
const FIELDS = [
  ['elev', 0.07692307692307693, 'FBm', 4], ['ridge', 0.1, 'Ridged', 3], ['warpx', 0.05555555555555555, 'FBm', 2], ['warpy', 0.05555555555555555, 'FBm', 2],
  ['moist', 0.1111111111111111, 'FBm', 3], ['wild', 0.16666666666666666, 'FBm', 3], ['temp', 0.041666666666666664, 'FBm', 2],
  ['t-wet', 0.08333333333333333, 'FBm', 2], ['t-forest', 0.1, 'FBm', 2], ['t-rock', 0.1111111111111111, 'FBm', 2], ['t-scrub', 0.2, 'FBm', 1],
  ['trail-wobble', 0.16666666666666666, 'FBm', 2], ['t-floor', 0.125, 'FBm', 2], ['t-dry', 0.1111111111111111, 'FBm', 2], ['t-chan', 0.07142857142857142, 'FBm', 1],
  ['t-chan-gap', 0.09090909090909091, 'FBm', 2], ['ground-mix', 0.2, 'FBm', 2], ['g3-grove', 0.05555555555555555, 'FBm', 2], ['g3-meadow', 0.18181818181818182, 'FBm', 2],
];

function field_seed(W, seed, st) {
  let n = 0;
  for (const [tag, freq, fractal, oct] of FIELDS) {
    const want = W.noiseField(seed, tag, freq, fractal, oct);
    const mine = simplex_field(seed, tag, freq, fractal === 'Ridged' ? 1 : 0, oct);
    for (let i = 0; i < 16000; i++, n++) {
      const x = i < 8000 ? i % 80 : whole(st, 0, 1919);
      const y = i < 8000 ? Math.floor(i / 80) : whole(st, 0, 2799);
      if (!same_double(simplex_at(mine, x, y), want(x, y))) return { seed, tag, x, y };
    }
  }
  return null;
}

async function check_simplex(ref, seeds) {
  const W = await import(pathToFileURL(ref + '/prototypes/exploration/src/gen7/world.mjs').href);
  const st = stream_of(9);
  for (const seed of seeds) {
    const d = field_seed(W, seed, st);
    if (d) return `simplex: DIFFERENT seed ${d.seed}, tag ${d.tag}, at ${d.x}, ${d.y}`;
  }
  return `simplex: equal (${FIELDS.length} fields of noiseField, ${seeds.length} seeds, 8000 cell centres and 8000 tile positions each, by bits)`;
}

// ---- heap ----

async function check_heap(ref) {
  const Q = (await import(pathToFileURL(ref + '/prototypes/exploration/node_modules/flatqueue/index.js').href)).default;
  const st = stream_of(21);
  for (let run = 0; run < 200; run++) {
    const q = new Q();
    const h = heap_new(5000);
    const spread = whole(st, 3, 60);
    for (let i = 0; i < 5000; i++) {
      if (whole(st, 0, 2) === 0 && q.length > 0) {
        if (q.peekValue() !== heap_peek_value(h) || q.pop() !== heap_pop(h)) return `heap: DIFFERENT run ${run}, step ${i} (pop)`;
      } else {
        const v = whole(st, 0, spread) * (run % 2 === 0 ? 1 : 0.5);
        q.push(i, v);
        heap_push(h, i, v);
      }
    }
    while (q.length > 0) if (q.pop() !== heap_pop(h)) return `heap: DIFFERENT run ${run} (drain)`;
  }
  const small = heap_new(2);
  heap_push(small, 1, 1);
  heap_push(small, 2, 1);
  if (heap_push(small, 3, 1) !== 0 || small.refused !== 1 || small.length !== 2) return 'heap: DIFFERENT a push past the size is not refused and counted';
  return 'heap: equal (200 runs of 5000 pushes and pops, many equal values; a push past the size refused and counted)';
}

// ---- the stream ----

async function check_stream(ref) {
  const W = await import(pathToFileURL(ref + '/prototypes/exploration/src/logic/world.mjs').href);
  const st = stream_of(33);
  for (let k = 0; k < 20; k++) {
    const seed = dice_stream_next(st);
    const R = W.makeRng(seed);
    const mine = dice_stream_new(seed);
    for (let i = 0; i < 10000; i++) {
      const n = whole(st, 1, 2097152);
      if (R.int(n) !== dice_stream_below(mine, n)) return `stream: DIFFERENT int, seed ${seed}, draw ${i}`;
    }
    const R2 = W.makeRng(seed);
    const mine2 = dice_stream_new(seed);
    for (let i = 0; i < 10000; i++) if (R2.f() !== dice_stream_next(mine2) / 4294967296) return `stream: DIFFERENT f, seed ${seed}, draw ${i}`;
  }
  return 'stream: equal (makeRng.int against dice_stream_below and makeRng.f against dice_stream_next / 2^32: 20 seeds, 10000 draws each; the land calls only int)';
}

async function main() {
  const args = process.argv.slice(2);
  const all = args.includes('--all');
  const want = args.filter((a) => !a.startsWith('--'));
  const ref = ref_root().replace(/\/$/, '');
  const seeds = seeds_of(all);
  const on = (m) => want.length === 0 || want.includes(m);
  const R = on('num') ? await openReference(ref) : null;
  const lines = [];
  if (on('num')) lines.push(await check_num(R, ref));
  if (on('noise-q')) lines.push(await check_noise_q(ref, seeds));
  if (on('simplex')) lines.push(await check_simplex(ref, seeds));
  if (on('heap')) lines.push(await check_heap(ref));
  if (on('stream')) lines.push(await check_stream(ref));
  for (const l of lines) console.log(l);
  parts_line('num', ['num', 'noise-q', 'simplex', 'heap', 'stream'].filter(on));
  process.exit(lines.every((l) => l.includes(': equal')) ? 0 : 1);
}

await main();
