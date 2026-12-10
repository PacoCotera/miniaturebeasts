// The Station's map pane: the Companion's own map, drawn bigger for the map room (docs/map.md, 'The Station's map room'). It is the one
// map drawer (render/map.mjs) looking through a window at the land of the docked save, 14 x 9 places at 2 px a tile in a picture of
// MAPPANE_W x MAPPANE_H palette numbers; the drawer's view is smaller than that, so the pane is drawn a view at a time. The room draws no
// weather (at home the save holds the last expedition's storm, not the next one's), puts his own marks on top of the game's, hides the
// Loikas in the places the way to the target runs through, and draws the trodden line in its own colour. What it adds to the Companion's
// map is the outline round the land seen since the Station last docked. Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H, PLACE_MAX_H } from '../data/walk.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_SCALE } from '../data/mapfile.mjs';
import {
  MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAP_SHOW, LAYER_TRAIL, MAPTROD_ROOM, MAPPIECE_MARK_20, MAPPIECE_MARK_40, MAPMARK_CLEAR, MARK_SHAPES,
} from '../data/map.mjs';
import { COLOUR_CREAM } from '../data/hold.mjs';
import { target_place } from '../state/map-target.mjs';
import { map_way_places } from '../state/map-way.mjs';
import { way_line_new } from '../state/map-way-line.mjs';
import { known_tile_seen, known_place_trodden } from '../state/map-known.mjs';
import { map_window_draw, map_whole_top } from './map.mjs';

export const MAPPANE_LEVEL = 1;      // 2 px a tile: the second level map.bin carries
export const MAPPANE_LEVEL_WHOLE = 2;   // 1 px a tile: Call's whole land, as the Companion's whole-land view
export const MAPPANE_COLS = 14;
export const MAPPANE_ROWS = 9;
export const MAPPANE_W = MAPPANE_COLS * MAPFILE_TILES_W * MAPFILE_SCALE[MAPPANE_LEVEL];   // 672
export const MAPPANE_H = MAPPANE_ROWS * MAPFILE_TILES_H * MAPFILE_SCALE[MAPPANE_LEVEL];   // 504
// How far apart the views are laid: whole multiples of the dark's 4 x 4 dots, so the pieces of the pane meet with no seam.
const STEP_X = 448;
const STEP_Y = 532;
// The whole land is taller than the pane, so it scrolls as the Companion's does: map_whole_top, told what the view's foot leaves free.
const WHOLE_FOOT = VIEW_H - MAPPANE_H;
const SEEN_ALL = (2 ** MAPFILE_TILES_W) - 1;   // a place he has been in: every tile of its rows

// The picture, the view it is drawn through and what the draw is made from, made once.
export function mappane_new() {
  return {
    pixels: new Uint8Array(MAPPANE_W * MAPPANE_H), view: new Uint8Array(VIEW_W * VIEW_H),
    way: new Int16Array(MAP_CELLS), line: way_line_new(), hide: new Uint8Array(MAP_CELLS), ink: 0,
    win: { level: 0, scale: 0, col: 0, row: 0, cols: 0, rows: 0, x: 0, y: 0 },
    ask: {
      size: MAP_SIZE_REACH, cursor: -1, layers: MAP_SHOW[0] | LAYER_TRAIL, way: null, way_n: 0, line: null,
      no_weather: 1, no_reach_square: 1, own_on_top: 1, own_scale: 1, trod_colour: MAPTROD_ROOM, hide_loikas: null,
    },
  };
}

// The record of what the land shows now, the rows of every place's seen bits (a place he has been in whole): what the Station keeps at the
// dock to outline what the next expedition adds. 40,960 bytes.
export function mappane_seen_new() {
  return new Uint32Array(MAP_CELLS * PLACE_MAX_H);
}

// Takes what `game` shows into `seen` (mappane_seen_new's).
export function mappane_seen_take(game, seen) {
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const place = game.place[cell];
    for (let row = 0; row < PLACE_MAX_H; row++) seen[cell * PLACE_MAX_H + row] = place.entered === 1 ? SEEN_ALL : place.seen[row];
  }
}

// What this trip walked: the places with a trodden line (the line is the expedition's, cleared at a set-out), and how many of them he had
// not been in at the last dock (`seen`, mappane_seen_take's record; null: none kept, and then `fresh` is -1).
export function mappane_trip(game, seen) {
  let walked = 0;
  let fresh = 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    if (known_place_trodden(game, cell) === 0) continue;
    walked++;
    let been = seen !== null;
    for (let row = 0; been && row < PLACE_MAX_H; row++) been = seen[cell * PLACE_MAX_H + row] === SEEN_ALL;
    if (seen !== null && !been) fresh++;
  }
  return { walked, fresh: seen === null ? -1 : fresh };
}

