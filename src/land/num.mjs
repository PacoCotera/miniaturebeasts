// The land maker's library maths, written out (docs/land-maker-port.md rule 3): the only file of the land layer that stands in for Math.round, Math.hypot, Math.sin and Math.cos,
// and the whole-number helpers of the reference's core/base/whole.mjs. Everything here is + - * / sqrt floor compares and bit moves, so a C twin gives the same bits.
// Where V8 has a rule (its hypot, its fdlibm sin and cos), the steps are V8's in V8's order; tools/land/check-num.mjs proves each against the live Math functions.

const F64 = new Float64Array(1);
const U32 = new Uint32Array(F64.buffer);
const I32 = new Int32Array(F64.buffer);
// The two halves of a double sit in the order of the machine's memory; the layer runs on little-endian machines (x86, ARM) and the checker would say at once if not.
const HI = 1;
const LO = 0;
// The reduced argument of the trig functions, as the head and the tail of it (fdlibm's y[0], y[1]).
const Y = new Float64Array(2);

const TWO_52 = 4503599627370496;

function high_word(x) {
  F64[0] = x;
  return I32[HI];
}

// ---- round ----

// JavaScript's Math.round: the nearest whole number, halves up (also below zero); -0 stays -0 and a value in [-0.5, 0) becomes -0.
export function num_round(x) {
  if (!(x - x === 0) || x >= TWO_52 || x <= -TWO_52) return x;
  const f = Math.floor(x);
  const r = x - f >= 0.5 ? f + 1 : f;
  if (r === 0 && (x < 0 || (x === 0 && 1 / x < 0))) return -0;
  return r;
}

// ---- hypot ----

// Math.hypot of two numbers as V8 computes it: the larger magnitude is the scale, the squares of the quotients are summed with a compensation (Kahan), one square root.
export function num_hypot(a, b) {
  const x = Math.abs(a);
  const y = Math.abs(b);
  if (x === Infinity || y === Infinity) return Infinity;
  if (x !== x || y !== y) return NaN;
  const max = x > y ? x : y;
  if (max === 0) return 0;
  let sum = 0;
  let comp = 0;
  let n = x / max;
  let term = n * n - comp;
  let pre = sum + term;
  comp = pre - sum - term;
  sum = pre;
  n = y / max;
  term = n * n - comp;
  pre = sum + term;
  sum = pre;
  return Math.sqrt(sum) * max;
}

// ---- sin and cos: fdlibm's, as V8 has them (ieee754.cc) ----

const S1 = -1.66666666666666324348e-1;
const S2 = 8.33333333332248946124e-3;
const S3 = -1.9841269829857949313e-4;
const S4 = 2.75573137070700676789e-6;
const S5 = -2.50507602534068634195e-8;
const S6 = 1.58969099521155010221e-10;
const C1 = 4.16666666666666019037e-2;
const C2 = -1.38888888888741095749e-3;
const C3 = 2.48015872894767294178e-5;
const C4 = -2.75573143513906633035e-7;
const C5 = 2.0875723212981748279e-9;
const C6 = -1.13596475577881948265e-11;

const INV_PIO2 = 6.36619772367581382433e-1;
const PIO2_1 = 1.57079632673412561417;
const PIO2_1T = 6.07710050650619224932e-11;
const PIO2_2 = 6.0771005063039659766e-11;
const PIO2_2T = 2.02226624879595063154e-21;
const PIO2_3 = 2.0222662487111664558e-21;
const PIO2_3T = 8.47842766036889956997e-32;

// The high words of n * pi / 2 for n = 1 to 32: when the argument's high word differs from the multiple's, one step of the reduction is enough.
const NPIO2_HW = new Int32Array([
  0x3ff921fb, 0x400921fb, 0x4012d97c, 0x401921fb, 0x401f6a7a, 0x4022d97c, 0x4025fdbb, 0x402921fb, 0x402c463a, 0x402f6a7a, 0x4031475c, 0x4032d97c, 0x40346b9c, 0x4035fdbb, 0x40378fdb, 0x403921fb,
  0x403ab41b, 0x403c463a, 0x403dd85a, 0x403f6a7a, 0x40407e4c, 0x4041475c, 0x4042106c, 0x4042d97c, 0x4043a28c, 0x40446b9c, 0x404534ac, 0x4045fdbb, 0x4046c6cb, 0x40478fdb, 0x404858eb, 0x404921fb,
]);

