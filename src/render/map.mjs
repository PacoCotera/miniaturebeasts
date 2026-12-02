// The maps, drawn into the one 450 x 532 view picture of palette numbers: the start map (the whole realm, 26 px a cell, the cursor on the
// places a first start offers) and the reach view (the square of cells the Probe reaches, 72 px a cell, the pawn and the start). The land
// is the reference's own, read from the realm's baked blocks: each pixel of a cell takes the colour of the 4 x 4 block under it, as the
// page's buildMapPB paints it. Fog has the page's three states (not shown: its night dither; shown, never been: the faded table; been:
// plain). Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H, BAYER4, PAWN_SIZE, DIR_UP, DIR_LEFT, DIR_RIGHT } from '../data/walk.mjs';
import { MAP_W, MAP_H, MAP_CELL_PX, MAP_X, MAP_Y, REACH_CELL_PX, PHASE_START } from '../data/expedition.mjs';
import { blit_raw } from './blit.mjs';
import { game_range } from '../state/game.mjs';

const BAR_TOP = 32;                   // the view's top on the screen: the map's own coordinates are the page's, from the screen's top
const START_RING = 1;                 // the start map shows the cell of each light and one ring round it

function rect_fill(view, x, y, w, h, colour) {
  for (let j = Math.max(0, y); j < Math.min(VIEW_H, y + h); j++) {
    for (let i = Math.max(0, x); i < Math.min(VIEW_W, x + w); i++) view[j * VIEW_W + i] = colour;
  }
}

// One 2 px frame of corner marks (arm length arm), inside the rectangle: the page's orange brackets.
function brackets_draw(view, x, y, w, h, arm, colour) {
  rect_fill(view, x, y, arm, 2, colour); rect_fill(view, x, y, 2, arm, colour);
  rect_fill(view, x + w - arm, y, arm, 2, colour); rect_fill(view, x + w - 2, y, 2, arm, colour);
  rect_fill(view, x, y + h - 2, arm, 2, colour); rect_fill(view, x, y + h - arm, 2, arm, colour);
  rect_fill(view, x + w - arm, y + h - 2, arm, 2, colour); rect_fill(view, x + w - 2, y + h - arm, 2, arm, colour);
}

// The colour of pixel (px, py) of a cell cs px wide: the block under it.
function block_colour(realm, cell, px, py, cs) {
  const bx = Math.min(3, ((px * 4 / cs) | 0));
  const by = Math.min(3, ((py * 4 / cs) | 0));
  return realm.blocks[cell * 16 + by * 4 + bx];
}

// The whole map picture of the realm, 416 x 520, as the page paints it unfogged (the parity test compares it with the page's own).
export function map_picture(realm, out) {
  const w = MAP_W * MAP_CELL_PX;
  const h = MAP_H * MAP_CELL_PX;
  for (let y = 0; y < h; y++) {
    const cy = (y / MAP_CELL_PX) | 0;
    for (let x = 0; x < w; x++) {
      const cell = cy * MAP_W + ((x / MAP_CELL_PX) | 0);
      out[y * w + x] = block_colour(realm, cell, x % MAP_CELL_PX, y % MAP_CELL_PX, MAP_CELL_PX);
    }
  }
}

// Is the cell near a light of the first start, so the start map shows it?
function glimpse(g, realm, cell) {
  const cx = cell % MAP_W;
  const cy = (cell / MAP_W) | 0;
  for (let i = 0; i < realm.start_n; i++) {
    const sx = realm.start_cell[i] % MAP_W;
    const sy = (realm.start_cell[i] / MAP_W) | 0;
    if (Math.abs(cx - sx) <= START_RING && Math.abs(cy - sy) <= START_RING) return 1;
  }
  return 0;
}

