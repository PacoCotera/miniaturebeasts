// The coast's pull on q (gen7/levels.mjs:93-108): the raised land fades out over the last RIM tiles to the border line. The ramp's
// distance wanders along the coast by up to RIM_WOBBLE tiles
// (a hash knot every RIM_KNOT tiles, per side, an integer smoothstep between), so no contour runs parallel to the shore. All whole
// numbers (Q8 tiles, Q16 of q).
import { num_div, num_shr } from './num.mjs';
import { noise_hash2 } from './noise-q.mjs';
import { RIM, RIM_WOBBLE, RIM_KNOT, RAMP, RAISE_OFF } from './levels-k.mjs';
import { land_coast_side } from './levels-coast.mjs';

const KNOTS = 2049;
const SMOOTH_ONE = 65536;
const SMOOTH_SUM = 196608;

// A knot of the wobble: -1024 .. 1024.
function knot_of(j, side, seed) {
  return (noise_hash2(j, side, seed) % KNOTS) - 1024;
}

// The wobble of the ramp along a side at the position s, in Q8 tiles, -RIM_WOBBLE .. RIM_WOBBLE.
export function land_rim_wobble_q8(seed, side, s) {
  const i = Math.floor(s / RIM_KNOT);
  const f = num_div((s - i * RIM_KNOT) * SMOOTH_ONE, RIM_KNOT);
  const sm = num_shr(f * f * (SMOOTH_SUM - 2 * f), 32);
  return num_shr((knot_of(i, side, seed) * (SMOOTH_ONE - sm) + knot_of(i + 1, side, seed) * sm) * RIM_WOBBLE * 256, 26);
}

const SIDE = new Int32Array(2);

// The pull of the coast on the tile (gx, gy), Q16 of q, 0 or negative; rim_seed is the realm's sub-seed 'rim-wobble'.
export function land_coast_q16(rim_seed, gx, gy) {
  const m = land_coast_side(gx, gy, SIDE);
  if (m >= RIM + RIM_WOBBLE) return 0;
  const side = SIDE[1];
  const w = land_rim_wobble_q8(rim_seed, side, side < 2 ? gy : gx);
  const d = m * 256 + w;
  if (d >= RIM * 256) return 0;
  return -num_div((RIM * 256 - Math.max(d, RAISE_OFF * 256)) * RAMP, (RIM - RAISE_OFF) * 256);
}
