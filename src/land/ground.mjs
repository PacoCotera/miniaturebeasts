// The biome ground (reference gen7/ground.mjs): one recipe per biome for the low ground of a place, blended across the borders between
// biomes. Pure: numbers and functions of a world tile.
// A recipe is GROUND_KEYS numbers: the reference's keys in its order (rockAdd, scrubAt, scrubNoise, thicketAt, waterAt, litterAt, shore,
// chan, mask, dry, turf), read here by the GR_* index.
// The table is by biome code (biome.mjs); the words are in the reference only.
//   land_recipe_at(slots, n, SW, SH, gx, gy, out) the recipe at a world tile into out (Float64Array of GROUND_KEYS). slots is the realm's
//   slot biome codes (Int8Array n * n, as realm.slot_biome);
//   the slots are SW x SH tiles. A tile within BLEND tiles of a slot edge takes the weighted mean of the recipes of the slots on that side
//   (weight 1/2 on the edge itself, falling to 0 at BLEND tiles),
//   so a biome thins into the next over a few tiles and never changes on a cell edge.
import { clamp } from './realm-k.mjs';

export const SAND_AT = 0.62;
export const BLEND = 6;
export const GROUND_KEYS = 11;
export const GR_ROCK_ADD = 0;
export const GR_SCRUB_AT = 1;
export const GR_SCRUB_NOISE = 2;
export const GR_THICKET_AT = 3;
export const GR_WATER_AT = 4;
export const GR_LITTER_AT = 5;
export const GR_SHORE = 6;
export const GR_CHAN = 7;
export const GR_MASK = 8;
export const GR_DRY = 9;
export const GR_TURF = 10;

// by biome code: mixed, woods, fells, marsh, downs, thickets, tallwood, tarns, meres
export const GROUND = new Float64Array([
  -0.05, 0.68, 0.15, 0.8, 0.7, 0.75, 0, 0, 0, 0, 0,
  -0.05, 0.68, 0.15, 0.8, 0.7, 0.25, 0, 0, 0, 0, 0,
  0.22, 0.68, 0.3, 0.86, 0.7, 0.75, 0, 0, 0, 0, 0,
  -0.05, 0.68, 0.3, 0.86, 0.75, 0.75, 0, 0.27, -0.3, 0, 0,
  -0.05, 0.2, 0.32, 0.86, 0.7, 0.75, 0, 0, 0, 0, 0.95,
  0.25, 0.3, 0.3, 0.66, 0.7, 0.75, 0, 0, 0, 0.95, 0,
  -0.05, 0.6, 0.15, 0.73, 0.7, -0.7, 0, 0, 0, 0, 0,
  -0.05, 0.68, 0.3, 0.86, 0.7, 0.75, 3, 0, 0, 0, 0,
  -0.05, 0.68, 0.3, 0.86, 0.7, 0.75, 3, 0, 0, 0, 0,
]);

const WS = new Float64Array(4);   // the weights of the four sides: left, right, up, down
const WX = new Float64Array(3);
const WY = new Float64Array(3);

// The weights of the two sides of an axis: f the tile's place in its slot, len the slot's length, s the slot's place in the atlas.
function side_weights(f, len, s, n, o) {
  WS[o] = s > 0 ? clamp(0.5 - (f + 0.5) / (2 * BLEND), 0, 0.5) : 0;
  WS[o + 1] = s < n - 1 ? clamp(0.5 - (len - f - 0.5) / (2 * BLEND), 0, 0.5) : 0;
}

function copy_row(code, out) {
  for (let k = 0; k < GROUND_KEYS; k++) out[k] = GROUND[code * GROUND_KEYS + k];
}

export function land_recipe_at(slots, n, SW, SH, gx, gy, out) {
  const cx = clamp(gx, 0, n * SW - 1);
  const cy = clamp(gy, 0, n * SH - 1);
  const sx = (cx / SW) | 0;
  const sy = (cy / SH) | 0;
  side_weights(cx - sx * SW, SW, sx, n, 0);
  side_weights(cy - sy * SH, SH, sy, n, 2);
  if (!WS[0] && !WS[1] && !WS[2] && !WS[3]) {
    copy_row(slots[sy * n + sx], out);
    return;
  }
  WX[0] = WS[0];
  WX[1] = 1 - WS[0] - WS[1];
  WX[2] = WS[1];
  WY[0] = WS[2];
  WY[1] = 1 - WS[2] - WS[3];
  WY[2] = WS[3];
  out.fill(0);
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 3; i++) {
      const w = WX[i] * WY[j];
      if (!w) continue;
      const row = slots[(sy + j - 1) * n + sx + i - 1] * GROUND_KEYS;
      for (let k = 0; k < GROUND_KEYS; k++) out[k] += w * GROUND[row + k];
    }
  }
}
