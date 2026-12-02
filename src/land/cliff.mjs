// The open edges and the cliff's pieces (the reference's places/src/bake/openedges.mjs, southruns.mjs and cliffrules.mjs): what the bake
// does with the cliff, the way up and the variants.
// cliff painted as the raised land: the rim all round the top is the cliff layer's own over sheet (drawn by the dual grid); the south
// faces, their end caps and the cast shade are placed pieces
//           (cliff_pieces); a side is the rim alone.
// walking: relief.mjs names every cell's part; the ring, the face and the flank cells block (cliff_info.block); the top, the foot rows
// and the cells of a WayUp area walk.
// The rules record is the one dualgrid.mjs reads, with the piece table `rules.P` (relief.mjs) and the kinds the cliff places: rules.pk =
// { face: [three kinds], capW, capE, shadow, shadowW,
// shadowE, wayU } (indices into rules.P.kinds); rules.pieceSprite[kind] is the decal sprite of a piece kind; rules.litterV is the litter
// terrain (-1 for none), rules.litter = { on, over, fill }.
import { EMPTY, FILL_CODE, NE, NW, SE, SW, ALT_CODE, splitCode, vhash } from './dualgrid.mjs';
import { PART, land_of, land_raised, land_low, land_way, part_at, walled, top_of, tall_of, foot_line_of } from './relief.mjs';

export const RIM_UP = 1, RIM_DOWN = 2, RIM_LEFT = 4, RIM_RIGHT = 8;   // the steps a cell may not take (bits of rim_steps)
const FACE_COLUMNS = 3;   // three plain face columns, the lip's cell picks one by world position
const SHADOW_ROW = 4;   // the shade lies at row L + 4 under the face
const CLS_SHADE = -1, CLS_FACE = 0, CLS_WAYUP = 4;   // the draw-order class of a piece, for ties on the foot line
const LITTER_STRIP = [1, 2, 1, 2, 1, 2, 1, 3];   // the litter fill's cells 1 to 3 (v0, v1, v2): v0 and v1 common, v2 rare

// Is the cell of the level's own terrain the cliff? Outside the place reads as the nearest edge cell.
export function cliff_at(ir, cliffV, x, y) {
  return ir.terrain[Math.max(0, Math.min(ir.h - 1, y)) * ir.w + Math.max(0, Math.min(ir.w - 1, x))] === cliffV;
}

function mark_wayup(info, ir) {
  for (const a of ir.wayups || []) {
    for (let y = a.y; y < a.y + a.h; y++) {
      for (let x = a.x; x < a.x + a.w; x++) if (x >= 0 && y >= 0 && x < ir.w && y < ir.h) info.wayup[y * ir.w + x] = 1;
    }
  }
}

// The way up U (a WayUp area with `u`): no step between its cells and the cells beside it except on row L + 3, so the flanking columns
// block on the notch's rows L - 2, L - 1 and on L + 2.
function block_wayup_flanks(info, ir) {
  for (const a of ir.wayups || []) {
    if (!a.u) continue;
    for (const x of [a.x - 1, a.x + a.w]) {
      for (const y of [a.y - 2, a.y - 1, a.y + 2]) if (x >= 0 && y >= 0 && x < ir.w && y < ir.h) info.block[y * ir.w + x] = 1;
    }
  }
}

// What the cliff does to a level: { A (its land), wayup, block, ring } with one flag a cell (Uint8Array of w * h): the cells under a
// WayUp area, the cells that block (the ring, the face and the flank cells
// that lie under a lip's face rows, the leaning sides and the way up U's flanks) and the ring cells (the lip alone, which the level rules
// treat as a prop-sized obstacle).
export function cliff_info(ir, rules) {
  const { w, h } = ir, V = rules.cliffV;
  const info = { A: land_of(ir, V, rules.P, true), wayup: new Uint8Array(w * h), block: new Uint8Array(w * h) };
  info.ring = new Uint8Array(w * h);
  if (V < 0) return info;
  mark_wayup(info, ir);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (walled(info.A, x, y)) info.block[y * w + x] = 1;
      if (part_at(info.A, x, y) === PART.RING) info.ring[y * w + x] = 1;
    }
  }
  block_wayup_flanks(info, ir);
  return info;
}

const RIM_DIRS = [[0, -1, RIM_UP, RIM_DOWN], [0, 1, RIM_DOWN, RIM_UP], [-1, 0, RIM_LEFT, RIM_RIGHT], [1, 0, RIM_RIGHT, RIM_LEFT]];

// The rim line drawn at a ring cell's edge to a low cell: a ring cell is drawn as top grass with the dark line on its far edge only, so
// it walks and the step ACROSS that edge is refused.
// A Uint8Array of w * h: per cell the steps it may not take (both sides of the edge carry the bit; a way up's cells are no rim).
export function rim_steps(ir, info) {
  const { w, h } = ir, A = info.A, out = new Uint8Array(w * h);
  for (let c = 0; c < w * h; c++) {
    if (!info.ring[c]) continue;
    const x = c % w, y = (c / w) | 0;
    for (const [dx, dy, bit, back] of RIM_DIRS) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= w || Y >= h || !land_low(A, X, Y) || land_way(A, X, Y)) continue;
      out[c] |= bit;
      out[Y * w + X] |= back;
    }
  }
  return out;
}

