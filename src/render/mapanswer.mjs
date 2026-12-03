// What the map answers for a tile that is not drawn from a picture, shared by the land of the map (render/mapland.mjs) and by look around
// (render/peek.mjs) so the two cannot differ (docs/map.md, 'How the map is drawn'):
//   a tile not seen, in a told place                the survey's block through the tile set's `veil` then `dark` tables, the
//                                                   block's borders roughened by the hash of the pixel desk's spec;
//   anything else (no place, not told, off the land) the map's dark: the ink with the night's dots, as the peek's fog;
//   a seen tile near one that is not                the soft seen edge: the tile's own colour through the tile set's `fade` table.
// Tiles are named by their place in the whole land: x across, y down. Our own blitter, no LVGL call. Whole numbers only.
import { BAYER4 } from '../data/walk.mjs';
import {
  MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_SURVEY_SIDE, MAPFILE_SURVEY_N,
  MAPFILE_BLOCK_W, MAPFILE_BLOCK_H,
} from '../data/mapfile.mjs';

const LAND_TILES_W = MAPFILE_CELLS_W * MAPFILE_TILES_W;   // the whole land in tiles
const LAND_TILES_H = MAPFILE_CELLS_H * MAPFILE_TILES_H;

// The record the answers are given from, made once: the map file's record, the tile set's `veil`, `dark` and `fade` tables and the realm's
// two
// colours of the dark.
export function answer_new() {
  return { map: null, veil: null, dark: null, fade: null, ink: 0, night: 0 };
}

// Binds the record to the page's files: the map file's record, the tile set (its `veil`, `dark` and `fade` tables) and the realm (the
// dark).
export function answer_bind(answer, loaded) {
  answer.map = loaded.map;
  answer.veil = loaded.set.veil;
  answer.dark = loaded.set.dark;
  answer.fade = loaded.set.fade;
  answer.ink = loaded.realm.col_ink;
  answer.night = loaded.realm.col_night;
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

// The hash of a tile pair that moves a survey block's border: whole numbers, `Math.imul` keeps them 32-bit as the desk's spec has them.
function border_hash(x, y, k) {
  return (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(k, 83492791)) & 0xffff;
}

// The survey's colour of tile (x, y) of the whole land, through the veil table and then the dark table (told land is dimmer than the seen
// land by both). The tile takes the block under the tile one step off it, by
// the hash of its 2 x 2 tile pair, held inside the land; a neighbour in a place that is not told gives no block: the tile keeps its own.
export function answer_survey(answer, x, y) {
  const jx = border_hash(x >> 1, y >> 1, 1) % 3 - 1;
  const jy = border_hash(x >> 1, y >> 1, 2) % 3 - 1;
  let sx = Math.min(LAND_TILES_W - 1, Math.max(0, x + jx));
  let sy = Math.min(LAND_TILES_H - 1, Math.max(0, y + jy));
  if (answer_told(answer, answer_cell(sx, sy)) === 0) { sx = x; sy = y; }
  const block = (((sy % MAPFILE_TILES_H) / MAPFILE_BLOCK_H) | 0) * MAPFILE_SURVEY_SIDE + (((sx % MAPFILE_TILES_W) / MAPFILE_BLOCK_W) | 0);
  return answer.dark[answer.veil[answer.map.survey[answer_cell(sx, sy) * MAPFILE_SURVEY_N + block]]];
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
