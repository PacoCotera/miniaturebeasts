// The land of the map at a size, drawn a place at a time into the view (docs/map.md, 'How the map is drawn'). Each pixel answers one
// question of the tile under it:
//   any tile of a place he has been in, or a seen   the picture's pixel, from map.bin at the window's level (a walked place shows
//   tile (the veil's own lifted bit: a Call's reach) whole, as the reference's map does; the lifted bits alone drew a thin trail);
//     a seen tile within the edge's width of one      its pixel through the tile set's `fade` table: the soft seen edge, of a width
//     that is not seen                                that depends on the size (MAPFILE_EDGE);
//   not seen, in a told place                       the land's 1 px picture through the tile set's `told` table (render/mapanswer.mjs);
//   anything else (no place, not told, off the land) the map's dark: the ink with the night's dots, as the peek's fog.
// Only one place's picture is unpacked at a time (the record's own 6,048 bytes). Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_SCALE, MAPFILE_EDGE } from '../data/mapfile.mjs';
import { answer_new, answer_bind, answer_dark, answer_survey, answer_near_unseen } from './mapanswer.mjs';
import { known_tile_seen } from '../state/map-known.mjs';
import { known_signs, known_place_read } from '../state/map-signs.mjs';
import { SIGN_TRACKS, MAPTROD_ROOM } from '../data/map.mjs';

const TRACKS_DOT = 3;     // the tracks' two dots, a side
const TRACKS_GAP = 2;
const TRACKS_INSET = 4;
const PIC_BYTES = MAPFILE_TILES_W * MAPFILE_SCALE[0] * MAPFILE_TILES_H * MAPFILE_SCALE[0];   // a place at the largest level: 72 x 84

// The record the land is drawn from, made once: the one place's picture unpacked, what a draw is bound to (mapland_bind), and the place
// being drawn, `spot`: its rectangle in the view (a corner that may lie off the view, and its size), the level, the pixels a tile and the
// realm cell (-1 off the land).
export function mapland_new() {
  return {
    pic: new Uint8Array(PIC_BYTES), map: null, unpack: null, ans: answer_new(),
    signs: null,
    spot: { x: 0, y: 0, w: 0, h: 0, level: 0, scale: 0, cell: -1 },
  };
}

// Binds the record to what is drawn from, the page's files: the map file's record and the function that unpacks one place of it
// (store/mapfile.mjs, handed in because render does not import store), the tile set and the realm.
export function mapland_bind(land, loaded) {
  land.map = loaded.map;
  land.unpack = loaded.map_place;
  answer_bind(land.ans, loaded);
}

// The rectangle `rect` ({ x, y, w, h }) of the view (clipped to it) in the map's dark.
export function mapland_dark_fill(view, land, rect) {
  for (let j = Math.max(0, rect.y); j < Math.min(VIEW_H, rect.y + rect.h); j++) {
    for (let i = Math.max(0, rect.x); i < Math.min(VIEW_W, rect.x + rect.w); i++) view[j * VIEW_W + i] = answer_dark(land.ans, i, j);
  }
}

// A scale x scale square of the view at (x, y), clipped to it, one colour.
function square_fill(view, x, y, scale, colour) {
  for (let j = Math.max(0, y); j < Math.min(VIEW_H, y + scale); j++) {
    for (let i = Math.max(0, x); i < Math.min(VIEW_W, x + scale); i++) view[j * VIEW_W + i] = colour;
  }
}

// The tile (tx, ty) of the place being drawn, a square of the view clipped to it, from the picture of the place unpacked in land.pic;
// through `shade` (a 256 table) when it is given, as the soft seen edge is, else as it is.
function square_copy(view, land, tx, ty, shade) {
  const spot = land.spot;
  const scale = spot.scale;
  const x = spot.x + tx * scale;
  const y = spot.y + ty * scale;
  for (let j = Math.max(0, y); j < Math.min(VIEW_H, y + scale); j++) {
    for (let i = Math.max(0, x); i < Math.min(VIEW_W, x + scale); i++) {
      const colour = land.pic[(ty * scale + j - y) * spot.w + tx * scale + i - x];
      view[j * VIEW_W + i] = shade === null ? colour : shade[colour];
    }
  }
}

