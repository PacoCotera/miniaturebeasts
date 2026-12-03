// The land of the map at a size, drawn a place at a time into the view (docs/map.md, 'How the map is drawn'). Each pixel answers one
// question of the tile under it:
//   any tile of a place he has been in, or a seen tile  the picture's pixel, from map.bin at the window's level (a walked place shows whole, as the
//   (the veil's own lifted bit: a Call's reach)         reference's map does; the lifted bits alone drew a thin trail he could not read);
//   not seen, in a told place                           the survey's block through the tile set's `veil` table, the block's borders
//                                                       roughened by the hash of docs/map.md;
//   anything else (no place, not told, off the land)    the map's dark: the ink with the night's dots, as the peek's fog.
// Only one place's picture is unpacked at a time (the record's own 6,048 bytes). Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H, BAYER4 } from '../data/walk.mjs';
import {
  MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_SCALE, MAPFILE_SURVEY_SIDE, MAPFILE_SURVEY_N,
  MAPFILE_BLOCK_W, MAPFILE_BLOCK_H,
} from '../data/mapfile.mjs';
import { readmap_seen, readmap_entered } from '../state/read-map.mjs';

const LAND_TILES_W = MAPFILE_CELLS_W * MAPFILE_TILES_W;   // the whole land in tiles
const LAND_TILES_H = MAPFILE_CELLS_H * MAPFILE_TILES_H;
const PIC_BYTES = MAPFILE_TILES_W * MAPFILE_SCALE[0] * MAPFILE_TILES_H * MAPFILE_SCALE[0];   // a place at the largest level: 72 x 84

// The record the land is drawn from, made once: the one place's picture unpacked, what a draw is bound to (mapland_bind), and the place
// being drawn, `spot`: its rectangle in the view (a corner that may lie off the view, and its size), the level, the pixels a tile and the
// realm cell (-1 off the land).
export function mapland_new() {
  return {
    pic: new Uint8Array(PIC_BYTES), map: null, unpack: null, veil: null, ink: 0, night: 0,
    spot: { x: 0, y: 0, w: 0, h: 0, level: 0, scale: 0, cell: -1 },
  };
}

// The light table named `name` of the tile set (a 256 byte map of palette numbers), or null.
function table_find(set, name) {
  for (let i = 0; i < set.light.length; i++) if (set.light[i].name === name) return set.light[i].map;
  return null;
}

// Binds the record to what is drawn from, the page's files: the map file's record and the function that unpacks one place of it
// (store/mapfile.mjs, handed in because render does not import store), the tile set (its `veil` table) and the realm (the dark's colours).
export function mapland_bind(land, loaded) {
  land.map = loaded.map;
  land.unpack = loaded.map_place;
  land.veil = table_find(loaded.set, 'veil');
  land.ink = loaded.realm.col_ink;
  land.night = loaded.realm.col_night;
}

// The map's dark at view pixel (x, y): the ink with the night's dots on the 4 x 4 ordered-dither grid, as the peek's fog.
export function mapland_dark(land, x, y) {
  return BAYER4[(y & 3) * 4 + (x & 3)] < 3 ? land.night : land.ink;
}

// The rectangle `rect` ({ x, y, w, h }) of the view (clipped to it) in the map's dark.
export function mapland_dark_fill(view, land, rect) {
  for (let j = Math.max(0, rect.y); j < Math.min(VIEW_H, rect.y + rect.h); j++) {
    for (let i = Math.max(0, rect.x); i < Math.min(VIEW_W, rect.x + rect.w); i++) view[j * VIEW_W + i] = mapland_dark(land, i, j);
  }
}

// The hash of a tile pair that moves a survey block's border: whole numbers, `Math.imul` keeps them 32-bit as the desk's spec has them.
function border_hash(a, b, k) {
  return (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(k, 83492791)) & 0xffff;
}

// The realm cell that tile (x, y) of the whole land lies in.
function cell_of_tile(x, y) {
  return ((y / MAPFILE_TILES_H) | 0) * MAPFILE_CELLS_W + ((x / MAPFILE_TILES_W) | 0);
}

