// The peek: the whole place on one screen while Call is held (the reference's drawLookAround for 'peek'), and half of each place next door.
// It is the map's close size (docs/map.md, 'How the map is drawn'): 8 px a tile, with the map's three answers for every tile of the nine
// places of the window, the land of the map's file, the ground of the places the game holds:
//   a seen tile (lifted, in a place the game holds)  its own colours with its props and crowns, cut by render/placepic.mjs as the walk
//                                                    draws them; within PEEK_EDGE tiles of one not seen, through the `fade` table;
//   a tile not seen, in a place the map file tells    the land's 1 px picture through the `told` table (render/mapanswer.mjs);
//   anything else (a place not told, past the land)   the map's dark.
// Free: nothing in the game changes, no creature is drawn, the light is the day's clear one. Then the bushes with fruit at the small size,
// the marks of what is left to take, and the explorer, each mark the reference's own picture 1:1 on its tile's bottom centre. Our own
// blitter, no LVGL call. Whole numbers only.
import {
  VIEW_W, VIEW_H, TILE, APRON, BAYER4, PLACE_MAX_H, FEAT_BUSH, PEEK_TILE_BIG, PEEK_TILE_SMALL, PEEK_BIG_W, PEEK_BIG_H, PEEK_EDGE,
  BUSH_W, BUSH_H,
} from '../data/walk.mjs';
import { MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import { mark_mirrored } from './pieces.mjs';
import { decals_small_fill, DECALS_SMALL_BYTES } from './decals-small.mjs';
import { pic_of, blit_raw } from './blit.mjs';
import { LOOK_MARK_STRIKE, LOOK_MARK_YOU, LOOK_MARK_W, LOOK_MARK_H, LOOK_MARK_AX, LOOK_MARK_AY } from '../data/look.mjs';
import { game_place } from '../state/game.mjs';
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import { MAP_SIZE_CLOSE, MAP_SHOW } from '../data/map.mjs';
import { placepic_new, placepic_begin, placepic_cut } from './placepic.mjs';
import { world_slot } from '../state/world.mjs';
import { answer_new, answer_bind, answer_dark, answer_cell, answer_told, answer_survey, answer_near_unseen } from './mapanswer.mjs';
import { mapmarks_draw } from './mapmarks.mjs';

const NOTHING = 256;                              // a clear pixel of a mark (store/lookart.mjs)
const WIN = 3;                                    // the window is three places across and down
const ANS_DARK = 0;                               // what a tile of a place of the window shows: the dark,
const ANS_TOLD = 1;                             // the land's 1 px picture through the told table,
const ANS_SEEN = 2;                               // its own colours,
const ANS_EDGE = 3;                               // its own colours through the fade table
// the place being cut: a view-sized piece of its ground, and of its props and crowns, at full size (render/placepic.mjs)
const pp = placepic_new();
const decal = new Uint8Array(DECALS_SMALL_BYTES);   // the decals of the place being cut, laid at the size shown (render/decals-small.mjs)
const slots = new Int16Array(WIN * WIN);          // the world's slot of each place of the window (row by row), -1 where the game holds none
const tiles = new Uint8Array(MAPFILE_TILES_W * MAPFILE_TILES_H);   // what each tile of the place being drawn shows (ANS_*)
const answers = answer_new();
// the window as the marks' drawer asks for it (render/mapmarks.mjs)
const marks_win = { x: 0, y: 0, scale: 0, col: 0, row: 0, cols: WIN, rows: WIN };
const PEEK_MARKS = { size: MAP_SIZE_CLOSE, layers: MAP_SHOW[0] };
// What a draw is made from, set by peek_draw: the view, the game, the world record, the page's files, the tile size shown, the corner
// of the place in play, the window's first place as a column and a row of the land; and the realm cell of the place being cut.
const scene = { view: null, game: null, held: null, loaded: null, tp: 0, x0: 0, y0: 0, col: 0, row: 0, cell: 0 };

// The tile size of the peek: 8 px for a place whose picture is wider than 18 or taller than 22 tiles, else 12.
function peek_tile(place) {
  return place.width + 2 * place.apron > PEEK_BIG_W || place.height + 2 * place.apron > PEEK_BIG_H ? PEEK_TILE_BIG : PEEK_TILE_SMALL;
}

// The map's fog over the whole view: the ink with the night's dots on the 4 x 4 ordered-dither grid.
export function fog_fill(view, realm) {
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) view[y * VIEW_W + x] = BAYER4[(y & 3) * 4 + (x & 3)] < 3 ? realm.col_night : realm.col_ink;
  }
}

// Is tile (x, y) of the place in realm cell `cell` lifted? A picture of a place shows only the tiles a walk or a Call lifted, whichever
// place it is (the reference's veilMask: a plain tile no Call could reach is veiled too).
function tile_lifted(game, cell, x, y) {
  return (game.place[cell].seen[y] >>> x) & 1;
}

