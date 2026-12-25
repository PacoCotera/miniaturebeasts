// A cell's terrain with its apron (reference gen7/place.mjs lines 1093-1111: cellTerrain): the terrain and the tops of the cell and one
// tile of apron, the ways up, falls and earth banks that touch it, and the land the cliff rules read, from the cell's settled window.
// land_cell_arrays(C)    makes the cache of the context C (land_ctx_new calls it, as it calls land_shore_arrays): a record for each slot of
//                        C.cell_tags (CELL_SLOTS of them, made by land_ctx_new, NaN where empty; it holds the cell of each slot) and the
//                        window the cells are made from
// land_cell(C, X, Y)     the record of the cell (X, Y) of the seed C holds; made from its window the first time, then read from its slot.
//                        The record is valid until the next call of land_cell, which may take its slot: a caller keeps a value, not the
//                        record, or copies at once. The cache never changes an answer: a slot that holds another cell is made again.
// A cell record, key by key:
//   x0, y0, w, h    the first tile of the cell's area in the world ((24 X - 1, 28 Y - 1)) and its size, 26 x 30
//   terrain, top    w x h bytes: the terrain (TV_* codes) and the ground on top of each raised tile (0 = grass)
//   wayups, banks   { n, x, y, w, h }  the ways up and the earth banks that touch the area, in world tiles
//   falls           { n, x, y, w, h, held, run }  the falls' two face columns that lie in the cell: the empty slot `falls` ([art])
//   land            { m, w, h, raised }  raised (1 or 0, bytes) for the area and `m` tiles more each side, from the same window, so a run's
//                   end, its steps and the faces of the rows above are found on the land, not on the baked cell
// C.cell_made counts the windows made (one a cell not in the cache), C.cell_over the list entries a cell had no room for.
import { CW, CH, KEY_SPAN } from './levels-k.mjs';
import { HX, HY } from './gates-k.mjs';
import { TV_CLIFF, TV_PATH } from './terrain-k.mjs';
import { land_window_new } from './window.mjs';
import { land_window } from './window-make.mjs';
import { land_win_extend } from './window-extend.mjs';
import { land_win_dry } from './window-mouths.mjs';
import { land_tops } from './tops.mjs';
import { CELL_W, CELL_H, LAND_M, LAND_W, LAND_H, CELL_LIST_CAP, CELL_ROW_STEP } from './cell-k.mjs';

function list_new(keys) {
  const L = { n: 0 };
  for (const k of keys) L[k] = new Int32Array(CELL_LIST_CAP);
  return L;
}

function cell_new() {
  return {
    x0: 0, y0: 0, w: CELL_W, h: CELL_H, terrain: new Uint8Array(CELL_W * CELL_H), top: new Uint8Array(CELL_W * CELL_H),
    drawn: 0, dterrain: new Uint8Array(CELL_W * CELL_H), dtop: new Uint8Array(CELL_W * CELL_H), laid: new Uint8Array(CELL_W * CELL_H),
    mouth: new Uint8Array(CELL_W * CELL_H), dry: new Uint8Array(CELL_W * CELL_H),
    wayups: list_new(['x', 'y', 'w', 'h']), banks: list_new(['x', 'y', 'w', 'h']),
    falls: list_new(['x', 'y', 'w', 'h', 'held', 'run']),
    land: { m: LAND_M, w: LAND_W, h: LAND_H, raised: new Uint8Array(LAND_W * LAND_H) },
  };
}

export function land_cell_arrays(C) {
  C.cells = [];
  for (let s = 0; s < C.cell_tags.length; s++) C.cells.push(cell_new());
  C.cell_win = land_window_new(C.rule.faceRows);
  C.cell_made = 0;
  C.cell_over = 0;
}

// The slot of a cell among n, whatever its sign: cells beyond the realm have a slot too.
export function land_cell_slot(X, Y, n) {
  return (((X + CELL_ROW_STEP * Y) % n) + n) % n;
}

// The window's terrain and tops of the area (from the area's first tile on) into the arrays terrain and top.
function area_take(win, terrain, top) {
  const ox = HX * CW - 1;
  const oy = HY * CH - 1;
  for (let y = 0; y < CELL_H; y++) {
    for (let x = 0; x < CELL_W; x++) {
      terrain[y * CELL_W + x] = win.t[(oy + y) * win.W + ox + x];
      top[y * CELL_W + x] = win.top[(oy + y) * win.W + ox + x];
    }
  }
}

