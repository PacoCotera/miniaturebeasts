// The corner map of the top bar: the place he is in at one pixel a tile, 24 x 28, with the map's three answers for each tile (docs/map.md,
// 'How the map is drawn'): a lifted tile its pixel from the map file's 1 px picture, a tile not lifted in a told place the survey's block
// through the veil table, anything else the dark; he is one bright pixel. It is drawn into the picture the screen shows (ui/screen.mjs)
// and only when something it shows has changed: a tile lifted, he moved or changed place, a flash began or ended; never every frame.
// The tiles a Call lifts show bright while the Call's flash lasts (render/fx.mjs, FLASH_MS). A seed with no map file has no picture to
// show: its lifted tiles are one plain colour over the dark. No soft edge: at one pixel a tile it would eat the picture. Our own blitter,
// no LVGL call. Whole numbers only.
import { MAPFILE_CELLS_W, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_LEVELS } from '../data/mapfile.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { game_place } from '../state/game.mjs';
import { answer_new, answer_bind, answer_dark, answer_told, answer_survey } from './mapanswer.mjs';

const ONE_PX = MAPFILE_LEVELS - 1;   // the level of the map file that holds a place at one pixel a tile

// The record the corner is drawn from, made once: his place's 1 px picture unpacked (`have` 1 when it is), what was drawn last (the realm
// cell he was in, where he stood, whether it flashed, the rows of lifted tiles) and the tiles the last change lifted.
export function cornermap_new() {
  return {
    pic: new Uint8Array(MAPFILE_TILES_W * MAPFILE_TILES_H), have: 0, ans: answer_new(), rows: null,
    cell: -1, x: -1, y: -1, flash: 0, last: new Uint32Array(MAPFILE_TILES_H), fresh: new Uint32Array(MAPFILE_TILES_H),
  };
}

// Has anything the corner shows changed since it was drawn? The rows of lifted tiles are kept in corner.last; where they differ, the
// tiles the change lifted are kept in corner.fresh (none when he changed place). A flash that begins with nothing newly lifted flashes
// nothing.
function corner_lifted(corner, game, rows) {
  let lifted = 0;
  for (let y = 0; y < MAPFILE_TILES_H; y++) if (rows[y] !== corner.last[y]) lifted = 1;
  if (lifted === 1) for (let y = 0; y < MAPFILE_TILES_H; y++) corner.fresh[y] = corner.cell === game.cell ? rows[y] & ~corner.last[y] : 0;
  return lifted;
}

function corner_stale(corner, game, rows, flash) {
  const lifted = corner_lifted(corner, game, rows);
  if (lifted === 0 && flash === 1 && corner.flash === 0) corner.fresh.fill(0);
  return lifted === 1 || corner.cell !== game.cell || corner.x !== game.x || corner.y !== game.y || corner.flash !== flash ? 1 : 0;
}

// The colour of tile (tx, ty) of his place: lifted (bright while it flashes) its picture's pixel; else the survey's block; else the dark.
function tile_colour(corner, realm, tx, ty) {
  if (((corner.rows[ty] >>> tx) & 1) === 1) {
    if (corner.flash === 1 && ((corner.fresh[ty] >>> tx) & 1) === 1) return realm.col_cream;
    return corner.have === 1 ? corner.pic[ty * MAPFILE_TILES_W + tx] : realm.col_stone;
  }
  if (answer_told(corner.ans, corner.cell) === 0) return answer_dark(corner.ans, tx, ty);
  return answer_survey(
    corner.ans, (corner.cell % MAPFILE_CELLS_W) * MAPFILE_TILES_W + tx, ((corner.cell / MAPFILE_CELLS_W) | 0) * MAPFILE_TILES_H + ty
  );
}

// Draws his place into pixels (24 x 28 palette numbers) if something it shows has changed; returns 1 when it did. game: the game,
// loaded: the page's files (the realm, the tile set, the map file and its reader), flash: 1 while the tiles a Call lifted flash.
export function cornermap_draw(corner, pixels, game, loaded, flash) {
  const rows = game_place(game, game.cell).seen;
  if (corner_stale(corner, game, rows, flash) === 0) return 0;
  answer_bind(corner.ans, loaded);
  corner.rows = rows;
  corner.cell = game.cell;
  corner.x = game.x;
  corner.y = game.y;
  corner.flash = flash;
  corner.have = answer_told(corner.ans, corner.cell) === 1 && loaded.map_place(loaded.map, ONE_PX, corner.cell, corner.pic) === 1 ? 1 : 0;
  for (let ty = 0; ty < MAPFILE_TILES_H; ty++) {
    for (let tx = 0; tx < MAPFILE_TILES_W; tx++) pixels[ty * MAPFILE_TILES_W + tx] = tile_colour(corner, loaded.realm, tx, ty);
  }
  if (game.phase === PHASE_PLACE) pixels[game.y * MAPFILE_TILES_W + game.x] = loaded.realm.col_orange;
  corner.last.set(rows.subarray(0, MAPFILE_TILES_H));
  return 1;
}
