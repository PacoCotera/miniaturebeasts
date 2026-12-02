// relief: the one function that names every cell's part of the raised land (the reference's places/src/bake/relief.mjs). Walking, the
// decor rules, the ground pairs and the bake read it and nowhere else.
//   top    raised, no low cell beside it (4-neighbours)                                   walks
//   ring   raised, with a low cell beside it (the lip cells)                                blocks
//   face   the 3 low cells under a south ring cell (rows L + 1 .. L + 3: the rock)          blocks
//   flank  a low cell with a raised cell to its east or west, and the end pieces' cells     blocks (an end piece's rows L + 1 .. L + 3 too)
//   foot   the one row L + 4 under a south ring cell (the contact shade)                    walks
//   way    a way up's cells                                                                 walks
//   low    the rest
// The land is a record `A` (land_of) read by plain functions; nothing here draws, and none of it changes a record it is given but the
// part cache of A.
// The piece table is a record `P` the baker builds from baked/land-rules/pieces.json (tools/land/rules-read.mjs): { cell, faceRows,
// rowsAbove, columns,
// kinds: [{ word, family, extentH, anchorY, footGround, footPlus }], fams: [{ left, right, up, down }], famWords }. A piece's kind is its
// index in `kinds`; its word stays in the table.
export const PART = { LOW: 0, TOP: 1, RING: 2, FACE: 3, FLANK: 4, FOOT: 5, WAY: 6 };
export const HAND_E = 0, HAND_W = 1;   // the hand of a run's end: the lip cell lies to the west (e) or to the east (w) of the end cell
const UP_MAX = 3;
const FAR_FOOT = -1e9;   // a piece whose foot line is the ground's own sorts before every other

// ---- the piece table's readers ----
// The row of the table for a kind (its index), or null.
export function piece_of(P, kind) {
  return kind >= 0 && kind < P.kinds.length ? P.kinds[kind] : null;
}

// The picture's height in cells of a kind (rows of its extent).
export function tall_of(P, kind) {
  const p = piece_of(P, kind);
  return p ? Math.ceil(p.extentH / P.cell) : 1;
}

// The row (in cells, relative to the lip row L) the top of a kind's picture sits on.
export function top_of(P, kind) {
  const p = piece_of(P, kind);
  return p ? p.anchorY : 0;
}

// The foot line of a piece whose reference row is `row` (the lip row of its run, or the southmost row of its side run): the row plus the
// face's rows.
export function foot_line_of(P, kind, row) {
  const p = piece_of(P, kind);
  if (p && p.footGround) return FAR_FOOT;
  return row + (p ? p.footPlus : P.faceRows);
}

// ---- the land ----
// The land of a level IR for the rules: raised(x, y), low(x, y), way(x, y) in the place's own tile coordinates, readable m tiles beyond
// it each side when the level carries its land (ir.land),
// else the place's own terrain (cliffV: the value of the cliff terrain, -1 for none) clamped at its edge. `cache`: the parts of the
// window of the place and its apron are kept in a fixed array.
export function land_of(ir, cliffV, P, cache) {
  const L = ir.land || null, m = L ? L.m : 0;
  const A = { w: ir.w, h: ir.h, m, L, lw: L ? L.w : ir.w, terrain: ir.terrain, cliffV, wus: ir.wayups || [], faceRows: P.faceRows };
  A.cache = null;
  A.cw = 0;
  A.ch = 0;
  if (cache) {
    A.cw = ir.w + 2 * m;
    A.ch = ir.h + 2 * m;
    A.cache = new Int8Array(A.cw * A.ch).fill(-1);
  }
  return A;
}

export function land_inside(A, x, y) {
  const m = A.L ? A.m : 0;
  return x >= -m && y >= -m && x < A.w + m && y < A.h + m;
}

export function land_raised(A, x, y) {
  if (A.L) {
    const i = (y + A.m) * A.lw + x + A.m;
    return i >= 0 && i < A.L.raised.length && A.L.raised[i] === 1;
  }
  return A.terrain[Math.max(0, Math.min(A.h - 1, y)) * A.w + Math.max(0, Math.min(A.w - 1, x))] === A.cliffV;
}

export function land_low(A, x, y) {
  return !land_raised(A, x, y);
}

// A way up's cells, also those above the place's first row (a stair whose lip row lies up to 4 rows above this place cuts the face rows
// inside it): read off the areas.
export function land_way(A, x, y) {
  for (const a of A.wus) if (x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h) return true;
  return false;
}

// How many rows upward from row y a low column is low, to 3: the step of a run's end.
function low_up(A, x, y) {
  let k = 0;
  while (k < UP_MAX && land_low(A, x, y - k)) k++;
  return k;
}