const HW_PIO4 = 0x3fe921fb;
const HW_3PIO4 = 0x4002d97c;
const HW_MEDIUM = 0x413921fb;
const HW_PIO2 = 0x3ff921fb;
const HW_INF = 0x7ff00000;

// sin(x + y) for |x| <= pi/4; iy 0 when the tail y is zero.
function kernel_sin(x, y, iy) {
  const ix = high_word(x) & 0x7fffffff;
  if (ix < 0x3e400000 && (x | 0) === 0) return x;
  const z = x * x;
  const v = z * x;
  const r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
  if (iy === 0) return x + v * (S1 + z * r);
  return x - (z * (0.5 * y - v * r) - y - v * S1);
}

// cos(x + y) for |x| <= pi/4.
function kernel_cos(x, y) {
  const ix = high_word(x) & 0x7fffffff;
  if (ix < 0x3e400000 && (x | 0) === 0) return 1;
  const z = x * x;
  const r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
  if (ix < 0x3fd33333) return 1 - (0.5 * z - (z * r - x * y));
  let qx = 0.28125;
  if (ix <= 0x3fe90000) {
    U32[HI] = ix - 0x00200000;
    U32[LO] = 0;
    qx = F64[0];
  }
  const hz = 0.5 * z - qx;
  const a = 1 - qx;
  return a - (hz - (z * r - x * y));
}

// The reduction for |x| below 3 pi / 4: n is +1 or -1 (hx the signed high word).
function reduce_near(x, hx, ix) {
  const up = hx > 0;
  let z = up ? x - PIO2_1 : x + PIO2_1;
  if (ix !== HW_PIO2) {
    Y[0] = up ? z - PIO2_1T : z + PIO2_1T;
    Y[1] = up ? z - Y[0] - PIO2_1T : z - Y[0] + PIO2_1T;
  } else {
    z = up ? z - PIO2_2 : z + PIO2_2;
    Y[0] = up ? z - PIO2_2T : z + PIO2_2T;
    Y[1] = up ? z - Y[0] - PIO2_2T : z - Y[0] + PIO2_2T;
  }
  return up ? 1 : -1;
}

// The two finer steps of the medium reduction, taken when the first leaves too few good bits.
function reduce_finer(fn, r0, j) {
  let r = r0;
  let t = r;
  let w = fn * PIO2_2;
  r = t - w;
  w = fn * PIO2_2T - (t - r - w);
  Y[0] = r - w;
  if (j - ((high_word(Y[0]) >> 20) & 0x7ff) > 49) {
    t = r;
    w = fn * PIO2_3;
    r = t - w;
    w = fn * PIO2_3T - (t - r - w);
    Y[0] = r - w;
  }
  Y[1] = r - Y[0] - w;
}

// The reduction for |x| up to 2^19 * pi / 2: n and the head and tail of x - n * pi / 2 in Y.
function reduce_medium(x, hx, ix) {
  const t = Math.abs(x);
  const n = Math.floor(t * INV_PIO2 + 0.5);
  const r = t - n * PIO2_1;
  const w = n * PIO2_1T;
  if (n < 32 && ix !== NPIO2_HW[n - 1]) {
    Y[0] = r - w;
    Y[1] = r - Y[0] - w;
  } else {
    const j = ix >> 20;
    Y[0] = r - w;
    if (j - ((high_word(Y[0]) >> 20) & 0x7ff) > 16) reduce_finer(n, r, j);
    else Y[1] = r - Y[0] - w;
  }
  if (hx < 0) {
    Y[0] = -Y[0];
    Y[1] = -Y[1];
    return -n;
  }
  return n;
}

// fdlibm's __ieee754_rem_pio2 for |x| up to 2^19 * pi / 2 (about 823,549): n in -n..n, Y the reduced argument. Larger arguments return -1 << 30, a mark the callers turn into NaN.
function rem_pio2(x) {
  const hx = high_word(x);
  const ix = hx & 0x7fffffff;
  if (ix <= HW_PIO4) {
    Y[0] = x;
    Y[1] = 0;
    return 0;
  }
  if (ix < HW_3PIO4) return reduce_near(x, hx, ix);
  if (ix <= HW_MEDIUM) return reduce_medium(x, hx, ix);
  return -1 << 30;
}

