// The world part of the terrain-3 checker (rewrite-land-terrain-3-3): the readers of any world tile and the land record of src/land/
// world-read*.mjs against the reference's worldTiles, worldGround and landOf.
//   check_tiles   worldTiles and worldGround on TILES seeded tiles: most inside the cells the checker picked (a cell is a window, and a
//                 window costs a second in the reference), the rest in a ring of tiles beyond the world, where the answer is thicket
//   check_land    the land record: its biome by tile (as a number in the rules' list), its 25 slots, its ways up near 20,000 tiles of the
//                 world and the list of all its ways up
import { WTW, WTH, CW, CH } from '../../src/land/levels-k.mjs';
import { land_world_t, land_world_g, land_of } from '../../src/land/world-read.mjs';
import { land_near_all } from '../../src/land/world-read-near.mjs';
import { ways_new } from '../../src/land/decor.mjs';
import { fail, sampler } from './check-terrain-1-util.mjs';

const TILES = 50000;
const BEYOND = 5000;        // of them beyond the world
const RING = 40;            // how far beyond the world's edge
const NEAR_TILES = 20000;
const BIOME_TILES = 3000;

// null, or the first difference of worldTiles and worldGround on TILES tiles of the seed.
export function check_tiles(env, ref, seed, cells) {
  const pick = sampler(seed * 13 + 5);
  const tiles = ref.place.worldTiles(seed);
  const ground = ref.place.worldGround(seed);
  const per_cell = Math.ceil((TILES - BEYOND) / cells.length);
  for (let i = 0; i < TILES; i++) {
    let gx;
    let gy;
    if (i < BEYOND) {
      gx = pick(WTW + 2 * RING) - RING;
      gy = pick(WTH + 2 * RING) - RING;
      if (gx >= 0 && gx < WTW && gy >= 0 && gy < WTH) gx = -1 - pick(RING);
    } else {
      // a cell at a time: the port's cache holds one window of a few cells, and each miss makes a window
      const [slot_x, slot_y] = cells[Math.min(cells.length - 1, Math.floor((i - BEYOND) / per_cell))];
      gx = slot_x * CW + pick(CW);
      gy = slot_y * CH + pick(CH);
    }
    const t0 = performance.now();
    const got = [land_world_t(env.C, gx, gy), land_world_g(env.C, gx, gy)];
    env.ms.world += performance.now() - t0;
    if (got[0] !== tiles(gx, gy)) return fail(`worldTiles at ${gx},${gy}: reference ${tiles(gx, gy)}, port ${got[0]}`, i);
    if (got[1] !== ground(gx, gy)) return fail(`worldGround at ${gx},${gy}: reference ${ground(gx, gy)}, port ${got[1]}`, i);
  }
  return null;
}

function slots_diff(env, want) {
  const land = env.land;
  for (let slot = 0; slot < want.length; slot++) {
    const want_slot = want[slot];
    const got = [land.sax[slot], land.say[slot], land.sbiome[slot], land.sx0[slot], land.sy0[slot], land.sx1[slot], land.sy1[slot]];
    const exp = [want_slot.ax, want_slot.ay, env.words.indexOf(want_slot.biome), want_slot.x0, want_slot.y0, want_slot.x1, want_slot.y1];
    for (let k = 0; k < got.length; k++) if (got[k] !== exp[k]) return fail(`slot ${slot} field ${k}: reference ${exp[k]}, port ${got[k]}`,
      slot);
  }
  return null;
}

function ways_diff(want, got, where) {
  if (want.n !== got.length) return fail(`${where}: reference ${got.length} ways up, port ${want.n}`, -1);
  for (let k = 0; k < want.n; k++) {
    if (want.x[k] !== got[k].x || want.y[k] !== got[k].y || want.w[k] !== got[k].w
      || want.h[k] !== got[k].h) return fail(`${where}: way up ${k}`, k);
  }
  return null;
}

// null, or the first difference of the land record of the seed (E.land holds the port's record, made by land_of_new).
export function check_land(env, ref, seed) {
  const land = env.land;
  land_of(env.C, land);
  const want = ref.place.landOf(seed);
  const difference = slots_diff(env, want.slots);
  if (difference) return difference;
  if (land.w !== want.W || land.h !== want.H || land.nslots !== want.slots.length) return fail('land size', -1);
  const pick = sampler(seed * 29 + 11);
  for (let i = 0; i < BIOME_TILES; i++) {
    const gx = pick(WTW + 100) - 50;
    const gy = pick(WTH + 100) - 50;
    const want_biome = want.biome(gx, gy);
    if (land.biome(land.rec, gx, gy) !== env.words.indexOf(want_biome)) return fail(`biome at ${gx},${gy}: reference ${want_biome}`, i);
  }
  const out = ways_new();
  for (let i = 0; i < NEAR_TILES; i++) {
    const gx = pick(WTW);
    const gy = pick(WTH);
    land.ways(land.rec, gx, gy, out);
    const ways_difference = ways_diff(out, want.wayupsNear(gx, gy), `ways near ${gx},${gy}`);
    if (ways_difference) return ways_difference;
  }
  land_near_all(land);
  return ways_diff(land.all, want.wayups, 'all ways up');
}