// Is tile (x, y) seen: lifted, or a tile no Call could ever reach, which the walk shows plainly (the reference's isSeen): what
// the bushes and marks stand on.
function tile_seen(game, lv, cell, x, y) {
  return tile_lifted(game, cell, x, y) | (lv.veilable[y * lv.grid.width + x] ^ 1);
}

// Has anything of the place in realm cell `cell` been lifted?
function cell_any_lifted(game, cell) {
  const seen = game.place[cell].seen;
  for (let y = 0; y < PLACE_MAX_H; y++) if (seen[y] !== 0) return 1;
  return 0;
}

// Is the held place in slot `neighbour` one the edge peek draws beside the place in slot0: as big as it, shown on the map, with something
// lifted in it (the reference lays no other)?
export function cell_fits(game, places, slot0, neighbour) {
  return neighbour >= 0 && places[neighbour].width === places[slot0].width && places[neighbour].height === places[slot0].height
    && game.rev[neighbour] === 1 && cell_any_lifted(game, neighbour) === 1;
}

// The world's slot of each place of the window: the place in play in the middle and the eight round it, -1 where the game holds
// none or the land has none.
function window_slots(game, held) {
  scene.col = (game.cell % MAP_W) - 1;
  scene.row = ((game.cell / MAP_W) | 0) - 1;
  for (let k = 0; k < WIN * WIN; k++) {
    const col = scene.col + (k % WIN);
    const row = scene.row + ((k / WIN) | 0);
    slots[k] = col >= 0 && row >= 0 && col < MAP_W && row < MAP_H ? world_slot(held, row * MAP_W + col) : -1;
  }
}

// Is tile (x, y) of the whole land seen on the peek: lifted, in a place of the window that the game holds? A tile off the land is not.
function tile_shown(game, x, y) {
  const cell = answer_cell(x, y);
  if (cell < 0) return 0;
  const across = (cell % MAP_W) - scene.col;
  const down = ((cell / MAP_W) | 0) - scene.row;
  if (across < 0 || across >= WIN || down < 0 || down >= WIN || slots[down * WIN + across] < 0) return 0;
  return tile_lifted(game, cell, x % MAPFILE_TILES_W, y % MAPFILE_TILES_H);
}

// The view's x and y of the corner of place k of the window.
function place_x(k) {
  return scene.x0 + ((k % WIN) - 1) * MAPFILE_TILES_W * scene.tp;
}

function place_y(k) {
  return scene.y0 + (((k / WIN) | 0) - 1) * MAPFILE_TILES_H * scene.tp;
}

// A tile of place k laid with one colour, or with the dark's dots where `colour` is -1; clipped to the view.
function tile_lay(k, tx, ty, colour) {
  const x = place_x(k) + tx * scene.tp;
  const y = place_y(k) + ty * scene.tp;
  for (let j = Math.max(0, y); j < Math.min(VIEW_H, y + scene.tp); j++) {
    for (let i = Math.max(0, x); i < Math.min(VIEW_W, x + scene.tp); i++) {
      scene.view[j * VIEW_W + i] = colour >= 0 ? colour : answer_dark(answers, i, j);
    }
  }
}

const sorted = { x: 0, y: 0, tx: 0, ty: 0 };   // the tile being sorted: its place on the whole land and in place k of the window

// The map's answer for the tile `sorted` of place k of the window (`told` 1 when the map tells that place): a seen tile is left to the
// picture; the told land and the dark are laid on the view here.
function tile_sort(game, k, told) {
  const { x, y } = sorted;
  if (tile_shown(game, x, y) === 1) return answer_near_unseen(tile_shown, game, x, y, PEEK_EDGE) === 1 ? ANS_EDGE : ANS_SEEN;
  tile_lay(k, sorted.tx, sorted.ty, told === 1 ? answer_survey(answers, x, y) : -1);
  return told === 1 ? ANS_TOLD : ANS_DARK;
}

// Sorts the tiles of place k of the window into the map's answers (tiles[]). Returns how many tiles are seen.
function place_tiles(game, k) {
  const x0 = (scene.col + (k % WIN)) * MAPFILE_TILES_W;
  const y0 = (scene.row + ((k / WIN) | 0)) * MAPFILE_TILES_H;
  const told = answer_told(answers, answer_cell(x0, y0));
  let seen_n = 0;
  for (let ty = 0; ty < MAPFILE_TILES_H; ty++) {
    for (let tx = 0; tx < MAPFILE_TILES_W; tx++) {
      sorted.x = x0 + tx;
      sorted.y = y0 + ty;
      sorted.tx = tx;
      sorted.ty = ty;
      const answer = tile_sort(game, k, told);
      tiles[ty * MAPFILE_TILES_W + tx] = answer;
      if (answer >= ANS_SEEN) seen_n += 1;
    }
  }
  return seen_n;
}

