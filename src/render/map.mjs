// The maps, drawn into the one VIEW_W x VIEW_H view picture of palette numbers (docs/map.md): the start map (the whole land, the cursor on
// the places a first start offers), the reach view (the square of places the Probe reaches, set-out and menu) and the whole land (the
// menu's Map after Call). The land itself is render/mapland.mjs's (seen over told over dark); this file chooses the window and lays the
// marks: the flag, and him. Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H, PAWN_SIZE, DIR_UP, DIR_LEFT, DIR_RIGHT } from '../data/walk.mjs';
import { MAP_SIZE_WHOLE, MAPMARK_FLAG, MAPMARK_CLEAR } from '../data/map.mjs';
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_SCALE, MAPFILE_LEVELS } from '../data/mapfile.mjs';
import { PHASE_START } from '../data/expedition.mjs';
import { blit_raw } from './blit.mjs';
import { game_range } from '../state/game.mjs';
import { readmap_flag_cell } from '../state/read-map.mjs';
import { mapland_new, mapland_bind, mapland_dark_fill, mapland_draw } from './mapland.mjs';

const WHOLE_LEVEL = MAPFILE_LEVELS - 1;                 // the level that holds the whole land: one pixel a tile
const LAND_H = MAPFILE_CELLS_H * MAPFILE_TILES_H;       // the whole land's height in pixels at that level
const HIM_SIDE = 8;                                      // him on the whole land: a square this wide, in the frame's colours
const VIEW_RECT = { x: 0, y: 0, w: VIEW_W, h: VIEW_H };
const land = mapland_new();
const win = { level: 0, x: 0, y: 0, col: 0, row: 0, cols: 0, rows: 0 };   // the window being drawn

// The rectangle `r` ({ x, y, w, h }) of the view, clipped to it, in one colour.
function rect_fill(view, r, colour) {
  for (let j = Math.max(0, r.y); j < Math.min(VIEW_H, r.y + r.h); j++) {
    for (let i = Math.max(0, r.x); i < Math.min(VIEW_W, r.x + r.w); i++) view[j * VIEW_W + i] = colour;
  }
}

// A 2 px frame round the rectangle.
function frame_draw(view, r, colour) {
  rect_fill(view, { x: r.x, y: r.y, w: r.w, h: 2 }, colour);
  rect_fill(view, { x: r.x, y: r.y + r.h - 2, w: r.w, h: 2 }, colour);
  rect_fill(view, { x: r.x, y: r.y, w: 2, h: r.h }, colour);
  rect_fill(view, { x: r.x + r.w - 2, y: r.y, w: 2, h: r.h }, colour);
}

// One 2 px frame of corner marks (arm length arm), inside the rectangle: the page's orange brackets.
function brackets_draw(view, r, arm, colour) {
  const right = r.x + r.w - arm;
  const bottom = r.y + r.h - arm;
  rect_fill(view, { x: r.x, y: r.y, w: arm, h: 2 }, colour); rect_fill(view, { x: r.x, y: r.y, w: 2, h: arm }, colour);
  rect_fill(view, { x: right, y: r.y, w: arm, h: 2 }, colour); rect_fill(view, { x: r.x + r.w - 2, y: r.y, w: 2, h: arm }, colour);
  rect_fill(view, { x: r.x, y: r.y + r.h - 2, w: arm, h: 2 }, colour); rect_fill(view, { x: r.x, y: bottom, w: 2, h: arm }, colour);
  rect_fill(view, { x: right, y: r.y + r.h - 2, w: arm, h: 2 }, colour);
  rect_fill(view, { x: r.x + r.w - 2, y: bottom, w: 2, h: arm }, colour);
}

// The level the reach is shown at: the largest whose square of n x n places fits the view (3 px a tile for the 5 x 5 places of the Probe's
// first tier, 2 for the 9 x 9 of the second), else the whole land's.
export function map_reach_level(n) {
  for (let level = 0; level < WHOLE_LEVEL; level++) {
    if (n * MAPFILE_TILES_W * MAPFILE_SCALE[level] <= VIEW_W && n * MAPFILE_TILES_H * MAPFILE_SCALE[level] <= VIEW_H) return level;
  }
  return WHOLE_LEVEL;
}

// The top of the whole land's window: the land is taller than the view, so it scrolls to keep the place of realm cell `cell` in view, the
// place's middle as near the view's middle as the land allows.
export function map_whole_top(cell) {
  const middle = ((cell / MAPFILE_CELLS_W) | 0) * MAPFILE_TILES_H + (MAPFILE_TILES_H >> 1);
  return Math.min(LAND_H - VIEW_H, Math.max(0, middle - (VIEW_H >> 1)));
}

// The window of the reach: the places the Probe reaches round the flag's place, centred in the view.
function window_reach(g) {
  const range = game_range(g);
  const n = 2 * range + 1;
  const flag = readmap_flag_cell(g);
  win.level = map_reach_level(n);
  win.cols = n;
  win.rows = n;
  win.col = flag % MAPFILE_CELLS_W - range;
  win.row = ((flag / MAPFILE_CELLS_W) | 0) - range;
  win.x = (VIEW_W - n * MAPFILE_TILES_W * MAPFILE_SCALE[win.level]) >> 1;
  win.y = (VIEW_H - n * MAPFILE_TILES_H * MAPFILE_SCALE[win.level]) >> 1;
}