// 1-row gullies: a column of cliff, one low row, cliff again (the face cannot be drawn there). { n, xy } with xy the x and y of each, in
// the order of the scan.
export function gullies(ir, rules) {
  const V = rules.cliffV, xy = new Int32Array(2 * ir.w * ir.h);
  let n = 0;
  if (V < 0) return { n, xy };
  for (let y = 0; y + 2 < ir.h; y++) {
    for (let x = 0; x < ir.w; x++) {
      if (!cliff_at(ir, V, x, y) || cliff_at(ir, V, x, y + 1) || !cliff_at(ir, V, x, y + 2)) continue;
      xy[2 * n] = x;
      xy[2 * n + 1] = y + 1;
      n++;
    }
  }
  return { n, xy };
}

// One tile of an over sheet that has a variant list: it takes one of them (or none) by the tile's hash.
function variant_tile(layer, d, ir, i, j) {
  const idx = j * (ir.w + 1) + i, c = layer.tiles[idx];
  if (c === EMPTY || c >= FILL_CODE) return;
  const s = splitCode(c), vs = d.kinds[s.kind].variants;
  if (s.full >= 0 || !vs || s.slot <= 0 || s.slot >= 15) return;
  const n = vhash(ir.id, ir.origin, i, j) % (vs.length + 1);
  if (n > 0) layer.tiles[idx] = ALT_CODE + 16 * vs[n - 1] + s.slot;
}

// The variants of every layer that has a variant list.
function apply_variants(dg, ir, rules) {
  for (const layer of dg.layers) {
    if (layer.tone || !rules.lay[layer.terrain].hasVariants) continue;
    for (let j = 0; j <= ir.h; j++) for (let i = 0; i <= ir.w; i++) variant_tile(layer, rules.lay[layer.terrain], ir, i, j);
  }
}

// The ground under cell (x, y) of the level's top (clamped at the edge).
function top_at(ir, x, y) {
  return ir.top[Math.max(0, Math.min(ir.h - 1, y)) * ir.w + Math.max(0, Math.min(ir.w - 1, x))];
}

// The litter tile of the cliff's fill at (i, j): the corners that are raised, and which of them have litter for their top ground. 0 for
// none.
function litter_tile(ir, rules, i, j) {
  const at = [[i - 1, j - 1, NW], [i, j - 1, NE], [i - 1, j, SW], [i, j, SE]];
  let all = 0, mask = 0, n = 0;
  for (const [x, y, bit] of at) {
    if (!cliff_at(ir, rules.cliffV, x, y)) continue;
    n++;
    all |= bit;
    if (top_at(ir, x, y) === rules.litterV) mask |= bit;
  }
  if (n < 2 || mask === 0) return 0;
  const L = rules.litter, v = vhash(ir.id, ir.origin, i, j);
  return mask === all ? ALT_CODE + 16 * L.fill + LITTER_STRIP[v % LITTER_STRIP.length] : ALT_CODE + 16 * L.over + mask;
}

// The first layer of dg that is the tone layer (or the layer of terrain v), or null.
function find_layer(dg, tone, v) {
  for (const l of dg.layers) if (l.tone === tone && (tone === 1 || l.terrain === v)) return l;
  return null;
}

// The litter's tiles over the cliff's fill (EMPTY elsewhere), or null when none is drawn.
function litter_tiles(ir, rules, cliffLayer) {
  const tiles = new Uint16Array(cliffLayer.tiles.length).fill(EMPTY), w1 = ir.w + 1;
  let any = false;
  for (let j = 0; j <= ir.h; j++) {
    for (let i = 0; i <= ir.w; i++) {
      if (cliffLayer.tiles[j * w1 + i] < FILL_CODE) continue;   // not the cliff's fill: a rim, an edge the pieces draw, or already empty
      const t = litter_tile(ir, rules, i, j);
      if (t !== 0) tiles[j * w1 + i] = t;
      if (t !== 0) any = true;
    }
  }
  return any ? tiles : null;
}

// The litter top: a tile of the cliff's fill (four raised cells, or a side tile's two) draws the paler litter family through the dual
// grid, the corners whose top ground is litter, in a layer
// drawn after the cliff's fill (before the tone layer).
function apply_litter_top(dg, ir, rules) {
  const cliffLayer = find_layer(dg, 0, rules.cliffV);
  if (!rules.litter.on || rules.litterV < 0 || cliffLayer === null || !ir.top) return;
  const tiles = litter_tiles(ir, rules, cliffLayer);
  if (tiles === null) return;
  const toneAt = dg.layers.findIndex((l) => l.tone);
  dg.layers.splice(toneAt < 0 ? dg.layers.length : toneAt, 0, { terrain: rules.litterV, tone: 0, tiles });
}

function all_cliff(ir, V, i, j) {
  return cliff_at(ir, V, i - 1, j - 1) && cliff_at(ir, V, i, j - 1) && cliff_at(ir, V, i - 1, j) && cliff_at(ir, V, i, j);
}