// Is tile (x, y) of the place being cut lifted? The props and crowns of the picture stand only on lifted tiles.
function cur_lifted(x, y) {
  return tile_lifted(scene.game, scene.cell, x, y);
}

// The picture pixel (from the grid's corner, apron skipped) under the small pixel i of a place drawn Tp px a tile. The reference draws
// the place at 2 Tp px a tile and keeps the second pixel of every two: that pixel is the middle of its block of the picture's pixels,
// which is the one read here.
function source_at(i, Tp) {
  return APRON * TILE + (((4 * i + 3) * TILE / (4 * Tp)) | 0);
}

// The colour of small pixel (i, j) of the place, whose source in the chunk is (chunk_x, chunk_y), or 0 for none: a prop or crown where it
// is; else the ground, with its decals over it, on a seen tile; through the fade table on a tile of the soft edge.
function small_colour(area, i, j, chunk_x, chunk_y) {
  const answer = tiles[((j / scene.tp) | 0) * MAPFILE_TILES_W + ((i / scene.tp) | 0)];
  let colour = pp.sprites[chunk_y * VIEW_W + chunk_x];
  if (colour === 0 && answer >= ANS_SEEN)
    colour = decal[j * area.dw + i] !== 0 ? decal[j * area.dw + i] : pp.ground[chunk_y * VIEW_W + chunk_x];
  return colour !== 0 && answer === ANS_EDGE ? scene.loaded.set.fade[colour] : colour;
}

// One chunk of one place copied into the peek: every small pixel of the rectangle `area` whose source lies in the chunk at (cx, cy).
function chunk_copy(area, cx, cy) {
  for (let j = area.j0; j < area.j1; j++) {
    const chunk_y = source_at(j, scene.tp) - cy;
    if (chunk_y < 0 || chunk_y >= VIEW_H) continue;
    for (let i = area.i0; i < area.i1; i++) {
      const chunk_x = source_at(i, scene.tp) - cx;
      const colour = chunk_x < 0 || chunk_x >= VIEW_W ? 0 : small_colour(area, i, j, chunk_x, chunk_y);
      if (colour !== 0) scene.view[(area.y + j) * VIEW_W + area.x + i] = colour;
    }
  }
}

// The held place of window place k with its corner at (x, y) of the view: only the part inside the view is cut and copied.
function place_peek(k) {
  const tp = scene.tp;
  const slot = slots[k];
  const lv = scene.held.lv[slot];
  const x = place_x(k);
  const y = place_y(k);
  const area = {
    x, y, i0: Math.max(0, -x), j0: Math.max(0, -y), i1: Math.min(lv.grid.width * tp, VIEW_W - x), j1: Math.min(lv.grid.height * tp,
    VIEW_H - y),
    dw: lv.grid.width * tp,
  };
  if (area.i0 >= area.i1 || area.j0 >= area.j1) return;
  const loaded = scene.loaded;
  scene.cell = slot;
  placepic_begin(pp, loaded.places[slot], lv, loaded.set);
  decals_small_fill(decal, loaded.places[slot], lv, loaded, tp);
  const px1 = source_at(area.i1 - 1, tp);
  const py1 = source_at(area.j1 - 1, tp);
  for (let cy = source_at(area.j0, tp); cy <= py1; cy += VIEW_H) {
    for (let cx = source_at(area.i0, tp); cx <= px1; cx += VIEW_W) {
      placepic_cut(pp, cur_lifted, cx, cy, 1);
      chunk_copy(area, cx, cy);
    }
  }
}

// A picture of a mark with its top left on (x, y) of the view, clipped to the view.
function mark_blit(which, x, y) {
  const width = LOOK_MARK_W[which];
  const height = LOOK_MARK_H[which];
  const pixels = scene.loaded.look.mark[which];
  for (let j = Math.max(0, -y); j < Math.min(height, VIEW_H - y); j++) {
    for (let i = Math.max(0, -x); i < Math.min(width, VIEW_W - x); i++) {
      if (pixels[j * width + i] !== NOTHING) scene.view[(y + j) * VIEW_W + x + i] = pixels[j * width + i];
    }
  }
}

// A mark standing on tile (tx, ty) of the place in play: its anchor on the tile's bottom centre.
function mark_stand(which, tx, ty) {
  const tp = scene.tp;
  mark_blit(which, scene.x0 + tx * tp + (tp >> 1) - LOOK_MARK_AX[which], scene.y0 + ty * tp + tp - LOOK_MARK_AY[which]);
}

