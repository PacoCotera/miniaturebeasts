// The maps, drawn into the one VIEW_W x VIEW_H view picture of palette numbers (docs/map.md): the start map (the whole land, the cursor on
// the places a first start offers), the reach view (the square of places the Probe reaches, set-out and menu) and the whole land (the
// menu's Map after Call). The land itself is render/mapland.mjs's (seen over told over dark); this file chooses the window and lays the
// marks: the flag, and him. Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H, PAWN_SIZE, DIR_UP, DIR_LEFT, DIR_RIGHT } from '../data/walk.mjs';
import { MAP_SIZE_WHOLE, MAPMARK_FLAG, MAPMARK_CLEAR } from '../data/map.mjs';
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_SCALE, MAPFILE_LEVELS } from '../data/mapfile.mjs';
import { PHASE_START } from '../data/expedition.mjs';
import { pic_of, blit_raw } from './blit.mjs';
import { mapland_new, mapland_bind, mapland_dark_fill, mapland_draw } from './mapland.mjs';

const WHOLE_LEVEL = MAPFILE_LEVELS - 1;                 // the level that holds the whole land: one pixel a tile
const LAND_H = MAPFILE_CELLS_H * MAPFILE_TILES_H;       // the whole land's height in pixels at that level
const HIM_SIDE = 8;                                      // him on the whole land: a square this wide, in the frame's colours
const VIEW_RECT = { x: 0, y: 0, w: VIEW_W, h: VIEW_H };
const land = mapland_new();
const win = { level: 0, x: 0, y: 0, col: 0, row: 0, cols: 0, rows: 0 };   // the window being drawn

// The rectangle `rect` ({ x, y, w, h }) of the view, clipped to it, in one colour.
function rect_fill(view, rect, colour) {
  for (let j = Math.max(0, rect.y); j < Math.min(VIEW_H, rect.y + rect.h); j++) {
    for (let i = Math.max(0, rect.x); i < Math.min(VIEW_W, rect.x + rect.w); i++) view[j * VIEW_W + i] = colour;
  }
}

// A 2 px frame round the rectangle.
function frame_draw(view, rect, colour) {
  rect_fill(view, { x: rect.x, y: rect.y, w: rect.w, h: 2 }, colour);
  rect_fill(view, { x: rect.x, y: rect.y + rect.h - 2, w: rect.w, h: 2 }, colour);
  rect_fill(view, { x: rect.x, y: rect.y, w: 2, h: rect.h }, colour);
  rect_fill(view, { x: rect.x + rect.w - 2, y: rect.y, w: 2, h: rect.h }, colour);
}

// One 2 px frame of corner marks (arm length arm), inside the rectangle: the page's orange brackets.
function brackets_draw(view, rect, arm, colour) {
  const right = rect.x + rect.w - arm;
  const bottom = rect.y + rect.h - arm;
  rect_fill(view, { x: rect.x, y: rect.y, w: arm, h: 2 }, colour); rect_fill(view, { x: rect.x, y: rect.y, w: 2, h: arm }, colour);
  rect_fill(view, { x: right, y: rect.y, w: arm, h: 2 }, colour);
  rect_fill(view, { x: rect.x + rect.w - 2, y: rect.y, w: 2, h: arm }, colour);
  rect_fill(view, { x: rect.x, y: rect.y + rect.h - 2, w: arm, h: 2 }, colour);
  rect_fill(view, { x: rect.x, y: bottom, w: 2, h: arm }, colour);
  rect_fill(view, { x: right, y: rect.y + rect.h - 2, w: arm, h: 2 }, colour);
  rect_fill(view, { x: rect.x + rect.w - 2, y: bottom, w: 2, h: arm }, colour);
}