// The survey's colour of tile (x, y) of the whole land, through the veil table. The tile takes the block under the tile one step off it, by
// the hash of its 2 x 2 tile pair, held inside the land; a neighbour in a place that is not told gives no block: the tile keeps its own.
function survey_colour(land, x, y) {
  const map = land.map;
  const jx = border_hash(x >> 1, y >> 1, 1) % 3 - 1;
  const jy = border_hash(x >> 1, y >> 1, 2) % 3 - 1;
  let sx = Math.min(LAND_TILES_W - 1, Math.max(0, x + jx));
  let sy = Math.min(LAND_TILES_H - 1, Math.max(0, y + jy));
  if (map.told[cell_of_tile(sx, sy)] === 0) { sx = x; sy = y; }
  const block = (((sy % MAPFILE_TILES_H) / MAPFILE_BLOCK_H) | 0) * MAPFILE_SURVEY_SIDE + (((sx % MAPFILE_TILES_W) / MAPFILE_BLOCK_W) | 0);
  return land.veil[map.survey[cell_of_tile(sx, sy) * MAPFILE_SURVEY_N + block]];
}

// A scale x scale square of the view at (x, y), clipped to it, one colour.
function square_fill(view, x, y, scale, colour) {
  for (let j = Math.max(0, y); j < Math.min(VIEW_H, y + scale); j++) {
    for (let i = Math.max(0, x); i < Math.min(VIEW_W, x + scale); i++) view[j * VIEW_W + i] = colour;
  }
}

// The tile (tx, ty) of the place being drawn, a square of the view clipped to it, from the picture of the place unpacked in land.pic.
function square_copy(view, land, tx, ty) {
  const spot = land.spot;
  const scale = spot.scale;
  const x = spot.x + tx * scale;
  const y = spot.y + ty * scale;
  for (let j = Math.max(0, y); j < Math.min(VIEW_H, y + scale); j++) {
    for (let i = Math.max(0, x); i < Math.min(VIEW_W, x + scale); i++) {
      view[j * VIEW_W + i] = land.pic[(ty * scale + j - y) * spot.w + tx * scale + i - x];
    }
  }
}

// Is the place being drawn a told place whose picture at its level is now unpacked in land.pic?
function place_unpacked(land) {
  const spot = land.spot;
  return spot.cell >= 0 && land.map.ok === 1 && land.map.told[spot.cell] === 1 && land.unpack(land.map, spot.level, spot.cell, land.pic) === 1;
}

// The place being drawn (land.spot): where it is not told or has no picture it is the dark.
function place_draw(view, g, land) {
  const spot = land.spot;
  if (spot.x >= VIEW_W || spot.y >= VIEW_H || spot.x + spot.w <= 0 || spot.y + spot.h <= 0) return;
  if (!place_unpacked(land)) { mapland_dark_fill(view, land, spot); return; }
  const seen = readmap_seen(g, spot.cell);
  const been = readmap_entered(g, spot.cell) === 1;
  const cx = (spot.cell % MAPFILE_CELLS_W) * MAPFILE_TILES_W;
  const cy = ((spot.cell / MAPFILE_CELLS_W) | 0) * MAPFILE_TILES_H;
  for (let ty = 0; ty < MAPFILE_TILES_H; ty++) {
    for (let tx = 0; tx < MAPFILE_TILES_W; tx++) {
      if (been || ((seen[ty] >>> tx) & 1) === 1) square_copy(view, land, tx, ty);
      else square_fill(view, spot.x + tx * spot.scale, spot.y + ty * spot.scale, spot.scale, survey_colour(land, cx + tx, cy + ty));
    }
  }
}

// The realm cell of place (i, j) of the window, -1 where it lies off the land.
function window_cell(win, i, j) {
  const c = win.col + i;
  const r = win.row + j;
  return c >= 0 && r >= 0 && c < MAPFILE_CELLS_W && r < MAPFILE_CELLS_H ? r * MAPFILE_CELLS_W + c : -1;
}

// Draws the window of places into the view: win = { level, x, y, col, row, cols, rows }, the places `cols` across and `rows` down from
// place (col, row) of the land (a place off the land is the dark), the first one's corner at (x, y) of the view (either may be negative:
// the land scrolls).
export function mapland_draw(view, g, land, win) {
  const spot = land.spot;
  spot.level = win.level;
  spot.scale = MAPFILE_SCALE[win.level];
  spot.w = MAPFILE_TILES_W * spot.scale;
  spot.h = MAPFILE_TILES_H * spot.scale;
  for (let j = 0; j < win.rows; j++) {
    for (let i = 0; i < win.cols; i++) {
      spot.cell = window_cell(win, i, j);
      spot.x = win.x + i * spot.w;
      spot.y = win.y + j * spot.h;
      place_draw(view, g, land);
    }
  }
}
