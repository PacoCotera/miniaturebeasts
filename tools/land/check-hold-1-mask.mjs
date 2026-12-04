// The mask part of the hold-1 checker (rewrite-land-hold-1-3): the land record's mask reader (land_mask, set by land_of_new) against the
// reference's maskFn(seed), 50,000 seeded world tiles, as the decor asks it: any tile of the
// world. The tiles are asked cell by cell (sorted
// by their cell), so a plan is made once for all the tiles of its cell, not once a tile.
import { fail, sampler } from './check-terrain-1-util.mjs';
import { CW, CH } from '../../src/land/levels-k.mjs';

const TILES = 50000;

export function check_mask(env, ref, seed) {
  const mask_fn = ref.places.maskFn(seed);
  const pick = sampler(seed * 31 + 5);
  const tiles = [];
  for (let i = 0; i < TILES; i++) tiles.push([pick(env.L.w), pick(env.L.h)]);
  const cell = ([x, y]) => Math.floor(y / CH) * 100000 + Math.floor(x / CW);
  tiles.sort((left, right) => cell(left) - cell(right));
  for (const [gx, gy] of tiles) {
    const got = env.L.mask(env.L.rec, gx, gy);
    if (got !== mask_fn(gx, gy)) return fail(`mask at ${gx},${gy}: reference ${mask_fn(gx, gy)}, port ${got}`, gx);
  }
  env.notes.push(`mask: seed ${seed} ${TILES} tiles`);
  return null;
}
