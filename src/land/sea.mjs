// A wide-water cell's ground (reference gen7/sea.mjs lines 1-53: isSeaCell, seaTerrain).
// A land place lays its coast from the shore's line, the one coast line, through the cells' own passes. A sea cell is laid from the same
// terrain, so the coast is the same tiles on both sides of a border: sand strip then meadow on the land side of the line, shallows along
// it. The one thing added is the deep sea: the shallows are SHORE_SHALLOW tiles wide along the line and the water beyond is deep. Deep is
// by distance from the line (a tile with no land within SHORE_SHALLOW tiles of it), not by the shore value's own number. No piece is drawn
// here. Pure: a function of the seed's realm and the cell.
//   land_sea_new()                  the record S, made once: the region's soft ground (made on its first need, once a region and seed)
//                                   and the cell's answer
//   land_is_sea_cell(C, S, X, Y)    1 when the cell is wide water (a map cell of water that is no ford) that no reach can name: a cell a
//                                   step can enter, with any partner (a ford, or a wade the Tuliko crosses), keeps its place; the sea
//                                   route changes the picture only, never where he can walk or what is there
//   land_sea_terrain(C, S, X, Y)    the cell's terrain with its one-tile apron (the shape a land cell has) into S: x0, y0, w, h, terrain
import { MW, MH, ATLAS } from './realm-k.mjs';
import { TV_DEEP, TV_WATER } from './terrain-k.mjs';
import { SHORE_SHALLOW, land_is_sea } from './shore.mjs';
import { land_wide_at } from './ctx-cells.mjs';
import { passable_in, soft_ground, edge_work_new, NC } from './edge.mjs';
import { land_cell } from './cell.mjs';
import { CELL_W, CELL_H } from './cell-k.mjs';

const R = SHORE_SHALLOW;
const AREA_W = CELL_W + 2 * R;     // the area the coast line is read over: the cell's area and R tiles round it
const AREA_H = CELL_H + 2 * R;
const REGIONS = ATLAS * ATLAS;

export function land_sea_new() {
  const S = {
    x0: 0, y0: 0, w: CELL_W, h: CELL_H, terrain: new Uint8Array(CELL_W * CELL_H), dry: new Uint8Array(AREA_W * AREA_H),
    given: new Uint8Array(CELL_W * CELL_H), work: edge_work_new(), seeds: new Float64Array(REGIONS).fill(NaN), wade: [], scree: [],
  };
  for (let s = 0; s < REGIONS; s++) {
    S.wade.push(new Uint8Array(NC));
    S.scree.push(new Uint8Array(2 * NC));
  }
  return S;
}

// The region's soft ground as the hold reads it (the reference makes it on the first call and keeps it on the region: G.soft = G.soft ||
// softGround(G, seed)): made once a seed, and handed to the region's record for the edge model.
function soft_of(C, S, s) {
  const G = C.W.regions[s];
  if (S.seeds[s] !== C.seed) {
    soft_ground(G, C.seed, G.biome, S.work, S.wade[s], S.scree[s]);
    S.seeds[s] = C.seed;
  }
  G.wade = S.wade[s];
  G.scree = S.scree[s];
  return G;
}

export function land_is_sea_cell(C, S, X, Y) {
  if (!land_wide_at(C, X, Y)) return 0;
  if (X < 0 || Y < 0 || X >= ATLAS * MW || Y >= ATLAS * MH) return 1;
  const s = Math.floor(Y / MH) * ATLAS + Math.floor(X / MW);
  const G = soft_of(C, S, s);
  return passable_in(G, (Y % MH) * MW + (X % MW), true) ? 0 : 1;
}

// Every tile a neighbouring land cell's window covers takes that land cell's own terrain value, exactly (land cells do not change), so a
// tile is the same value from both sides of a border.
function take_cell(C, S, X, Y) {
  const l = land_cell(C, X, Y);
  for (let y = 0; y < l.h; y++) {
    for (let x = 0; x < l.w; x++) {
      const sx = l.x0 + x - S.x0;
      const sy = l.y0 + y - S.y0;
      if (sx < 0 || sy < 0 || sx >= S.w || sy >= S.h) continue;
      S.terrain[sy * S.w + sx] = l.terrain[y * l.w + x];
      S.given[sy * S.w + sx] = 1;
    }
  }
}

function take_neighbours(C, S, X, Y) {
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      if ((di !== 0 || dj !== 0) && land_is_sea_cell(C, S, X + di, Y + dj) === 0) take_cell(C, S, X + di, Y + dj);
    }
  }
}

// Where the coast line says land (or a ford's shallows) over the area and R tiles round it: a function of the world tile alone, so both
// sides of every border see the same.
function dry_fill(C, S) {
  for (let y = 0; y < AREA_H; y++) {
    for (let x = 0; x < AREA_W; x++) S.dry[y * AREA_W + x] = land_is_sea(C, S.x0 - R + x, S.y0 - R + y) === 1 ? 0 : 1;
  }
}

function is_wet(S, x, y) {
  if (x < 0 || y < 0 || x >= S.w || y >= S.h) return true;
  const v = S.terrain[y * S.w + x];
  return v === TV_WATER || v === TV_DEEP;
}

// Land within R tiles keeps it shallow.
function shallow_by_coast(S, x, y) {
  for (let j = -R; j <= R; j++) {
    for (let i = -R; i <= R; i++) if (i * i + j * j <= R * R && S.dry[(y + R + j) * AREA_W + x + R + i] === 1) return true;
  }
  return false;
}

// And so does land beside it in the generator's own terrain (deep meets water only).
function shallow_by_land(S, x, y) {
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) if (!is_wet(S, x + i, y + j)) return true;
  }
  return false;
}

export function land_sea_terrain(C, S, X, Y) {
  const c = land_cell(C, X, Y);
  S.x0 = c.x0;
  S.y0 = c.y0;
  S.terrain.set(c.terrain);
  S.given.fill(0);
  dry_fill(C, S);
  take_neighbours(C, S, X, Y);
  for (let y = 0; y < S.h; y++) {
    for (let x = 0; x < S.w; x++) {
      if (S.given[y * S.w + x] === 1 || S.terrain[y * S.w + x] !== TV_WATER) continue;
      if (!shallow_by_coast(S, x, y) && !shallow_by_land(S, x, y)) S.terrain[y * S.w + x] = TV_DEEP;
    }
  }
}