// An unread strike mark on tile (tx, ty) of the place in play: the walk's own picture of it (its first frame, as the reference draws it
// standing still), 1:1, centred on the tile's middle, mirrored as in the walk.
function strike_stand(pieces, tx, ty) {
  const pic = pieces.mark_unread[0];
  const tp = scene.tp;
  const cx = scene.x0 + tx * tp + (tp >> 1);
  const cy = scene.y0 + ty * tp + (tp >> 1);
  const left = Math.round(cx - pic.width / 2);
  blit_raw(scene.view, left, Math.round(cy - pic.height / 2), pic_of(pic.pixels, pic.width, pic.height, mark_mirrored(tx, ty)), null);
}

// A bush with fruit drawn small, by nearest pixel (the reference's blitScaled: a canvas drawImage at Tp / 48 with smoothing off): its
// picture's size rounded, each pixel read at the middle of the one it covers.
function bush_small(pic, x, y) {
  const tp = scene.tp;
  const dw = Math.max(1, Math.round(BUSH_W * tp / TILE));
  const dh = Math.max(1, Math.round(BUSH_H * tp / TILE));
  for (let j = Math.max(0, -y); j < Math.min(dh, VIEW_H - y); j++) {
    const sy = Math.floor((2 * j + 1) * BUSH_H / (2 * dh));
    for (let i = Math.max(0, -x); i < Math.min(dw, VIEW_W - x); i++) {
      const colour = pic[sy * BUSH_W + Math.floor((2 * i + 1) * BUSH_W / (2 * dw))];
      if (colour !== 0) scene.view[(y + j) * VIEW_W + x + i] = colour;
    }
  }
}

// The bushes with fruit of window place k whose tile is seen, drawn at the tile size from the place's corner.
function bushes_small(k) {
  const tp = scene.tp;
  const art = scene.loaded.art;
  const lv = scene.held.lv[slots[k]];
  const pl = game_place(scene.game, slots[k]);
  for (let feature_i = 0; feature_i < lv.feat_n; feature_i++) {
    if (lv.feat_kind[feature_i] !== FEAT_BUSH || pl.bare[feature_i] === 1
      || tile_seen(scene.game, lv, slots[k], lv.feat_x[feature_i], lv.feat_y[feature_i]) === 0) continue;
    const pic = art.bush_mirror[lv.feat_id[feature_i]] ? art.bush_full_m : art.bush_full;
    bush_small(
      pic, place_x(k) + Math.round(lv.feat_x[feature_i] * tp + ((TILE - BUSH_W) >> 1) * tp / TILE),
      place_y(k) + Math.round(lv.feat_y[feature_i] * tp + (TILE - BUSH_H) * tp / TILE)
    );
  }
}

// The marks of the nine places of the window, from the marks' table at the close size. Look around is the field's, not the map's: it
// shows every mark, whatever state the map's layers are in.
function marks_draw() {
  marks_win.x = place_x(0);
  marks_win.y = place_y(0);
  marks_win.scale = scene.tp;
  marks_win.col = scene.col;
  marks_win.row = scene.row;
  mapmarks_draw(scene.view, scene.loaded, scene.game, marks_win, PEEK_MARKS);
}

// Draws the peek into view (VIEW_W x VIEW_H palette numbers): the place the game stands in, centred, and the places of the eight cells
// round it, each half in view. play: the game in play and its world record (main-scene.mjs), loaded: the page's files (the baked
// places, the tile set, the realm, the walk art, the look art, the map file), items: what is to take (rules/peek.mjs), pieces: the
// stones' art (store/piecesart.mjs, the strike mark's picture).
export function peek_draw(view, play, loaded, items, pieces) {
  const game = play.game;
  const slot = world_slot(play.held, game.cell);
  const lv = play.held.lv[slot];
  scene.view = view;
  scene.game = game;
  scene.held = play.held;
  scene.loaded = loaded;
  scene.tp = peek_tile(loaded.places[slot]);
  scene.x0 = Math.round(VIEW_W / 2 - lv.grid.width / 2 * scene.tp);
  scene.y0 = Math.round(VIEW_H / 2 - lv.grid.height / 2 * scene.tp);
  answer_bind(answers, loaded);
  window_slots(game, play.held);
  for (let k = 0; k < WIN * WIN; k++) {
    if (place_tiles(game, k) > 0) place_peek(k);
  }
  marks_draw();
  for (let k = 0; k < WIN * WIN; k++) {
    if (slots[k] >= 0) bushes_small(k);
  }
  for (let i = 0; i < items.count; i++) {
    if (items.mark[i] === LOOK_MARK_STRIKE) strike_stand(pieces, items.x[i], items.y[i]);
    else mark_stand(items.mark[i], items.x[i], items.y[i]);
  }
  mark_stand(LOOK_MARK_YOU, game.x, game.y);
}
