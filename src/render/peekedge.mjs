// The unexplored dark's soft edge in the peek (the reference's fogEdges, src/render/fogedge.mjs, laid by peekFogEdges): where a place of
// the window that is drawn meets one that is dark (nothing of it seen, no place aboard, past the realm's edge, and all beyond the nine),
// the art desk's signed pieces are laid on the seen side: a strip along the side (three variants, laid back to back so the depth wanders),
// a rounded corner where the dark wraps two sides, a quarter bay where only the diagonal is dark. A piece paints the dark itself, so each
// of its pixels takes the fog the view's dither gives there. The pieces are the reference's files read as bits (store/lookart.mjs); no
// piece is made here. Whole numbers only.
import { VIEW_W, VIEW_H, BAYER4 } from '../data/walk.mjs';
import { FOG_RUNS, FOG_RUN_W, FOG_RUN_H, FOG_CORNER } from '../data/look.mjs';

const SIDE_X = [0, 1, 0, -1];   // the way of each side: north, east, south, west
const SIDE_Y = [-1, 0, 1, 0];
const SIDE_N = 0;
const SIDE_E = 1;
const SIDE_S = 2;
const SIDE_W = 3;
// A corner is turned so its dark is at the north-west as drawn (0), north-east (1, mirrored across x), south-west (2, across y), south-east
// (3, both); a run is turned by its side plus 4.
const HOW_NE = 1;
const HOW_SW = 2;
const HOW_SE = 3;
const ST = { dark: new Uint8Array(9), view: null, fog: null, x0: 0, y0: 0, csx: 0, csy: 0, night: 0, ink: 0 };

// Is the cell (i, j) of the window dark? i, j from -1 to 1 round the place; all outside it is dark.
function cell_dark(i, j) {
  return i < -1 || i > 1 || j < -1 || j > 1 ? 1 : ST.dark[(j + 1) * 3 + i + 1];
}

// Is (i, j) a cell of the window (the place and the eight round it)?
function cell_in(i, j) {
  return i >= -1 && i <= 1 && j >= -1 && j <= 1 ? 1 : 0;
}

function cell_seen(i, j) {
  return cell_in(i, j) === 1 && cell_dark(i, j) === 0 ? 1 : 0;
}

// Does the seen cell (i, j) have a dark cell of the window beyond its side s? (Beyond the window's own edge no edge is laid.)
function side_dark(i, j, s) {
  const ni = i + SIDE_X[s];
  const nj = j + SIDE_Y[s];
  return cell_seen(i, j) === 1 && cell_in(ni, nj) === 1 && cell_dark(ni, nj) === 1 ? 1 : 0;
}

// The dark's fog at view pixel (x, y): the ink with the night's dots on the ordered-dither grid, as the view's own fog.
function fog_at(x, y) {
  return BAYER4[(y & 3) * 4 + (x & 3)] < 3 ? ST.night : ST.ink;
}

// One pixel of a piece p ({ w, h, bits }) read as it is turned: for a corner `how`; for a run its side s (the strip is drawn with its dark
// on the west; N and S are the strip turned, E mirrored).
function piece_bit(p, how, x, y) {
  const w = p.w;
  const h = p.h;
  let sx = x;
  let sy = y;
  if (how === HOW_NE || how === SIDE_E + 4) sx = w - 1 - x;
  else if (how === HOW_SW) sy = h - 1 - y;
  else if (how === HOW_SE) { sx = w - 1 - x; sy = h - 1 - y; }
  else if (how === SIDE_N + 4) { sx = y; sy = x; }
  else if (how === SIDE_S + 4) { sx = w - 1 - y; sy = x; }
  return p.bits[sy * w + sx];
}

// Lays the part cw x ch of the turned piece p at (x, y) from the place's corner, painting each of its pixels with the fog.
function piece_lay(p, how, x, y, cw, ch) {
  for (let j = 0; j < ch; j++) {
    const vy = ST.y0 + y + j;
    if (vy < 0 || vy >= VIEW_H) continue;
    for (let i = 0; i < cw; i++) {
      const vx = ST.x0 + x + i;
      if (vx >= 0 && vx < VIEW_W && piece_bit(p, how, i, j) === 1) ST.view[vy * VIEW_W + vx] = fog_at(vx, vy);
    }
  }
}

// A hash of three whole numbers (the reference's H3): which of the three strips comes next.
function strip_pick(a, b, c) {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) % FOG_RUNS;
}

