// The realm's field noise in the reference's doubles (prototypes/exploration/src/gen7/world.mjs:18-58): OpenSimplex2 in 2D, FBm or Ridged, every operation in the reference's order, so the same double to the last bit.
// A field is a record { seed, freq, octaves, lac, gain, bound, ridged }, made by simplex_field from the realm seed and the field's tag and read by simplex_at.
// What the reference takes from the package fastnoise-lite 1.1.1: the seed, the frequency, the octaves, the lacunarity (its default 2), the gain, the fractal bounding (written out below) and the gradient table (simplex-k.mjs).
// The maths is + - * / and Math.floor, Math.abs, Math.imul, which are exact; nothing here is a library function that C answers differently.
import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';
import { SIMPLEX_GRADIENTS } from './simplex-k.mjs';

const SQRT3 = 1.7320508075688772935274463415059;
const F2 = 0.5 * (SQRT3 - 1);
const G2S = (3 - SQRT3) / 6;
const PX = 501125321;
const PY = 1136930381;
const C2A = 2 * (1 - 2 * G2S) * (1 / G2S - 2);
const C2B = -2 * (1 - 2 * G2S) * (1 - 2 * G2S);
const G2M = 2 * G2S - 1;
const G2N = G2S - 1;
const SCALE = 99.83685446303647;
const HASH_MUL = 0x27d4eb2d;
const LACUNARITY = 2.0;
const GAIN = 0.5;

// The package's _CalculateFractalBounding: 1 over the sum of the amplitudes, 1 + gain + gain^2 + ... for the octaves.
function bounding_of(octaves, gain) {
  const g = Math.abs(gain);
  let amp = g;
  let sum = 1.0;
  for (let i = 1; i < octaves; i++) {
    sum += amp;
    amp *= g;
  }
  return 1 / sum;
}

// The field of a realm seed and a tag (the reference's noiseField): the package's seed is hash(seed, 'gen7', tag) | 0, the frequency freq, the gain 0.5.
// ridged is 1 for the Ridged fractal and 0 for FBm.
export function simplex_field(realm_seed, tag, freq, ridged, octaves) {
  const h = dice_end(dice_str(dice_str(dice_int(dice_start(), realm_seed), 'gen7'), tag));
  return { seed: h | 0, freq, octaves, lac: LACUNARITY, gain: GAIN, bound: bounding_of(octaves, GAIN), ridged };
}

// One octave of 2D OpenSimplex2 at (x, y) with the octave's seed.
function single(seed, x, y) {
  const G = SIMPLEX_GRADIENTS;
  const i0 = Math.floor(x);
  const j0 = Math.floor(y);
  const xi = x - i0;
  const yi = y - j0;
  const t = (xi + yi) * G2S;
  const x0 = xi - t;
  const y0 = yi - t;
  const i = Math.imul(i0, PX);
  const j = Math.imul(j0, PY);
  let n0 = 0;
  let n1 = 0;
  let n2 = 0;
  let h;
  const a = 0.5 - x0 * x0 - y0 * y0;
  if (a > 0) {
    h = Math.imul(seed ^ i ^ j, HASH_MUL);
    h ^= h >> 15;
    h &= 254;
    n0 = a * a * (a * a) * (x0 * G[h] + y0 * G[h | 1]);
  }
  const c = C2A * t + (C2B + a);
  if (c > 0) {
    const x2 = x0 + G2M;
    const y2 = y0 + G2M;
    h = Math.imul(seed ^ (i + PX) ^ (j + PY), HASH_MUL);
    h ^= h >> 15;
    h &= 254;
    n2 = c * c * (c * c) * (x2 * G[h] + y2 * G[h | 1]);
  }
  if (y0 > x0) {
    const x1 = x0 + G2S;
    const y1 = y0 + G2N;
    const b = 0.5 - x1 * x1 - y1 * y1;
    if (b > 0) {
      h = Math.imul(seed ^ i ^ (j + PY), HASH_MUL);
      h ^= h >> 15;
      h &= 254;
      n1 = b * b * (b * b) * (x1 * G[h] + y1 * G[h | 1]);
    }
  } else {
    const x1 = x0 + G2N;
    const y1 = y0 + G2S;
    const b = 0.5 - x1 * x1 - y1 * y1;
    if (b > 0) {
      h = Math.imul(seed ^ (i + PX) ^ j, HASH_MUL);
      h ^= h >> 15;
      h &= 254;
      n1 = b * b * (b * b) * (x1 * G[h] + y1 * G[h | 1]);
    }
  }
  return (n0 + n1 + n2) * SCALE;
}

// The field at a position, in -1 .. 1: the octaves summed with the weights the package gives (the seed one higher each octave).
export function simplex_at(field, px, py) {
  let x = px * field.freq;
  let y = py * field.freq;
  const t = (x + y) * F2;
  x += t;
  y += t;
  let sum = 0;
  let amp = field.bound;
  let seed = field.seed;
  for (let o = 0; o < field.octaves; o++) {
    const v = single(seed++, x, y);
    if (field.ridged) sum += (Math.abs(v) * -2 + 1) * amp;
    else sum += v * amp;
    x *= field.lac;
    y *= field.lac;
    amp *= field.gain;
  }
  return sum;
}
