// What the map answers for a tile that is not drawn from a picture, shared by the land of the map (render/mapland.mjs) and by look around
// (render/peek.mjs) so the two cannot differ (docs/map.md, 'How the map is drawn'):
//   a tile not seen, in a told place                the land's own 1 px picture of the tile through the tile set's `told` table: the
//                                                   place's roads, rivers and rock show before he walks, dimmer than the land he has seen;
//   anything else (no place, not told, off the land) the map's dark: the ink with the night's dots, as the peek's fog;
//   a seen tile near one that is not                the soft seen edge: the tile's own colour through the tile set's `fade` table.
// Tiles are named by their place in the whole land: x across, y down. Our own blitter, no LVGL call. Whole numbers only.
import { BAYER4 } from '../data/walk.mjs';
import {
  MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_LEVELS,
} from '../data/mapfile.mjs';

const LAND_TILES_W = MAPFILE_CELLS_W * MAPFILE_TILES_W;   // the whole land in tiles
const LAND_TILES_H = MAPFILE_CELLS_H * MAPFILE_TILES_H;
const TOLD_LEVEL = MAPFILE_LEVELS - 1;                    // the map file's level of one pixel a tile: each pixel is the answer for its tile

// The record the answers are given from, made once: the map file's record and its reader of one place's picture, the tile set's `told`
// and `fade` tables, the realm's two colours of the dark, and the 1 px picture of the place last asked (`pic` of place `pic_cell`, `pic_ok`
// 0 when the file has none for it).
export function answer_new() {
  return {
    map: null, unpack: null, told: null, fade: null, ink: 0, night: 0,
    pic: new Uint8Array(MAPFILE_TILES_W * MAPFILE_TILES_H), pic_cell: -1, pic_ok: 0,
  };
}

// Binds the record to the page's files: the map file's record and the function that unpacks a place of it (store/mapfile.mjs, handed in
// because render does not import store), the tile set (its `told` and `fade` tables) and the realm (the dark).
export function answer_bind(answer, loaded) {
  answer.map = loaded.map;
  answer.unpack = loaded.map_place;
  answer.told = loaded.set.told;
  answer.fade = loaded.set.fade;
  answer.ink = loaded.realm.col_ink;
  answer.night = loaded.realm.col_night;
  answer.pic_cell = -1;
}

// The map's dark at view pixel (x, y): the ink with the night's dots on the 4 x 4 ordered-dither grid, as the peek's fog.
export function answer_dark(answer, x, y) {
  return BAYER4[(y & 3) * 4 + (x & 3)] < 3 ? answer.night : answer.ink;
}

// The realm cell that tile (x, y) of the whole land lies in, or -1 off the land.
export function answer_cell(x, y) {
  if (x < 0 || y < 0 || x >= LAND_TILES_W || y >= LAND_TILES_H) return -1;
  return ((y / MAPFILE_TILES_H) | 0) * MAPFILE_CELLS_W + ((x / MAPFILE_TILES_W) | 0);
}

// Does the map file tell the place of realm cell `cell`? A seed with no map file tells none.
export function answer_told(answer, cell) {
  return cell >= 0 && answer.map.ok === 1 && answer.map.told[cell] === 1 ? 1 : 0;
}

// The colour of tile (x, y), a tile of a told place, that is not seen: the pixel of the land's own 1 px picture of the place, through the
// `told` table (the dimmer the land he has not walked is the table's, not a second dimming here). The place's picture is unpacked once and
// kept while its tiles are asked in turn; a place the file has no picture for gives the map's dark.
// `read` is 1 for a place the Probe read but he has not walked (state/map-signs.mjs known_place_read): its tiles go through the `fade` table,
// one step lighter than the told ones.
export function answer_survey(answer, x, y, read) {
  const cell = answer_cell(x, y);
  if (cell !== answer.pic_cell) {
    answer.pic_ok = answer.unpack(answer.map, TOLD_LEVEL, cell, answer.pic);
    answer.pic_cell = cell;
  }
  if (answer.pic_ok === 0) return answer_dark(answer, x, y);
  const colour = answer.pic[(y % MAPFILE_TILES_H) * MAPFILE_TILES_W + (x % MAPFILE_TILES_W)];
  return read === 1 ? answer.fade[colour] : answer.told[colour];
}

// Is tile (x, y) within `width` tiles of one that is not seen (the square distance: either way counts)? seen(owner, x, y) says whether a
// tile of the land is seen: the map's draws and look around's differ in what they call seen. A tile off the land counts as not seen.
export function answer_near_unseen(seen, owner, x, y, width) {
  for (let dy = -width; dy <= width; dy++) {
    for (let dx = -width; dx <= width; dx++) {
      if (seen(owner, x + dx, y + dy) === 0) return 1;
    }
  }
  return 0;
}