// The corners of the seen cell (i, j): where the dark wraps two sides, the rounded one; where only the diagonal is dark, the quarter bay.
function corners_lay(fog, i, j) {
  const sides = [SIDE_N, SIDE_N, SIDE_S, SIDE_S];
  const ends = [SIDE_W, SIDE_E, SIDE_W, SIDE_E];
  for (let c = 0; c < 4; c++) {
    const a = sides[c];
    const b = ends[c];
    const x = b === SIDE_W ? i * ST.csx : (i + 1) * ST.csx - FOG_CORNER;
    const y = a === SIDE_N ? j * ST.csy : (j + 1) * ST.csy - FOG_CORNER;
    const da = side_dark(i, j, a);
    const db = side_dark(i, j, b);
    const di = i + SIDE_X[b];
    const dj = j + SIDE_Y[a];
    if (da === 1 && db === 1) piece_lay(fog.outer, c, x, y, FOG_CORNER, FOG_CORNER);
    else if (da === 0 && db === 0 && cell_in(di, dj) === 1 && cell_dark(di, dj) === 1)
      piece_lay(fog.inner, c, x, y, FOG_CORNER, FOG_CORNER);
  }
}

// A stretch of cells a..b along row (north, south) or column (west, east) `fixed`, each with the dark beyond side s: strips back to back
// from its start, the first and last FOG_CORNER px left to the corners where the dark wraps on.
function stretch_lay(fog, s, horizontal, fixed, a, b) {
  const cs = horizontal ? ST.csx : ST.csy;
  const za = stretch_room(horizontal, fixed, a, horizontal ? SIDE_W : SIDE_N);
  const zb = stretch_room(horizontal, fixed, b, horizontal ? SIDE_E : SIDE_S);
  const start = a * cs + za;
  const length = (b - a + 1) * cs - za - zb;
  for (let pos = 0, r = 0; pos < length; r++) {
    const take = Math.min(FOG_RUN_H, length - pos);
    strip_lay(fog.runs[strip_pick(s + 1, a * 64 + fixed, r)], s, horizontal, fixed, start + pos, take);
    pos += take;
  }
}

// The room a stretch leaves at its end cell k for the corner that wraps on: FOG_CORNER px where the dark lies beyond that end, else none.
// fixed: the row (horizontal) or column the stretch lies in.
function stretch_room(horizontal, fixed, k, end) {
  return side_dark(horizontal ? k : fixed, horizontal ? fixed : k, end) === 1 ? FOG_CORNER : 0;
}

// One strip of side s, its first take px along the stretch from `at`, standing against the side of its cell.
function strip_lay(p, s, horizontal, fixed, at, take) {
  if (horizontal) piece_lay(p, s + 4, at, s === SIDE_N ? fixed * ST.csy : (fixed + 1) * ST.csy - FOG_RUN_W, take, FOG_RUN_W);
  else piece_lay(p, s + 4, s === SIDE_W ? fixed * ST.csx : (fixed + 1) * ST.csx - FOG_RUN_W, at, FOG_RUN_W, take);
}

// Whether cell k of row (horizontal) or column `fixed` has the dark beyond side s.
function along_dark(horizontal, fixed, k, s) {
  return side_dark(horizontal ? k : fixed, horizontal ? fixed : k, s);
}

// Every stretch of side s along its rows (north, south) or columns (west, east): a stretch starts at a cell with the dark beyond side s
// whose neighbour before it has none, and runs to the last in a line.
function side_lay(fog, s) {
  const horizontal = s === SIDE_N || s === SIDE_S;
  for (let u = -1; u <= 1; u++) {
    for (let v = -1; v <= 1; v++) {
      if (along_dark(horizontal, u, v, s) === 0 || along_dark(horizontal, u, v - 1, s) === 1) continue;
      let last = v;
      while (along_dark(horizontal, u, last + 1, s) === 1) last += 1;
      stretch_lay(fog, s, horizontal, u, v, last);
    }
  }
}

// Every stretch of every side.
function runs_lay(fog) {
  for (let s = 0; s < 4; s++) side_lay(fog, s);
}

// Lays the dark's soft edge on view: dark: nine flags (row by row round the place, 1 where the cell is not drawn), fog: the pieces
// (store/lookart.mjs), (x0, y0): the place's corner in the view, cw x ch: a place's size in px at this size, night and ink: the realm's
// colours of the fog.
export function peekedge_draw(view, dark, fog, x0, y0, cw, ch, night, ink) {
  ST.view = view;
  ST.x0 = x0;
  ST.y0 = y0;
  ST.csx = cw;
  ST.csy = ch;
  ST.night = night;
  ST.ink = ink;
  ST.dark.set(dark);
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) if (cell_seen(i, j) === 1) corners_lay(fog, i, j);
  }
  runs_lay(fog);
}