// The raised top is plain raised fill: no tone patch on a tile whose four cells are all cliff.
function clear_raised_tone(dg, ir, cliffV) {
  const toneLayer = find_layer(dg, 1, -1), w1 = ir.w + 1;
  if (toneLayer === null) return;
  for (let j = 0; j <= ir.h; j++) {
    for (let i = 0; i <= ir.w; i++) if (all_cliff(ir, cliffV, i, j)) toneLayer.tiles[j * w1 + i] = EMPTY;
  }
}

// Rewrites the tile codes of dg's layers in place (dg: terrainLayers' output): the variants, the litter top and the raised top's tone.
// The cliff layer needs no rewrite here: its rim and its raised
// quadrants are its own over sheet, its top the fill; the way up shows the ground below running up through it.
export function apply_open_edges(dg, ir, rules) {
  apply_variants(dg, ir, rules);
  if (rules.cliffV < 0) return;
  apply_litter_top(dg, ir, rules);
  clear_raised_tone(dg, ir, rules.cliffV);
}

// ---- the cliff's pieces ----
// A south lip cell: raised, with a low cell below it, and no way-up cell (the way up cuts the face).
function is_lip(A, x, y) {
  return land_raised(A, x, y) && !land_raised(A, x, y + 1) && !land_way(A, x, y);
}

// A run end: no lip cell beside it in the row (a way-up cell beside it is no end: the face goes on past the cut).
function lip_beside(A, x, y) {
  return is_lip(A, x, y) || land_way(A, x, y) || land_way(A, x, y + 1);
}

function push_piece(out, rules, kind, x, y, line, cls) {
  const CELL = rules.P.cell;
  out.push({ kind, x: x * CELL, y: (y + top_of(rules.P, kind)) * CELL, line, cls });
}

// The face piece and its shade under the lip cell (x, y); hh: the hash of the lip's world row.
function lip_pieces(out, A, ir, rules, x, y, hh) {
  const K = rules.pk, P = rules.P, x0w = ir.origin ? ir.origin.x : 0;
  const start = !lip_beside(A, x - 1, y), end = !lip_beside(A, x + 1, y);
  const face = start ? K.capW : end ? K.capE : K.face[((((hh + x0w + x) % FACE_COLUMNS) + FACE_COLUMNS) % FACE_COLUMNS)];
  const line = foot_line_of(P, face, y);
  push_piece(out, rules, face, x, y, line, CLS_FACE);
  const shade = start ? K.shadowW : end ? K.shadowE : K.shadow;
  out.push({ kind: shade, x: x * P.cell, y: (y + SHADOW_ROW) * P.cell, line, cls: CLS_SHADE });
}

// Every cliff piece of a level as [{ kind, x, y, line, cls }] (kind: an index in the piece table; x, y in game px; line: the foot line),
// in no order. Every choice reads world tiles only (the land
// window of the level), so two places that draw the same world cell place the same piece there.
export function cliff_pieces(ir, A, rules) {
  const out = [], { w, h } = ir, m = A.m, y0w = ir.origin ? ir.origin.y : 0;
  const key = (ir.origin ? ir.seed : ir.id) + '/south';
  for (let y = -m; y < h + m; y++) {
    const hh = vhash(key, null, 0, y0w + y);
    for (let x = -m; x < w + m; x++) if (is_lip(A, x, y)) lip_pieces(out, A, ir, rules, x, y, hh);
  }
  // the way up U (a WayUp area with `u`): one canvas piece at the area's lip row, drawn at the foot line of its lip row plus 3 after
  // every piece of that line
  for (const a of ir.wayups || []) {
    const U = rules.pk.wayU, cell = rules.P.cell;
    if (a.u) out.push({ kind: U, x: a.x * cell, y: a.y * cell, line: foot_line_of(rules.P, U, a.y), cls: CLS_WAYUP });
  }
  return out;
}

function piece_before(a, b) {
  return a.line !== b.line ? a.line < b.line : a.cls !== b.cls ? a.cls < b.cls : a.x !== b.x ? a.x < b.x : a.y < b.y;
}

// A stable insertion sort by foot line, class, x, then y (the reference's sort is stable; a tie keeps the order the pieces were made in).
function sort_pieces(a) {
  for (let i = 1; i < a.length; i++) {
    const v = a[i];
    let j = i - 1;
    while (j >= 0 && piece_before(v, a[j])) { a[j + 1] = a[j]; j--; }
    a[j + 1] = v;
  }
}

// Every cliff decal of a level in draw order: [{ kind, x, y }] in game px, keeping only those that reach the place's picture. The bake's
// one entry.
export function cliff_decals(ir, A, rules) {
  const items = cliff_pieces(ir, A, rules), P = rules.P, W = ir.w * P.cell, H = ir.h * P.cell, out = [];
  sort_pieces(items);
  for (const d of items) {
    if (d.x + P.cell > 0 && d.x < W && d.y + tall_of(P, d.kind) * P.cell > 0 && d.y < H) out.push({ kind: d.kind, x: d.x, y: d.y });
  }
  return out;
}