// Is the place being drawn a told place whose picture at its level is now unpacked in land.pic?
function place_unpacked(land) {
  const spot = land.spot;
  if (spot.cell < 0 || land.map.ok !== 1 || land.map.told[spot.cell] !== 1) return false;
  return land.unpack(land.map, spot.level, spot.cell, land.pic) === 1;
}

// The place being drawn (land.spot): where it is not told or has no picture it is the dark.
function place_draw(view, game, land) {
  const spot = land.spot;
  if (spot.x >= VIEW_W || spot.y >= VIEW_H || spot.x + spot.w <= 0 || spot.y + spot.h <= 0) return;
  if (!place_unpacked(land)) { mapland_dark_fill(view, land, spot); return; }
  const width = MAPFILE_EDGE[spot.level];
  const read = known_place_read(game, land.signs, spot.cell);
  const cx = (spot.cell % MAPFILE_CELLS_W) * MAPFILE_TILES_W;
  const cy = ((spot.cell / MAPFILE_CELLS_W) | 0) * MAPFILE_TILES_H;
  for (let ty = 0; ty < MAPFILE_TILES_H; ty++) {
    for (let tx = 0; tx < MAPFILE_TILES_W; tx++) {
      if (known_tile_seen(game, cx + tx, cy + ty) === 0) {
        square_fill(view, spot.x + tx * spot.scale, spot.y + ty * spot.scale, spot.scale, answer_survey(land.ans, cx + tx, cy + ty, read));
      } else {
        square_copy(view, land, tx, ty, answer_near_unseen(known_tile_seen, game, cx + tx, cy + ty, width) === 1 ? land.ans.fade : null);
      }
    }
  }
}

// Where the Probe read tracks in a place he has not walked: a pair of 3 x 3 dots in the corner of the place's rectangle.
function tracks_mark(view, land) {
  const spot = land.spot;
  const x = spot.x + spot.w - TRACKS_INSET - 2 * TRACKS_DOT - TRACKS_GAP;
  const y = spot.y + TRACKS_INSET;
  square_fill(view, x, y + TRACKS_DOT, TRACKS_DOT, MAPTROD_ROOM);
  square_fill(view, x + TRACKS_DOT + TRACKS_GAP, y, TRACKS_DOT, MAPTROD_ROOM);
}

// The realm cell of place (i, j) of the window, -1 where it lies off the land.
function window_cell(win, i, j) {
  const col = win.col + i;
  const row = win.row + j;
  return col >= 0 && row >= 0 && col < MAPFILE_CELLS_W && row < MAPFILE_CELLS_H ? row * MAPFILE_CELLS_W + col : -1;
}

// Draws the window of places into the view: win = { level, x, y, col, row, cols, rows }, the places `cols` across and `rows` down from
// place (col, row) of the land (a place off the land is the dark), the first one's corner at (x, y) of the view (either may be negative:
// the land scrolls).
export function mapland_draw(view, game, land, win) {
  const spot = land.spot;
  spot.level = win.level;
  spot.scale = MAPFILE_SCALE[win.level];
  spot.w = MAPFILE_TILES_W * spot.scale;
  spot.h = MAPFILE_TILES_H * spot.scale;
  land.signs = known_signs(game);
  for (let j = 0; j < win.rows; j++) {
    for (let i = 0; i < win.cols; i++) {
      spot.cell = window_cell(win, i, j);
      spot.x = win.x + i * spot.w;
      spot.y = win.y + j * spot.h;
      place_draw(view, game, land);
      if (spot.cell >= 0 && known_place_read(game, land.signs, spot.cell) === 1 && (land.signs[spot.cell] & SIGN_TRACKS) !== 0) tracks_mark(view, land);
    }
  }
}