// Math.sin as V8 computes it, for finite |x| up to about 823,549 (the land's angles are below 8); beyond that, and for an infinity or NaN, NaN.
export function num_sin(x) {
  const ix = high_word(x) & 0x7fffffff;
  if (ix <= HW_PIO4) return kernel_sin(x, 0, 0);
  if (ix >= HW_INF) return x - x;
  const n = rem_pio2(x);
  if (n === -1 << 30) return NaN;
  const q = n & 3;
  if (q === 0) return kernel_sin(Y[0], Y[1], 1);
  if (q === 1) return kernel_cos(Y[0], Y[1]);
  if (q === 2) return -kernel_sin(Y[0], Y[1], 1);
  return -kernel_cos(Y[0], Y[1]);
}

// Math.cos as V8 computes it, with the same range as num_sin.
export function num_cos(x) {
  const ix = high_word(x) & 0x7fffffff;
  if (ix <= HW_PIO4) return kernel_cos(x, 0);
  if (ix >= HW_INF) return x - x;
  const n = rem_pio2(x);
  if (n === -1 << 30) return NaN;
  const q = n & 3;
  if (q === 0) return kernel_cos(Y[0], Y[1]);
  if (q === 1) return -kernel_sin(Y[0], Y[1], 1);
  if (q === 2) return -kernel_cos(Y[0], Y[1]);
  return kernel_sin(Y[0], Y[1], 1);
}

// ---- sort ----

// A stable sort of the first n entries of the index array idx. cmp(a, b, rec) answers a number below zero, zero or above zero for the two entries a and b; rec is the caller's record, passed through.
// tmp is a scratch array at least as long as n. A bottom-up merge: an entry of the right run goes first only when the compare puts it strictly before, so equal entries keep their order,
// which is what the reference's Array.prototype.sort does and what C's qsort does not.
export function num_sort(idx, n, cmp, rec, tmp) {
  let from = idx;
  let to = tmp;
  for (let w = 1; w < n; w *= 2) {
    for (let lo = 0; lo < n; lo += 2 * w) merge_run(from, to, lo, Math.min(lo + w, n), Math.min(lo + 2 * w, n), cmp, rec);
    const t = from;
    from = to;
    to = t;
  }
  if (from !== idx) for (let i = 0; i < n; i++) idx[i] = from[i];
}

function merge_run(from, to, lo, mid, hi, cmp, rec) {
  let i = lo;
  let j = mid;
  let k = lo;
  while (i < mid && j < hi) {
    if (cmp(from[j], from[i], rec) < 0) to[k++] = from[j++];
    else to[k++] = from[i++];
  }
  while (i < mid) to[k++] = from[i++];
  while (j < hi) to[k++] = from[j++];
}

// ---- the whole helpers of core/base/whole.mjs ----

const SAFE = 9007199254740991;

// 2 to the power bits for a whole bits 0..62: a table of constants made once by doubling (no **); a power of two is exact in a double.
const POW2 = new Float64Array(63);
POW2[0] = 1;
for (let i = 1; i < 63; i++) POW2[i] = POW2[i - 1] * 2;

function pow2(bits) {
  return POW2[bits];
}

// floor(a / b) for whole a >= 0 and whole b > 0.
export function num_div(a, b) {
  return Math.floor(a / b);
}

// floor(v / 2^bits) for any whole v, when v stays exact (below 2^53).
export function num_shr(v, bits) {
  return Math.floor(v / pow2(bits));
}

// The quotient of whole a by whole b > 0, rounded toward zero.
export function num_quot(a, b) {
  return a < 0 ? -Math.floor(-a / b) : Math.floor(a / b);
}

// floor(a * n / 2^bits) for whole a, n >= 0, whole bits 1..32. The reference throws when the product leaves the exact range; a function that cannot throw answers -1 there
// (the land never asks, the checker shows it).
export function num_scale(a, n, bits) {
  const p = a * n;
  if (p > SAFE) return -1;
  return num_div(p, pow2(bits));
}

// The whole square root: the largest r with r * r <= n, for whole n in 0..2^53.
export function num_isqrt(n) {
  let r = Math.floor(Math.sqrt(n));
  while (r * r > n) r--;
  while ((r + 1) * (r + 1) <= n) r++;
  return r;
}
