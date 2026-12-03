// The ways in of a cell (reference gen7/hold.mjs:267-286 openingsOf and :355-366 shutSide): the runs along each side where the tile and the
// one across the border both walk, minus the sides the world calls shut. Terrain only (no prop is read), so a place's structure pass can
// use it before any prop exists.
//   land_openings_new()               the record O, made once: the runs of the last answer, and the soft ground of each region of the
//                                     realm (the edge model needs it to tell a shut side from a wade), made when a seed first asks
//   land_openings(C, O, X, Y, area)   the ways in of the cell (X, Y) of the seed the context C holds, into O; answers their count.
//                                     area { x0, y0, w, h, terrain, lip, rec } is the cell's tiles (a land cell's record has the first
//                                     four and terrain); lip(rec, x, y) says whether a world tile is a cliff's lip
// O, key by key: n; side (SIDE_UP, SIDE_DOWN, SIDE_LEFT or SIDE_RIGHT: the code of edge.mjs), from, to (the run's first and last tile
// along the side, 1 .. 24 or 1 .. 28), at (the tile row or column the run lies on); all Int32Array(OPEN_CAP), in the reference's order:
// north, south, west, east, each side's runs from the first tile on.
import { CW, CH } from './levels-k.mjs';
import { MW, MH, ATLAS } from './realm-k.mjs';
import { L_WATER } from './realm-level-k.mjs';
import { TV_THICKET, TV_CLIFF, TV_SAND, TV_PATH, TV_GRASS, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE, TV_SCRUB, TV_FORD, TV_BRIDGE, TV_COUNT }
  from './terrain-k.mjs';
import { SIDE_UP, SIDE_RIGHT, SIDE_DOWN, SIDE_LEFT, SIDE_DX, SIDE_DY, SK_WATER, NC, soft_ground, side_kind, step_cell, edge_work_new }
  from './edge.mjs';

const OPEN_CAP = 48;
const REGIONS = ATLAS * ATLAS;

// The ground a step may stand on in a cell's own tiles (a cliff walks too unless it is a lip, in `walk` below).
const WALKS = new Uint8Array(TV_COUNT);
for (const t of [TV_SAND, TV_PATH, TV_GRASS, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE, TV_SCRUB, TV_FORD, TV_BRIDGE]) WALKS[t] = 1;

// The sides in the order the reference walks them: north, south, west, east.
const ORDER = Int8Array.of(SIDE_UP, SIDE_DOWN, SIDE_LEFT, SIDE_RIGHT);

// By side (SIDE_UP, SIDE_RIGHT, SIDE_DOWN, SIDE_LEFT): the row or column of the cell's own tiles a run lies on, the one across the border,
// and the run's length.
const AT_TILE = Int8Array.of(1, CW, CH, 1);
const ACROSS_TILE = Int8Array.of(0, CW + 1, CH + 1, 0);
const RUN_LEN = Int8Array.of(CW, CH, CW, CH);

function inside(x, y, w, h) {
  return x >= 0 && y >= 0 && x < w && y < h;
}

export function land_openings_new() {
  const O = {
    n: 0, side: new Int32Array(OPEN_CAP), from: new Int32Array(OPEN_CAP), to: new Int32Array(OPEN_CAP), at: new Int32Array(OPEN_CAP),
    soft_seed: new Float64Array(REGIONS).fill(NaN), work: edge_work_new(), wade: [], scree: [],
  };
  for (let s = 0; s < REGIONS; s++) {
    O.wade.push(new Uint8Array(NC));
    O.scree.push(new Uint8Array(2 * NC));
  }
  return O;
}

// The tile (lx, ly) of the area, thicket beyond it.
function tile_at(area, lx, ly) {
  return lx < 0 || ly < 0 || lx >= area.w || ly >= area.h ? TV_THICKET : area.terrain[ly * area.w + lx];
}

function walks(area, lx, ly) {
  const t = tile_at(area, lx, ly);
  return WALKS[t] === 1 || (t === TV_CLIFF && !area.lip(area.rec, area.x0 + lx, area.y0 + ly));
}

// Does the tile k along the side walk, and the tile across the border from it?
function walks_across(area, side, k) {
  const at = AT_TILE[side];
  const across = ACROSS_TILE[side];
  return SIDE_DX[side] !== 0 ? walks(area, at, k) && walks(area, across, k) : walks(area, k, at) && walks(area, k, across);
}

function open_add(O, side, from, to) {
  const i = O.n++;
  O.side[i] = side;
  O.from[i] = from;
  O.to[i] = to;
  O.at[i] = AT_TILE[side];
}

// The runs of one side of at least two tiles.
function side_runs(O, area, side) {
  const n = RUN_LEN[side];
  let from = -1;
  for (let k = 1; k <= n + 1; k++) {
    const ok = k <= n && walks_across(area, side, k);
    if (ok && from < 0) from = k;
    if (!ok && from >= 0) {
      if (k - from >= 2) open_add(O, side, from, k - 1);
      from = -1;
    }
  }
}

// The soft ground of the region s of the seed (the reference makes it on the first call and keeps it on the region), handed to the
// region's record for the edge model.
function soft_of(C, O, s) {
  const G = C.W.regions[s];
  if (O.soft_seed[s] !== C.seed) {
    soft_ground(G, C.seed, G.biome, O.work, O.wade[s], O.scree[s]);
    O.soft_seed[s] = C.seed;
  }
  G.wade = O.wade[s];
  G.scree = O.scree[s];
  return G;
}

// Is this side of the cell shut by the world's own edge kind (water that is not the cell's own, the map's end)? A side on the region's
// border is the realm's: the terrain decides there. A cliff side is not shut whole: its ways in are the runs where the tiles walk.
function shut_side(C, O, X, Y, side) {
  if (!inside(X + SIDE_DX[side], Y + SIDE_DY[side], MW * ATLAS, MH * ATLAS)) return true;
  const c = (Y % MH) * MW + (X % MW);
  if (step_cell(c, side) < 0) return false;
  const G = soft_of(C, O, Math.floor(Y / MH) * ATLAS + Math.floor(X / MW));
  return side_kind(G, c, side) === SK_WATER && G.land[c] !== L_WATER;
}

// Keeps the runs of the sides that are not shut, in order (the reference answers the list as it is when it is empty).
function drop_shut(C, O, X, Y) {
  let m = 0;
  for (let i = 0; i < O.n; i++) {
    if (shut_side(C, O, X, Y, O.side[i])) continue;
    O.side[m] = O.side[i];
    O.from[m] = O.from[i];
    O.to[m] = O.to[i];
    O.at[m] = O.at[i];
    m++;
  }
  O.n = m;
}

export function land_openings(C, O, X, Y, area) {
  O.n = 0;
  for (let s = 0; s < ORDER.length; s++) side_runs(O, area, ORDER[s]);
  if (O.n > 0) drop_shut(C, O, X, Y);
  return O.n;
}
