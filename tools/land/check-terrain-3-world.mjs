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
export function check_tiles(E, ref, seed, cells) {
  const pick = sampler(seed * 13 + 5);
  const T = ref.place.worldTiles(seed);
  const G = ref.place.worldGround(seed);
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
      const [X, Y] = cells[Math.min(cells.length - 1, Math.floor((i - BEYOND) / per_cell))];
      gx = X * CW + pick(CW);
      gy = Y * CH + pick(CH);
    }
    const t0 = performance.now();
    const got = [land_world_t(E.C, gx, gy), land_world_g(E.C, gx, gy)];
    E.ms.world += performance.now() - t0;
    if (got[0] !== T(gx, gy)) return fail(`worldTiles at ${gx},${gy}: reference ${T(gx, gy)}, port ${got[0]}`, i);
    if (got[1] !== G(gx, gy)) return fail(`worldGround at ${gx},${gy}: reference ${G(gx, gy)}, port ${got[1]}`, i);
  }
  return null;
}

function slots_diff(E, want) {
  const L = E.land;
  for (let s = 0; s < want.length; s++) {
    const w = want[s];
    const got = [L.sax[s], L.say[s], L.sbiome[s], L.sx0[s], L.sy0[s], L.sx1[s], L.sy1[s]];
    const exp = [w.ax, w.ay, E.words.indexOf(w.biome), w.x0, w.y0, w.x1, w.y1];
    for (let k = 0; k < got.length; k++) if (got[k] !== exp[k]) return fail(`slot ${s} field ${k}: reference ${exp[k]}, port ${got[k]}`, s);
  }
  return null;
}

function ways_diff(a, b, where) {
  if (a.n !== b.length) return fail(`${where}: reference ${b.length} ways up, port ${a.n}`, -1);
  for (let k = 0; k < a.n; k++) {
    if (a.x[k] !== b[k].x || a.y[k] !== b[k].y || a.w[k] !== b[k].w || a.h[k] !== b[k].h) return fail(`${where}: way up ${k}`, k);
  }
  return null;
}

// null, or the first difference of the land record of the seed (E.land holds the port's record, made by land_of_new).
export function check_land(E, ref, seed) {
  const L = E.land;
  land_of(E.C, L);
  const want = ref.place.landOf(seed);
  const d = slots_diff(E, want.slots);
  if (d) return d;
  if (L.w !== want.W || L.h !== want.H || L.nslots !== want.slots.length) return fail('land size', -1);
  const pick = sampler(seed * 29 + 11);
  for (let i = 0; i < BIOME_TILES; i++) {
    const gx = pick(WTW + 100) - 50;
    const gy = pick(WTH + 100) - 50;
    const w = want.biome(gx, gy);
    if (L.biome(L.rec, gx, gy) !== E.words.indexOf(w)) return fail(`biome at ${gx},${gy}: reference ${w}`, i);
  }
  const out = ways_new();
  for (let i = 0; i < NEAR_TILES; i++) {
    const gx = pick(WTW);
    const gy = pick(WTH);
    L.ways(L.rec, gx, gy, out);
    const e = ways_diff(out, want.wayupsNear(gx, gy), `ways near ${gx},${gy}`);
    if (e) return e;
  }
  land_near_all(L);
  return ways_diff(L.all, want.wayups, 'all ways up');
}