function end_try(A, x, y, L, bottom, hand) {
  const xl = hand === HAND_E ? x - 1 : x + 1;
  if (!land_raised(A, xl, L) || !land_low(A, xl, L + 1)) return null;   // the neighbour is no south lip cell of row L
  const k = low_up(A, x, L), top = k >= 3 ? L - 2 : k === 2 ? L - 1 : L;
  return y >= top && y <= L + bottom ? { L, hand, k, top } : null;
}

// The end piece a low cell belongs to, or null: the cell beyond the end of a south run, rows top .. L + `bottom` ({ L, hand, k, top }; k
// = rows low upward from row L, 1, 2, 3 = 3 or more).
// The rock rows (down to L + faceRows) block; the foot row below walks. `bottom` is A.faceRows for the parts of the land.
export function end_at(A, x, y, bottom) {
  if (!land_low(A, x, y)) return null;
  for (let L = y + 2; L >= y - bottom; L--) {
    if (!land_low(A, x, L)) continue;
    for (let hand = HAND_E; hand <= HAND_W; hand++) {
      const e = end_try(A, x, y, L, bottom, hand);
      if (e) return e;
    }
  }
  return null;
}

// Rows L + 2 .. L + faceRows under a south lip are rock too (face, blocks); the one row L + faceRows + 1 is the foot (walks). The first
// raised cell going up decides; a way up's cut stays low.
// Returns the row's depth d, or 0.
function rock_row(A, x, y) {
  for (let d = 2; d <= A.faceRows + 1; d++) {
    if (!land_raised(A, x, y - d)) continue;
    if (land_way(A, x, y - d) || land_way(A, x, y - d + 1)) break;
    if (!land_low(A, x, y - d + 1)) break;
    return d;
  }
  return 0;
}

function part_raised(A, x, y) {
  const low = land_low(A, x + 1, y) || land_low(A, x - 1, y) || land_low(A, x, y + 1) || land_low(A, x, y - 1);
  return low ? PART.RING : PART.TOP;
}

// Way cells first, then the raised land, then the low cells by what stands beside and above them.
function part_compute(A, x, y) {
  if (land_way(A, x, y)) return PART.WAY;
  if (land_raised(A, x, y)) return part_raised(A, x, y);
  if (land_raised(A, x, y - 1) && !land_way(A, x, y - 1)) return PART.FACE;
  if (end_at(A, x, y, A.faceRows) || land_raised(A, x - 1, y) || land_raised(A, x + 1, y)) return PART.FLANK;
  const d = rock_row(A, x, y);
  if (d === 0) return PART.LOW;
  return d <= A.faceRows ? PART.FACE : PART.FOOT;
}

// The part of one cell; the answers inside the window are kept in A.cache (a fixed array, it never changes an answer).
export function part_at(A, x, y) {
  if (!A.cache) return part_compute(A, x, y);
  const cx = x + A.m, cy = y + A.m;
  if (cx < 0 || cy < 0 || cx >= A.cw || cy >= A.ch) return part_compute(A, x, y);
  const hit = A.cache[cy * A.cw + cx];
  if (hit >= 0) return hit;
  const p = part_compute(A, x, y);
  A.cache[cy * A.cw + cx] = p;
  return p;
}

// What the player cannot walk: only cells the cliff draws something on (the rim, the face). A flank cell draws nothing since
// cliff-slice-1, so it walks, but one that lies under a lip's face rows
// is drawn as face (the face column is drawn at L + 1 .. L + faceRows under every south lip cell), so it blocks too.
export function walled(A, x, y) {
  const p = part_at(A, x, y);
  if (p === PART.RING || p === PART.FACE) return true;
  if (p !== PART.FLANK) return false;
  const d = rock_row(A, x, y);
  return d > 0 && d <= A.faceRows;
}

// The parts of a rectangle of the land: Uint8Array of w x h (cells x0 .. x0 + w - 1, y0 .. y0 + h - 1).
export function parts_of(A, x0, y0, w, h) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = part_at(A, x0 + x, y0 + y);
  return out;
}

// The extent test for everything that stands: no cell under its extent (cells left, right, up, down of its foot) may be a ring, face,
// flank or way-up cell.
// `family` is an index into P.fams; -1 (a family not listed) has its own cell only.
export function extent_clear(A, P, x, y, family) {
  const E = family >= 0 && family < P.fams.length ? P.fams[family] : { left: 0, right: 0, up: 0, down: 0 };
  for (let dy = -E.up; dy <= E.down; dy++) {
    for (let dx = -E.left; dx <= E.right; dx++) {
      const p = part_at(A, x + dx, y + dy);
      if (p === PART.RING || p === PART.FACE || p === PART.FLANK || p === PART.WAY) return false;
    }
  }
  return true;
}

// Does any cell of the 3 x 3 round (x, y) hold raised land: the tile the cliff's outline may touch.
export function touches_raised(A, x, y) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (land_raised(A, x + dx, y + dy)) return true;
  return false;
}
