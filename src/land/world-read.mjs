// The readers of any world tile (reference gen7/place.mjs lines 1146-1180: worldTiles, worldGround, worldReader, landOf, biomeAtTile): the
// terrain and the ground of a tile of the world through the cells' own passes, and the land record of a seed that the decor reads.
// land_world_t(C, gx, gy)     the terrain of the world tile (gx, gy); beyond the world it is thicket
// land_world_top(C, gx, gy)   the ground on top of a raised tile (0 = grass); 0 beyond the world
// land_world_g(C, gx, gy)     the ground of the tile: the top of a raised tile (grass where it holds none), else its terrain
// The reference's readers keep a cache of 400 cells and the last cell read; here the cells' own cache (cell.mjs) is the one cache.
//
// The land record L of a seed (decor.mjs: the five readers, each a named function of one record, L.rec, which is L itself):
//   land_of_new(words)   makes the record once; `words` are the rules' biome words, in the order of the rules' biome list
//   land_of(C, L)        fills it for the seed the context C holds (the reference's landOf(seed)); the context's cells are the world
//   L.t(L.rec, x, y), L.g(L.rec, x, y)   land_world_t and land_world_g of the context
//   L.biome(L.rec, x, y)     the number of the slot's biome in the rules' biome list, -1 for a biome the rules do not list
//   L.mask(L.rec, x, y)      the places' rings: the slot of rewrite-land-hold-1, which makes `maskFn` of gen7/places.mjs; until it lands
//                            the reader is land_mask_open, which answers 0 (free) everywhere
//   L.ways(L.rec, x, y, out)   the ways up that can reach the tile, into out { n, x, y, w, h } (world-read-near.mjs)
//   L.w, L.h (the world's tiles), L.nslots and the atlas slots by number: L.sax, L.say (the slot's place), L.sbiome (its biome's number),
//   L.sx0, L.sy0, L.sx1, L.sy1 (its tiles, inclusive)
import { CW, CH, WTW, WTH } from './levels-k.mjs';
import { RW, RH, MW, MH, ATLAS, SLOT_COUNT, clamp } from './realm-k.mjs';
import { BIOME_WORDS, BIOME_COUNT } from './biome.mjs';
import { TV_CLIFF, TV_GRASS, TV_THICKET } from './terrain-k.mjs';
import { land_cell } from './cell.mjs';
import { CELL_W } from './cell-k.mjs';
import { land_near_new, land_near_make, land_near_ways } from './world-read-near.mjs';

function in_world(gx, gy) {
  return gx >= 0 && gy >= 0 && gx < WTW && gy < WTH;
}

// The index in the cell's apron of the world tile (gx, gy) of the cell (X, Y).
function apron_index(gx, gy, X, Y) {
  return (gy - Y * CH + 1) * CELL_W + gx - X * CW + 1;
}

export function land_world_t(C, gx, gy) {
  if (!in_world(gx, gy)) return TV_THICKET;
  const X = (gx / CW) | 0;
  const Y = (gy / CH) | 0;
  return land_cell(C, X, Y).terrain[apron_index(gx, gy, X, Y)];
}

export function land_world_top(C, gx, gy) {
  if (!in_world(gx, gy)) return 0;
  const X = (gx / CW) | 0;
  const Y = (gy / CH) | 0;
  return land_cell(C, X, Y).top[apron_index(gx, gy, X, Y)];
}

export function land_world_g(C, gx, gy) {
  const v = land_world_t(C, gx, gy);
  return v === TV_CLIFF ? land_world_top(C, gx, gy) || TV_GRASS : v;
}

// The slot of the realm's atlas that holds the tile, by its cell (the cell clamped to the realm).
function slot_of_tile(gx, gy) {
  const cy = clamp((gy / CH) | 0, 0, RH - 1);
  const cx = clamp((gx / CW) | 0, 0, RW - 1);
  return ((cy / MH) | 0) * ATLAS + ((cx / MW) | 0);
}

function of_t(L, gx, gy) {
  return land_world_t(L.C, gx, gy);
}

function of_g(L, gx, gy) {
  return land_world_g(L.C, gx, gy);
}

function of_biome(L, gx, gy) {
  return L.bmap[L.C.W.realm.slot_biome[slot_of_tile(gx, gy)]];
}

// The mask's slot until the places' plan lands: nothing is ringed.
export function land_mask_open() {
  return 0;
}

export function land_of_new(words) {
  const L = {
    C: null, rec: null, w: WTW, h: WTH, nslots: SLOT_COUNT, bmap: new Int8Array(BIOME_COUNT),
    sax: new Int32Array(SLOT_COUNT), say: new Int32Array(SLOT_COUNT), sbiome: new Int32Array(SLOT_COUNT),
    sx0: new Int32Array(SLOT_COUNT), sy0: new Int32Array(SLOT_COUNT), sx1: new Int32Array(SLOT_COUNT), sy1: new Int32Array(SLOT_COUNT),
    t: of_t, g: of_g, biome: of_biome, mask: land_mask_open, ways: land_near_ways,
  };
  L.rec = L;
  for (let b = 0; b < BIOME_COUNT; b++) L.bmap[b] = words.indexOf(BIOME_WORDS[b]);
  land_near_new(L);
  return L;
}

// The atlas slots of the seed: the place of each, its biome's number, and its tiles.
function slots_fill(C, L) {
  for (let s = 0; s < SLOT_COUNT; s++) {
    const ax = s % ATLAS;
    const ay = (s / ATLAS) | 0;
    L.sax[s] = ax;
    L.say[s] = ay;
    L.sbiome[s] = L.bmap[C.W.realm.slot_biome[s]];
    L.sx0[s] = ax * MW * CW;
    L.sy0[s] = ay * MH * CH;
    L.sx1[s] = (ax + 1) * MW * CW - 1;
    L.sy1[s] = (ay + 1) * MH * CH - 1;
  }
}

export function land_of(C, L) {
  L.C = C;
  slots_fill(C, L);
  land_near_make(L);
}
