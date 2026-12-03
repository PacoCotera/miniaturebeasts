// What a plan reads of its cell and lays down first (reference gen7/places.mjs:35-49 frameFlags and build lines 70-100): the cell's own
// terrain copied (a land cell's record is valid only until the next land_cell), the classes of its tiles (the decor's flags, from the
// cell's own terrain and the raised land it carries beyond its apron, so a plan reads no neighbour cell), the ground a step may stand on,
// the levels, and the steps each tile may take.
//   land_frame(C, W, c)       copies the land cell c into the work W and makes W.flags: bit 1 solid (water, thicket, cliff ring, face or
//                             flank), 2 trail, 4 lip, a byte a tile of the frame
//   land_frame_lip(W, x, y)   whether a tile of the frame (the frame's own x, y) is a cliff's lip
//   frame_tables(P, W)        the plan's grass, top_grass, cliff and solid, and W's walk, lvl and way tables
//   step_bits(W)              W.sb: bit d of a tile for the step (STEP4_DX[d], STEP4_DY[d]) a walker may take
import { TV_WATER, TV_DEEP, TV_THICKET, TV_PATH, TV_CLIFF, TV_GRASS, TV_LITTER, TV_DRY, TV_TURF } from './terrain-k.mjs';
import { PART, part_at } from './relief.mjs';
import { PW, PH, PN, WALK_TERRAIN, STEP4_DX, STEP4_DY } from './plan-k.mjs';

// The cell's tiles and ways copied into W, the ways up and the falls in the frame's own tiles.
function copy_cell(W, c) {
  W.x0 = c.x0;
  W.y0 = c.y0;
  W.terrain.set(c.terrain);
  W.top.set(c.top);
  W.raised.set(c.land.raised);
  W.A.wus = [];
  for (let i = 0; i < c.wayups.n; i++) {
    W.A.wus.push({ x: c.wayups.x[i] - c.x0, y: c.wayups.y[i] - c.y0, w: c.wayups.w[i], h: c.wayups.h[i] });
  }
  W.fl.n = c.falls.n;
  for (let i = 0; i < c.falls.n; i++) {
    W.fl.x[i] = c.falls.x[i] - c.x0;
    W.fl.y[i] = c.falls.y[i] - c.y0;
  }
}

function flags_of(t, p) {
  const lip = p === PART.RING || p === PART.FACE;
  const solid = t === TV_WATER || t === TV_DEEP || t === TV_THICKET || lip || p === PART.FLANK;
  return (solid ? 1 : 0) | (t === TV_PATH ? 2 : 0) | (lip ? 4 : 0);
}

export function land_frame(C, W, c) {
  copy_cell(W, c);
  const A = W.A;
  A.w = PW;
  A.h = PH;
  A.L.raised = W.raised;
  A.faceRows = C.rule.faceRows;
  A.cache.fill(-1);
  for (let y = 0; y < PH; y++) {
    for (let x = 0; x < PW; x++) W.flags[y * PW + x] = flags_of(W.terrain[y * PW + x], part_at(A, x, y));
  }
}

export function land_frame_lip(W, x, y) {
  return (W.flags[y * PW + x] & 4) !== 0;
}

function is_grass(t) {
  return t === TV_GRASS || t === TV_LITTER || t === TV_DRY || t === TV_TURF;
}

// The way up's tiles of row y (the top row of each): the cells a step may change level on. A tile out of the frame stands for the tile its
// index names, as the reference's set of indexes does.
function way_marks(W) {
  W.way.fill(0);
  for (const a of W.A.wus) {
    for (let i = 0; i < a.w; i++) {
      const k = a.y * PW + a.x + i;
      if (k >= 0 && k < PN) W.way[k] = 1;
    }
  }
}

// A raised tile whose top is grass is grass too, for the heart's site and its patch (a raised top is the same ground, higher).
function top_grass_of(t, top) {
  return t === TV_CLIFF && (top === 0 || is_grass(top)) ? 1 : 0;
}

export function frame_tables(P, W) {
  for (let i = 0; i < PN; i++) {
    const t = W.terrain[i];
    P.grass[i] = is_grass(t) ? 1 : 0;
    P.top_grass[i] = top_grass_of(t, W.top[i]);
    P.cliff[i] = t === TV_CLIFF ? 1 : 0;
    P.solid[i] = (W.flags[i] & 5) !== 0 ? 1 : 0;
    W.walk[i] = WALK_TERRAIN[t] === 1 && (W.flags[i] & 1) === 0 ? 1 : 0;
    W.lvl[i] = P.cliff[i];
  }
  way_marks(W);
}

// A step between two tiles: both walk, inside the cell; between two levels only up or down a way up.
function step_ok(W, x, y, x2, y2) {
  if (x2 < 1 || y2 < 1 || x2 > PW - 2 || y2 > PH - 2 || W.walk[y2 * PW + x2] === 0) return false;
  if (W.lvl[y * PW + x] === W.lvl[y2 * PW + x2]) return true;
  return x === x2 && W.way[Math.min(y, y2) * PW + x] === 1;
}

export function step_bits(W) {
  for (let y = 0; y < PH; y++) {
    for (let x = 0; x < PW; x++) {
      let b = 0;
      for (let d = 0; d < 4; d++) if (step_ok(W, x, y, x + STEP4_DX[d], y + STEP4_DY[d])) b |= 1 << d;
      W.sb[y * PW + x] = b;
    }
  }
}