// The window of the whole land, centred across and scrolled to the place of realm cell `focus`.
function window_whole(focus) {
  win.level = WHOLE_LEVEL;
  win.cols = MAPFILE_CELLS_W;
  win.rows = MAPFILE_CELLS_H;
  win.col = 0;
  win.row = 0;
  win.x = (VIEW_W - MAPFILE_CELLS_W * MAPFILE_TILES_W) >> 1;
  win.y = -map_whole_top(focus);
}

// The view's x of the left edge of the place of realm cell `cell`, and its y of the top edge, in the window drawn.
function place_x(cell) { return win.x + (cell % MAPFILE_CELLS_W - win.col) * MAPFILE_TILES_W * MAPFILE_SCALE[win.level]; }
function place_y(cell) { return win.y + (((cell / MAPFILE_CELLS_W) | 0) - win.row) * MAPFILE_TILES_H * MAPFILE_SCALE[win.level]; }

// A mark of the map art with its top left on (x, y), clipped to the view.
function mark_blit(view, art, which, x, y) {
  const w = art.w[which];
  const h = art.h[which];
  const pixels = art.pixels[which];
  for (let j = Math.max(0, -y); j < Math.min(h, VIEW_H - y); j++) {
    for (let i = Math.max(0, -x); i < Math.min(w, VIEW_W - x); i++) {
      if (pixels[j * w + i] !== MAPMARK_CLEAR) view[(y + j) * VIEW_W + x + i] = pixels[j * w + i];
    }
  }
}

// The flag, centred on the tile of the flag's place where he set out (the place file's spawn point).
function flag_draw(view, loaded, g) {
  const cell = readmap_flag_cell(g);
  if (cell < 0 || loaded.map.ok === 0) return;
  const scale = MAPFILE_SCALE[win.level];
  const x = place_x(cell) + loaded.map.flag_x[cell] * scale + (scale >> 1);
  const y = place_y(cell) + loaded.map.flag_y[cell] * scale + (scale >> 1);
  mark_blit(view, loaded.mapart, MAPMARK_FLAG, x - (loaded.mapart.w[MAPMARK_FLAG] >> 1), y - (loaded.mapart.h[MAPMARK_FLAG] >> 1));
}

// The pawn's frame for a way he faces (the same as the world view's): down, left and up are baked, right is left turned round.
function pawn_index(dir) {
  if (dir === DIR_UP) return 4;
  if (dir === DIR_LEFT || dir === DIR_RIGHT) return 2;
  return 0;
}

// Him at the reach size: the pawn the reach view has drawn him as, in the middle of his place, inside orange corner marks.
function pawn_draw(view, realm, g, art) {
  const scale = MAPFILE_SCALE[win.level];
  const w = MAPFILE_TILES_W * scale;
  const h = MAPFILE_TILES_H * scale;
  const x = place_x(g.cell);
  const y = place_y(g.cell);
  const pawn = art.pawn[pawn_index(g.last_dir)];
  const left = x + ((w - PAWN_SIZE) >> 1);
  const top = y + ((h - PAWN_SIZE) >> 1);
  blit_raw(view, VIEW_W, VIEW_H, 0, 0, left, top, pawn, 0, PAWN_SIZE, PAWN_SIZE, g.last_dir === DIR_RIGHT, null);
  brackets_draw(view, { x, y, w, h }, 9, realm.col_orange);
}

// Him at the whole-land size: a small square in the frame's colours, in the middle of his place.
function square_draw(view, realm, g) {
  const x = place_x(g.cell) + ((MAPFILE_TILES_W - HIM_SIDE) >> 1);
  const y = place_y(g.cell) + ((MAPFILE_TILES_H - HIM_SIDE) >> 1);
  rect_fill(view, { x, y, w: HIM_SIDE, h: HIM_SIDE }, realm.col_orange);
  rect_fill(view, { x: x + 2, y: y + 2, w: HIM_SIDE - 4, h: HIM_SIDE - 4 }, realm.col_cream);
}

// The start map: the whole land scrolled to the cursor's place, the lights as amber corner marks round their places, the cursor's place in
// an orange frame.
function start_draw(view, realm, g) {
  window_whole(g.cursor);
  mapland_draw(view, g, land, win);
  for (let i = 0; i < realm.start_n; i++) {
    const c = realm.start_cell[i];
    brackets_draw(view, { x: place_x(c), y: place_y(c), w: MAPFILE_TILES_W, h: MAPFILE_TILES_H }, 6, realm.col_amber);
  }
  const x = place_x(g.cursor);
  const y = place_y(g.cursor);
  frame_draw(view, { x, y, w: MAPFILE_TILES_W, h: MAPFILE_TILES_H }, realm.col_orange);
  brackets_draw(view, { x: x - 4, y: y - 4, w: MAPFILE_TILES_W + 8, h: MAPFILE_TILES_H + 8 }, 8, realm.col_amber);
}

// Draws the map the game is on into view: the start map before he sets out, else the reach or the whole land as `size` says
// (data/map.mjs). loaded: the page's files (realm, walk art, tile set, map file, map art).
export function map_draw(view, loaded, g, size) {
  const realm = loaded.realm;
  mapland_bind(land, loaded);
  mapland_dark_fill(view, land, VIEW_RECT);
  if (g.phase === PHASE_START) { start_draw(view, realm, g); return; }
  if (size === MAP_SIZE_WHOLE) window_whole(g.cell); else window_reach(g);
  mapland_draw(view, g, land, win);
  flag_draw(view, loaded, g);
  if (size === MAP_SIZE_WHOLE) square_draw(view, realm, g); else pawn_draw(view, realm, g, loaded.art);
}
