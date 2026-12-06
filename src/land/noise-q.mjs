// The core's whole-number gradient noise (the reference's core/base/noise.mjs, version 1), as it is: every value a whole number, every product under 2^53, the same value for the same seed and tile.
// A position is in Q8 tiles (the centre of tile (gx, gy) is 256 gx + 128, 256 gy + 128); a field value is Q16 (65536 is 1.0).
// The reference's two caches (OCTS, the last lattice cell of an octave; WARPS, the two warp seeds) and its table of fades only saved work: here a call makes its own corner gradients,
// its octave seeds and its fades, and gives the same numbers (tools/land/check-num.mjs proves it on 48 seeds). warp answers two numbers, so it is two functions, noise_warp_x and noise_warp_y.
import { num_shr, num_quot } from './num.mjs';

const N1 = 0xd2a80a3f;
const N2 = 0xa884f197;
const N3 = 0x6c736f4b;
const N4 = 0xb79f3abb;
const N5 = 0x1b56c4f5;
const ONE = 65536;
const KY = 198491317; // hash2's row multiplier
const GX = new Int32Array([1, -1, 0, 0, 1, -1, 1, -1]);
const GY = new Int32Array([0, 0, 1, -1, 1, 1, -1, -1]);

// The 32-bit lattice hash of a position and a seed.
export function noise_hash1(pos, seed) {
  let m = Math.imul(pos | 0, N1) >>> 0;
  m = (m + (seed >>> 0)) >>> 0;
  m = (m ^ (m >>> 9)) >>> 0;
  m = (m + N2) >>> 0;
  m = (m ^ (m >>> 11)) >>> 0;
  m = Math.imul(m, N3) >>> 0;
  m = (m ^ (m >>> 13)) >>> 0;
  m = (m + N4) >>> 0;
  m = (m ^ (m >>> 15)) >>> 0;
  m = Math.imul(m, N5) >>> 0;
  return (m ^ (m >>> 17)) >>> 0;
}

export function noise_hash2(x, y, seed) {
  return noise_hash1((x | 0) + Math.imul(198491317, y | 0), seed);
}

// A seed per realm seed, layer name and octave k: the hash of k, then of each character of the name.
export function noise_sub_seed(seed, name, k) {
  let h = noise_hash1(k, seed >>> 0);
  for (let i = 0; i < name.length; i++) h = noise_hash1(name.charCodeAt(i), h);
  return h;
}

// The quintic fade 6t^5 - 15t^4 + 10t^3 on t in Q16, the result Q16.
export function noise_fade(t) {
  const t2 = num_shr(t * t, 16);
  const t3 = num_shr(t2 * t, 16);
  return num_shr(t3 * (num_shr(t * (6 * t - 15 * ONE), 16) + 10 * ONE), 16);
}

// The gradient number (0..7) of lattice corner pos: the last word of noise_hash1, & 7.
function gnum(pos, seed) {
  return noise_hash1(pos, seed) & 7;
}

// The noise of one octave from the four corner gradients and the fractions fx, fy (Q16).
function mix_grad(g00, g10, g01, g11, fx, fy) {
  const fx1 = fx - ONE;
  const fy1 = fy - ONE;
  const n00 = GX[g00] * fx + GY[g00] * fy;
  const n10 = GX[g10] * fx1 + GY[g10] * fy;
  const n01 = GX[g01] * fx + GY[g01] * fy1;
  const n11 = GX[g11] * fx1 + GY[g11] * fy1;
  const u = noise_fade(fx);
  const v = noise_fade(fy);
  const a = n00 + num_shr((n10 - n00) * u, 16);
  const b = n01 + num_shr((n11 - n01) * u, 16);
  return a + num_shr((b - a) * v, 16);
}

// One octave at a position on a lattice of spacing 2^s tiles.
function octave(px, py, s, sd) {
  const sh = 8 + s;
  const mask = (1 << sh) - 1;
  const ix = px >> sh;
  const iy = py >> sh;
  const fx = (px & mask) << (16 - sh);
  const fy = (py & mask) << (16 - sh);
  const r0 = Math.imul(KY, iy);
  const r1 = Math.imul(KY, iy + 1);
  return mix_grad(gnum((ix + r0) | 0, sd), gnum((ix + 1 + r0) | 0, sd), gnum((ix + r1) | 0, sd), gnum((ix + 1 + r1) | 0, sd), fx, fy);
}

// Gradient noise on a lattice of spacing 2^s tiles, about -65536 .. 65536.
export function noise_grad2(px, py, s, seed) {
  return octave(px, py, s, seed >>> 0);
}

// The fractal sum: spacing 2^s0 halving per octave, weights oct-1 .. 0 powers of two; the octave seeds are noise_sub_seed(seed, 'oct', o).
export function noise_fbm(px, py, s0, octaves, seed) {
  const key = seed >>> 0;
  let sum = 0;
  let wsum = 0;
  for (let o = 0; o < octaves; o++) {
    const w = 1 << (octaves - 1 - o);
    sum += w * octave(px, py, s0 - o, noise_sub_seed(key, 'oct', o));
    wsum += w;
  }
  return num_quot(sum, wsum) | 0;
}

// The position moved by up to `reach` tiles, in Q8, along x (the warpx seed) and along y (the warpy seed).
export function noise_warp_x(px, py, seed, reach) {
  return (noise_fbm(px, py, 5, 2, noise_sub_seed(seed >>> 0, 'warpx', 0)) * reach) >> 8;
}

export function noise_warp_y(px, py, seed, reach) {
  return (noise_fbm(px, py, 5, 2, noise_sub_seed(seed >>> 0, 'warpy', 0)) * reach) >> 8;
}

// The land's detail at a tile: 4 octaves (32, 16, 8, 4 tiles) at the warped position.
export function noise_detail(gx, gy, seed, reach) {
  const px = 256 * gx + 128;
  const py = 256 * gy + 128;
  const wx = noise_warp_x(px, py, seed, reach);
  const wy = noise_warp_y(px, py, seed, reach);
  return noise_fbm(px + wx, py + wy, 5, 4, noise_sub_seed(seed, 'detail', 0));
}