// The start map: the realm in its panel, fog where nothing is shown, the lights as amber corner marks, the cursor's cell in orange.
function start_draw(view, realm, g) {
  const ox = MAP_X;
  const oy = MAP_Y - BAR_TOP;
  rect_fill(view, 0, 0, VIEW_W, VIEW_H, realm.col_void);
  rect_fill(view, ox - 4, oy - 4, MAP_W * MAP_CELL_PX + 8, MAP_H * MAP_CELL_PX + 8, realm.col_night);
  rect_fill(view, ox - 3, oy - 3, MAP_W * MAP_CELL_PX + 6, MAP_H * MAP_CELL_PX + 6, realm.col_ink);
  for (let y = 0; y < MAP_H * MAP_CELL_PX; y++) {
    const cy = (y / MAP_CELL_PX) | 0;
    for (let x = 0; x < MAP_W * MAP_CELL_PX; x++) {
      const cell = cy * MAP_W + ((x / MAP_CELL_PX) | 0);
      const shown = glimpse(g, realm, cell);
      const colour = block_colour(realm, cell, x % MAP_CELL_PX, y % MAP_CELL_PX, MAP_CELL_PX);
      view[(oy + y) * VIEW_W + ox + x] = shown ? realm.fade[colour] : realm.col_bone;
    }
  }
  for (let i = 0; i < realm.start_n; i++) {
    const c = realm.start_cell[i];
    brackets_draw(view, ox + (c % MAP_W) * MAP_CELL_PX, oy + ((c / MAP_W) | 0) * MAP_CELL_PX, MAP_CELL_PX, MAP_CELL_PX, 6, realm.col_amber);
  }
  const c = g.cursor;
  const x = ox + (c % MAP_W) * MAP_CELL_PX;
  const y = oy + ((c / MAP_W) | 0) * MAP_CELL_PX;
  rect_fill(view, x, y, MAP_CELL_PX, 2, realm.col_orange); rect_fill(view, x, y + MAP_CELL_PX - 2, MAP_CELL_PX, 2, realm.col_orange);
  rect_fill(view, x, y, 2, MAP_CELL_PX, realm.col_orange); rect_fill(view, x + MAP_CELL_PX - 2, y, 2, MAP_CELL_PX, realm.col_orange);
  brackets_draw(view, x - 7, y - 7, MAP_CELL_PX + 14, MAP_CELL_PX + 14, 8, realm.col_amber);
}

// The pawn's frame for a way he faces (the same as the world view's): down, left and up are baked, right is left turned round. dir -1 is
// down.
function pawn_index(dir) {
  if (dir === DIR_UP) return 4;
  if (dir === DIR_LEFT || dir === DIR_RIGHT) return 2;
  return 0;
}

// The reach view: the square of cells round the start, each pixel by the fog state of its cell, the start's marks, the pawn on his cell
// inside orange corner marks.
function reach_draw(view, realm, g, art) {
  const range = game_range(g);
  const n = range * 2 + 1;
  const cs = Math.min(REACH_CELL_PX, (VIEW_W / n) | 0);   // the 5 cells of the first tier at 72 px; the 9 of the second tier's range are narrowed to fit the view
  const size = n * cs;
  const dx = ((VIEW_W - size) / 2) | 0;
  const dy = 4;
  const sx = g.start_cell % MAP_W - range;
  const sy = ((g.start_cell / MAP_W) | 0) - range;
  rect_fill(view, 0, 0, VIEW_W, VIEW_H, realm.col_ink);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const X = sx + ((x / cs) | 0);
      const Y = sy + ((y / cs) | 0);
      let colour = realm.col_void;
      if (X >= 0 && Y >= 0 && X < MAP_W && Y < MAP_H) {
        const cell = Y * MAP_W + X;
        const bayer = BAYER4[(y & 3) * 4 + (x & 3)];
        if (!g.rev[cell]) colour = bayer < 3 ? realm.col_night : realm.col_ink;
        else {
          colour = block_colour(realm, cell, x % cs, y % cs, cs);
          if (!g.been[cell]) colour = realm.fade[colour];
        }
      }
      view[(dy + y) * VIEW_W + dx + x] = colour;
    }
  }
  const mx = dx + (g.start_cell % MAP_W - sx) * cs;
  const my = dy + (((g.start_cell / MAP_W) | 0) - sy) * cs;
  rect_fill(view, mx + 6, my + 6, 8, 8, realm.col_cream);
  const px = dx + ((g.cell % MAP_W) - sx) * cs;
  const py = dy + (((g.cell / MAP_W) | 0) - sy) * cs;
  const pawn_dx = px + ((cs - PAWN_SIZE) >> 1);
  const pawn_dy = py + ((cs - PAWN_SIZE) >> 1);
  const pawn = art.pawn[pawn_index(g.last_dir)];
  blit_raw(view, VIEW_W, VIEW_H, 0, 0, pawn_dx, pawn_dy, pawn, 0, PAWN_SIZE, PAWN_SIZE, g.last_dir === DIR_RIGHT, null);
  brackets_draw(view, px, py, cs, cs, 9, realm.col_orange);
}

// Draws the map screen the game is on (the start map, else the reach view) into view (VIEW_W x VIEW_H palette numbers).
export function map_draw(view, realm, g, art) {
  if (g.phase === PHASE_START) start_draw(view, realm, g);
  else reach_draw(view, realm, g, art);
}
