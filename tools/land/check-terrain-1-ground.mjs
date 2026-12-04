// The terrain checker's ground and shore parts (rewrite-land-terrain-1): recipeAt, shoreValue and sandWidth of the reference beside
// land_recipe_at, land_shore_value and land_sand_width on
// 50,000 seeded tiles a seed. Half of the tiles lie near a slot's edge (the recipe's blends), a quarter near the realm's border (the
// coast), a quarter beside wide water (the shores).
import { ATLAS, MW, MH, NR, RW } from '../../src/land/realm-k.mjs';
import { CW, CH, WTW, WTH } from '../../src/land/levels-k.mjs';
import { land_recipe_at, GROUND_KEYS } from '../../src/land/ground.mjs';
import { land_shore_value, land_sand_width, SHORE_NONE, SHORE_DEEP } from '../../src/land/shore.mjs';
import { sampler, fail } from './check-terrain-1-util.mjs';

const TILES = 50000;
const KEYS = ['rockAdd', 'scrubAt', 'scrubNoise', 'thicketAt', 'waterAt', 'litterAt', 'shore', 'chan', 'mask', 'dry', 'turf'];
const SLOT_W = MW * CW;
const SLOT_H = MH * CH;

// The i-th sample tile: by i mod 4, near a slot edge (two in four), near the border, or beside wide water.
function sample_tile(ref_ctx, pick, i) {
  const kind = i % 4;
  if (kind < 2) {
    const gx = Math.max(0, Math.min(WTW - 1, pick(ATLAS + 1) * SLOT_W + pick(15) - 7));
    const gy = Math.max(0, Math.min(WTH - 1, pick(ATLAS + 1) * SLOT_H + pick(15) - 7));
    return kind === 0 ? [gx, pick(WTH)] : [pick(WTW), gy];
  }
  if (kind === 2) {
    const along = pick(2) ? [pick(WTW), pick(40)] : [pick(40), pick(WTH)];
    return pick(2) ? along : [WTW - 1 - along[0], WTH - 1 - along[1]];
  }
  let cell = pick(NR);
  for (let tries = 0; tries < 200 && !ref_ctx.nearC[cell]; tries++) cell = pick(NR);
  return [(cell % RW) * CW + pick(CW), ((cell / RW) | 0) * CH + pick(CH)];
}

function check_recipe(ref, ref_ctx, ctx, gx, gy, out) {
  const slotAt = (column, row) => ref_ctx.re.slotBiome[Math.max(0, Math.min(ATLAS - 1, row)) * ATLAS + Math.max(0, Math.min(ATLAS - 1,
    column))];
  const want = ref.ground.recipeAt(slotAt, ATLAS, SLOT_W, SLOT_H, gx, gy);
  land_recipe_at(ctx.W.realm.slot_biome, ATLAS, SLOT_W, SLOT_H, gx, gy, out);
  for (let k = 0; k < GROUND_KEYS; k++) if (!Object.is(want[KEYS[k]], out[k])) return fail('recipeAt.' + KEYS[k], gx * WTH + gy);
  return null;
}

function check_shore(ref, ref_ctx, ctx, gx, gy, out) {
  const want = ref.shore.shoreValue(ref_ctx.seed, ref_ctx.shoreCells, gx, gy);
  const code = land_shore_value(ctx, gx, gy, out);
  const ok = want === null ? code === SHORE_NONE : want === Infinity ? code === SHORE_DEEP && out[0] === Infinity : code !== SHORE_NONE
    && code !== SHORE_DEEP && Object.is(want, out[0]);
  if (!ok) return fail('shoreValue', gx * WTH + gy);
  return ref.shore.sandWidth(ref_ctx.seed, gx, gy) === land_sand_width(ctx, gx, gy) ? null : fail('sandWidth', gx * WTH + gy);
}

export function check_ground(ref, ref_ctx, ctx, seed) {
  if (ctx.W.realm.slot_biome.length !== ATLAS * ATLAS) return fail('slot_biome');
  const pick = sampler(seed * 31 + 9);
  const out = new Float64Array(GROUND_KEYS);
  const so = new Float64Array(1);
  for (let i = 0; i < TILES; i++) {
    const [gx, gy] = sample_tile(ref_ctx, pick, i);
    const difference = check_recipe(ref, ref_ctx, ctx, gx, gy, out) || check_shore(ref, ref_ctx, ctx, gx, gy, so);
    if (difference) return difference;
  }
  return null;
}