// The window's bytes src of the area into the array out.
function area_copy(win, src, out) {
  const ox = HX * CW - 1;
  const oy = HY * CH - 1;
  for (let row = 0; row < CELL_H; row++) out.set(src.subarray((oy + row) * win.W + ox, (oy + row) * win.W + ox + CELL_W), row * CELL_W);
}

// The cell as it is DRAWN (owner bug 161; the reference's cellExt): the
// terrain with the trails run on to the fords (window-extend.mjs) and the
// tops made again over it, and the tiles laid. The decor and the hold read
// the land (terrain, top), so they are what they were; only the picture
// (ir.mjs) reads the drawn arrays. A cell with no ford a trail ran to is drawn as it is (drawn 0). Changes the window.
function cell_drawn(record, win) {
  record.drawn = 0;
  record.mouth.fill(0);
  const extended = land_win_extend(win);
  land_win_dry(win);
  area_copy(win, win.dry, record.dry);
  if (extended === 0) return;
  land_tops(win);
  area_take(win, record.dterrain, record.dtop);
  area_copy(win, win.mouth, record.mouth);
  // a tile of a mouth is drawn ground only: what stands on it stays (the creatures and the hold read it), so it is not a tile laid
  for (let tile = 0; tile < CELL_W * CELL_H; tile++) {
    record.laid[tile] = record.dterrain[tile] === TV_PATH && record.terrain[tile] !== TV_PATH && record.mouth[tile] === 0 ? 1 : 0;
  }
  record.drawn = 1;
}

// The terrain and the tops of the area and the land: the window's tiles from the area's first tile on.
function cell_tiles(c, win) {
  const ox = HX * CW - 1;
  const oy = HY * CH - 1;
  area_take(win, c.terrain, c.top);
  for (let y = 0; y < LAND_H; y++) {
    for (let x = 0; x < LAND_W; x++) {
      c.land.raised[y * LAND_W + x] = win.t[(oy - LAND_M + y) * win.W + ox - LAND_M + x] === TV_CLIFF ? 1 : 0;
    }
  }
}

// Adds the box (x, y, w, h) of the entry k of the window's list S to the cell's list D; answers its place in D, or -1 for a
// full list, which counts the refusal.
function list_add(C, D, S, k) {
  if (D.n === CELL_LIST_CAP) {
    C.cell_over++;
    return -1;
  }
  const i = D.n++;
  D.x[i] = S.x[k];
  D.y[i] = S.y[k];
  D.w[i] = S.w[k];
  D.h[i] = S.h[k];
  return i;
}

function fall_add(C, D, S, k) {
  const i = list_add(C, D, S, k);
  if (i < 0) return;
  D.held[i] = S.held[k];
  D.run[i] = S.run[k];
}

// A way up or a bank that touches the area: from a column before it to 3 after, and from 5 rows above it to its own row.
function touches(c, x, y) {
  return x + 3 > c.x0 && x - 1 < c.x0 + c.w && y + 5 > c.y0 && y < c.y0 + c.h;
}

// A fall whose two face columns lie in the cell (the rows one either side of it count).
function falls_in(f, X, Y, k) {
  return f.x[k] + f.w[k] > X * CW && f.x[k] < X * CW + CW && f.y[k] >= Y * CH - 1 && f.y[k] < Y * CH + CH + 1;
}

function cell_lists(C, c, win, X, Y) {
  c.wayups.n = 0;
  c.banks.n = 0;
  c.falls.n = 0;
  for (let k = 0; k < win.wayups.n; k++) if (touches(c, win.wayups.x[k], win.wayups.y[k])) list_add(C, c.wayups, win.wayups, k);
  for (let k = 0; k < win.falls.n; k++) if (falls_in(win.falls, X, Y, k)) fall_add(C, c.falls, win.falls, k);
  for (let k = 0; k < win.banks.n; k++) if (touches(c, win.banks.x[k], win.banks.y[k])) list_add(C, c.banks, win.banks, k);
}

export function land_cell(C, X, Y) {
  const s = land_cell_slot(X, Y, C.cell_tags.length);
  const c = C.cells[s];
  const tag = Y * KEY_SPAN + X;
  if (C.cell_tags[s] === tag) return c;
  const win = C.cell_win;
  land_window(C, X, Y, win);
  C.cell_over += win.over;
  c.x0 = X * CW - 1;
  c.y0 = Y * CH - 1;
  cell_tiles(c, win);
  cell_lists(C, c, win, X, Y);
  cell_drawn(c, win);
  C.cell_tags[s] = tag;
  C.cell_made++;
  return c;
}