// Was tile (x, y) of the whole land seen in the record `seen`?
function seen_before(seen, x, y) {
  const cell = ((y / MAPFILE_TILES_H) | 0) * MAPFILE_CELLS_W + ((x / MAPFILE_TILES_W) | 0);
  return (seen[cell * PLACE_MAX_H + (y % MAPFILE_TILES_H)] >>> (x % MAPFILE_TILES_W)) & 1;
}

// The way from the place `from` to the target and the places it runs through (the Loikas stand hidden in them), as the Companion's.
function way_take(pane, game, from) {
  const target = target_place(game);
  pane.hide.fill(0);
  pane.ask.way = pane.way;
  pane.ask.line = pane.line;
  pane.ask.way_n = target >= 0 && from >= 0 ? map_way_places(game, from, target, pane.way, pane.line) : 0;
  for (let i = 0; i < pane.ask.way_n; i++) pane.hide[pane.way[i]] = 1;
  pane.ask.hide_loikas = pane.hide;
}

// The window's pieces: the view at (ox, oy) of the pane copied into it.
function view_copy(pane, ox, oy) {
  for (let y = 0; y < Math.min(VIEW_H, MAPPANE_H - oy); y++) {
    for (let x = 0; x < Math.min(VIEW_W, MAPPANE_W - ox); x++) pane.pixels[(oy + y) * MAPPANE_W + ox + x] = pane.view[y * VIEW_W + x];
  }
}

// The window the pane looks through: at the home level 14 x 9 places from (room.col, room.row) fill it; at the whole land's level all the
// places are in it, centred across and scrolled down so the cursor's place (the place the way starts at, with no cursor) stays in view.
// win.x, win.y: where the first place's corner is in the pane.
function window_set(pane, room) {
  const win = pane.win;
  win.level = room.level;
  win.scale = MAPFILE_SCALE[room.level];
  if (room.level === MAPPANE_LEVEL_WHOLE) {
    win.col = 0;
    win.row = 0;
    win.cols = MAPFILE_CELLS_W;
    win.rows = MAPFILE_CELLS_H;
    win.x = (MAPPANE_W - MAPFILE_CELLS_W * MAPFILE_TILES_W * win.scale) >> 1;
    win.y = -map_whole_top(room.cursor >= 0 ? room.cursor : room.from, WHOLE_FOOT);
  } else {
    win.col = room.col;
    win.row = room.row;
    win.cols = MAPPANE_COLS;
    win.rows = MAPPANE_ROWS;
    win.x = 0;
    win.y = 0;
  }
}

// Draws the land of the window into pane.pixels, a view at a time.
function land_draw(pane, loaded, game) {
  const win = pane.win;
  for (let oy = 0; oy < MAPPANE_H; oy += STEP_Y) {
    for (let ox = 0; ox < MAPPANE_W; ox += STEP_X) {
      const span = { level: win.level, col: win.col, row: win.row, cols: win.cols, rows: win.rows, x: win.x - ox, y: win.y - oy };
      map_window_draw(pane.view, loaded, game, pane.ask, span);
      view_copy(pane, ox, oy);
    }
  }
}

// A pixel of the pane, clipped to it.
function pixel_put(pane, x, y, colour) {
  if (x >= 0 && y >= 0 && x < MAPPANE_W && y < MAPPANE_H) pane.pixels[y * MAPPANE_W + x] = colour;
}

// The line along the sides of a tile (at.x, at.y of the land, at.px, at.py in the pane) that face land not new, `out` pixels outside it:
// 0 is the cream line on the tile itself, 1 the dark row of pixels beyond it. is_new says whether a tile of the land is new.
function tile_edges(pane, at, is_new, out) {
  const { x, y, px, py } = at;
  const scale = pane.win.scale;
  const colour = out === 0 ? COLOUR_CREAM : pane.ink;
  if (!is_new(x, y - 1)) for (let i = -out; i < scale + out; i++) pixel_put(pane, px + i, py - out, colour);
  if (!is_new(x, y + 1)) for (let i = -out; i < scale + out; i++) pixel_put(pane, px + i, py + scale - 1 + out, colour);
  if (!is_new(x - 1, y)) for (let j = -out; j < scale + out; j++) pixel_put(pane, px - out, py + j, colour);
  if (!is_new(x + 1, y)) for (let j = -out; j < scale + out; j++) pixel_put(pane, px + scale - 1 + out, py + j, colour);
}