// The level the reach is shown at: the largest whose square of side x side places fits the view (3 px a tile for the 5 x 5 places of the
// Probe's first tier, 2 for the 9 x 9 of the second), else the whole land's.
export function map_reach_level(side) {
  for (let level = 0; level < WHOLE_LEVEL; level++) {
    if (side * MAPFILE_TILES_W * MAPFILE_SCALE[level] <= VIEW_W && side * MAPFILE_TILES_H * MAPFILE_SCALE[level] <= VIEW_H) return level;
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
function window_reach(game) {
  const range = game.range;
  const side = 2 * range + 1;
  const flag = game.start_cell;
  win.level = map_reach_level(side);
  win.cols = side;
  win.rows = side;
  win.col = flag % MAPFILE_CELLS_W - range;
  win.row = ((flag / MAPFILE_CELLS_W) | 0) - range;
  win.x = (VIEW_W - side * MAPFILE_TILES_W * MAPFILE_SCALE[win.level]) >> 1;
  win.y = (VIEW_H - side * MAPFILE_TILES_H * MAPFILE_SCALE[win.level]) >> 1;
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
  const width = art.w[which];
  const height = art.h[which];
  const pixels = art.pixels[which];
  for (let j = Math.max(0, -y); j < Math.min(height, VIEW_H - y); j++) {
    for (let i = Math.max(0, -x); i < Math.min(width, VIEW_W - x); i++) {
      if (pixels[j * width + i] !== MAPMARK_CLEAR) view[(y + j) * VIEW_W + x + i] = pixels[j * width + i];
    }
  }
}

// The flag, centred on the tile of the flag's place where he set out (the place file's spawn point).
function flag_draw(view, loaded, game) {
  const cell = game.start_cell;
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
function pawn_draw(view, realm, game, art) {
  const scale = MAPFILE_SCALE[win.level];
  const width = MAPFILE_TILES_W * scale;
  const height = MAPFILE_TILES_H * scale;
  const x = place_x(game.cell);
  const y = place_y(game.cell);
  const pawn = art.pawn[pawn_index(game.last_dir)];
  const left = x + ((width - PAWN_SIZE) >> 1);
  const top = y + ((height - PAWN_SIZE) >> 1);
  blit_raw(view, left, top, pic_of(pawn, PAWN_SIZE, PAWN_SIZE, game.last_dir === DIR_RIGHT), null);
  brackets_draw(view, { x, y, w: width, h: height }, 9, realm.col_orange);
}

// Him at the whole-land size: a small square in the frame's colours, in the middle of his place.
function square_draw(view, realm, game) {
  const x = place_x(game.cell) + ((MAPFILE_TILES_W - HIM_SIDE) >> 1);
  const y = place_y(game.cell) + ((MAPFILE_TILES_H - HIM_SIDE) >> 1);
  rect_fill(view, { x, y, w: HIM_SIDE, h: HIM_SIDE }, realm.col_orange);
  rect_fill(view, { x: x + 2, y: y + 2, w: HIM_SIDE - 4, h: HIM_SIDE - 4 }, realm.col_cream);
}

// The start map: the whole land scrolled to the cursor's place, the lights as amber corner marks round their places, the cursor's place in
// an orange frame.
function start_draw(view, realm, game) {
  window_whole(game.cursor);
  mapland_draw(view, game, land, win);
  for (let i = 0; i < realm.start_n; i++) {
    const cell = realm.start_cell[i];
    brackets_draw(view, { x: place_x(cell), y: place_y(cell), w: MAPFILE_TILES_W, h: MAPFILE_TILES_H }, 6, realm.col_amber);
  }
  const x = place_x(game.cursor);
  const y = place_y(game.cursor);
  frame_draw(view, { x, y, w: MAPFILE_TILES_W, h: MAPFILE_TILES_H }, realm.col_orange);
  brackets_draw(view, { x: x - 4, y: y - 4, w: MAPFILE_TILES_W + 8, h: MAPFILE_TILES_H + 8 }, 8, realm.col_amber);
}

// Draws the map the game is on into view: the start map before he sets out, else the reach or the whole land as `size` says
// (data/map.mjs). loaded: the page's files (realm, walk art, tile set, map file, map art).
export function map_draw(view, loaded, game, size) {
  const realm = loaded.realm;
  mapland_bind(land, loaded);
  mapland_dark_fill(view, land, VIEW_RECT);
  if (game.phase === PHASE_START) { start_draw(view, realm, game); return; }
  if (size === MAP_SIZE_WHOLE) window_whole(game.cell); else window_reach(game);
  mapland_draw(view, game, land, win);
  flag_draw(view, loaded, game);
  if (size === MAP_SIZE_WHOLE) square_draw(view, realm, game); else pawn_draw(view, realm, game, loaded.art);
}