// Is the tile's corner (at.px, at.py) in the pane?
function in_pane(at) {
  return at.px >= 0 && at.py >= 0 && at.px < MAPPANE_W && at.py < MAPPANE_H;
}

// The outline of the land seen since `before`: along the edge of each tile new now whose neighbour is not new, a 1 px cream line, and a
// dark pixel outside it so it holds on bright grass. The dark pixels go first, so a corner where two lines meet keeps its cream.
function outline_draw(pane, game, room) {
  const is_new = (x, y) => (known_tile_seen(game, x, y) === 1 && seen_before(room.before, x, y) === 0 ? 1 : 0);
  const win = pane.win;
  const at = { x: 0, y: 0, px: 0, py: 0 };
  for (const out of [1, 0]) {
    for (let ty = 0; ty < win.rows * MAPFILE_TILES_H; ty++) {
      for (let tx = 0; tx < win.cols * MAPFILE_TILES_W; tx++) {
        at.px = win.x + tx * win.scale;
        at.py = win.y + ty * win.scale;
        at.x = win.col * MAPFILE_TILES_W + tx;
        at.y = win.row * MAPFILE_TILES_H + ty;
        if (in_pane(at) && is_new(at.x, at.y) === 1) tile_edges(pane, at, is_new, out);
      }
    }
  }
}

// Draws the pane into pane.pixels. loaded: the page's files; game: the docked save's game. room: { level, col, row, cursor, from, before }:
// the level (MAPPANE_LEVEL, or MAPPANE_LEVEL_WHOLE for Call's whole land), at the home level the window's first place, the realm cell of
// the cursor (-1 for none), the place the way to the target starts at (the last start), and the record of what was seen at the last dock
// (mappane_seen_take's), or null to draw no outline.
export function mappane_draw(pane, loaded, game, room) {
  pane.ask.cursor = room.cursor;
  pane.ask.size = room.level === MAPPANE_LEVEL_WHOLE ? MAP_SIZE_WHOLE : MAP_SIZE_REACH;
  pane.ink = loaded.realm.col_ink;
  // his marks stand at 2x on the home level, where a place is 48 px wide; the whole land's place is 24 px, too small for them
  pane.ask.own_scale = room.level === MAPPANE_LEVEL_WHOLE ? 1 : 2;
  window_set(pane, room);
  way_take(pane, game, room.from);
  // the reach's square is the reach of the last set-out: drawn only while a target is set, and never for a save that has not set out
  pane.ask.no_reach_square = target_place(game) >= 0 && room.from >= 0 ? 0 : 1;
  land_draw(pane, loaded, game);
  if (room.before !== null) outline_draw(pane, game, room);
}

export const MARKROW_CELL = 48;   // the room around one 40 px piece in the row of shapes
// The face cuts a cell out as a window of the picture, and a window at source (0, 0) is the whole picture, so the cells start one pixel in.
export const MARKROW_EDGE = 1;
export const MARKROW_W = MARKROW_EDGE + MARK_SHAPES * MARKROW_CELL;
export const MARKLIST_CELL = 24;   // under them, the room round one 20 px piece, the one in front of a line of his marks' list
export const MARKROW_H = MARKROW_CELL + MARKLIST_CELL;

// The four shapes of his marks side by side, each the signed 40 px piece 1:1 in a cell of MARKROW_CELL after MARKROW_EDGE, and under them
// the four signed 20 px pieces in cells of MARKLIST_CELL (the list's), as palette numbers (MAPMARK_CLEAR where clear):
// the picture the row ✓ opens is made from. `art`: the map pieces (store/mapart.mjs).
export function markrow_draw(art) {
  const pixels = new Int16Array(MARKROW_W * MARKROW_H).fill(MAPMARK_CLEAR);
  // a piece centred in the cell of `cell` px at (x, y)
  const put = (piece, x, y, cell) => {
    const width = art.widths[piece];
    const height = art.heights[piece];
    const left = x + ((cell - width) >> 1);
    const top = y + ((cell - height) >> 1);
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) pixels[(top + j) * MARKROW_W + left + i] = art.pixels[piece][j * width + i];
    }
  };
  for (let shape = 0; shape < MARK_SHAPES; shape++) {
    put(MAPPIECE_MARK_40 + 2 * shape, MARKROW_EDGE + shape * MARKROW_CELL, 0, MARKROW_CELL);
    put(MAPPIECE_MARK_20 + 2 * shape, MARKROW_EDGE + shape * MARKLIST_CELL, MARKROW_CELL, MARKLIST_CELL);
  }
  return pixels;
}
