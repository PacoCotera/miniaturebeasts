// The maps, drawn into the one VIEW_W x VIEW_H view picture of palette numbers (docs/map.md): the start map (the whole land, the cursor on
// the places a first start offers), the reach view (the square of places the Probe reaches, set-out and menu) and the whole land (the
// menu's Map after Call). The land itself is render/mapland.mjs's (seen over told over dark); this file chooses the window and lays the
// rest in order: the storm's dark, the marks, the storm's edges, the strike that has landed, the fog bank, the reach's square, the
// cursor, and him (render/mapweather.mjs, render/mapmarks.mjs, render/mapstrike.mjs, render/mapfog.mjs). Our own blitter, no LVGL call.
// Whole numbers only.
import { VIEW_W, VIEW_H, PAWN_SIZE, DIR_UP, DIR_LEFT, DIR_RIGHT } from '../data/walk.mjs';
import {
  MAP_SIZE_WHOLE, MAPCARD_ROOM, MAPWAY_PITCH, MAPWAY_ARROW_CLEAR, WAY_BEARING_N, WAY_BEARING_E, WAY_BEARING_S, WAY_BEARING_W,
  MAPPIECE_CORNER_20, MAPPIECE_DOT_WAY_20, MAPPIECE_BOLT_20, MAPPIECE_WARM_20, SIGN_BOLT, SIGN_WARM, MAPROW_INSET, MAPPIECE_WAY_ARROW_20,
  MAPREACH_RING, MAPREACH_DASH_ON, MAPREACH_DASH_OFF, MAPWHOLE_DASH_ON,
  MAPWHOLE_DASH_OFF, MAPPIECE_MARK_20, MARK_SHAPES, MARKPICK_SLOT, MARKPICK_GAP, MARKPICK_RISE, LAYER_MIBIS,
} from '../data/map.mjs';
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_SCALE, MAPFILE_LEVELS } from '../data/mapfile.mjs';
import { PHASE_START, PHASE_PLACE } from '../data/expedition.mjs';
import { pic_of, blit_raw } from './blit.mjs';
import { mapland_new, mapland_bind, mapland_dark_fill, mapland_draw } from './mapland.mjs';
import { mapmarks_draw, mark_blit } from './mapmarks.mjs';
import { mapweather_under, mapweather_over } from './mapweather.mjs';
import { mapfog_draw } from './mapfog.mjs';
import { mapstrike_draw } from './mapstrike.mjs';
import { mapflash_draw } from './mapflash.mjs';
import { dash_line } from './mapdash.mjs';
import { realm_start_index, realm_revealed_start } from '../state/realm.mjs';
import { ring_extra } from '../state/ring.mjs';
import { TIER_RANGE } from '../data/fit.mjs';

const WHOLE_LEVEL = MAPFILE_LEVELS - 1;                 // the level that holds the whole land: one pixel a tile
const LAND_H = MAPFILE_CELLS_H * MAPFILE_TILES_H;       // the whole land's height in pixels at that level
export const MAP_WHOLE_W = MAPFILE_CELLS_W * MAPFILE_TILES_W;   // and its width
export const MAP_WHOLE_H = LAND_H;
const RING_DOT = 4;                                      // a gold dot of the partner's ring on the start map: this wide
const HIM_SIDE = 8;                                      // him on the whole land: a square this wide, in the frame's colours
const DASH_REACH = { on: MAPREACH_DASH_ON, off: MAPREACH_DASH_OFF };
const DASH_WHOLE = { on: MAPWHOLE_DASH_ON, off: MAPWHOLE_DASH_OFF };
const VIEW_RECT ={ x: 0, y: 0, w: VIEW_W, h: VIEW_H };
// The start map shows his own marks and nothing else of what the marks' table draws: where he means to go next expedition.
// The kind he paid to find (Find a kind) is the one other mark it draws.
const START_MARKS = { size: MAP_SIZE_WHOLE, layers: LAYER_MIBIS, own_only: 1, find_only: 1 };
// The pass that draws his own marks and no other row, after the rest (the map room's own_on_top).
const own_pass = { size: 0, layers: 0, own_only: 1, own_scale: 1 };
const slot = { x: 0, y: 0, w: MARKPICK_SLOT, h: MARKPICK_SLOT };   // the frame of the chosen shape in the row of shapes
const land = mapland_new();
const win = { level: 0, scale: 0, x: 0, y: 0, col: 0, row: 0, cols: 0, rows: 0 };   // the window being drawn

// The rectangle `rect` ({ x, y, w, h }) of the view, clipped to it, in one colour.
export function rect_fill(view, rect, colour) {
  for (let j = Math.max(0, rect.y); j < Math.min(VIEW_H, rect.y + rect.h); j++) {
    for (let i = Math.max(0, rect.x); i < Math.min(VIEW_W, rect.x + rect.w); i++) view[j * VIEW_W + i] = colour;
  }
}

// A 2 px frame round the rectangle.
export function frame_draw(view, rect, colour) {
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
// place's middle as near the middle of the view's free room as the land allows. room: the pixels at the view's foot that something else
// stands in (the card), 0 for none.
export function map_whole_top(cell, room) {
  const free = VIEW_H - room;
  const middle = ((cell / MAPFILE_CELLS_W) | 0) * MAPFILE_TILES_H + (MAPFILE_TILES_H >> 1);
  return Math.min(LAND_H - free, Math.max(0, middle - (free >> 1)));
}

// Does the reach show the place of realm cell `cell`: it lies in the square of places the Probe reaches round the flag's place?
export function map_reach_has(game, cell) {
  const across = Math.abs(cell % MAPFILE_CELLS_W - game.start_cell % MAPFILE_CELLS_W);
  const down = Math.abs(((cell / MAPFILE_CELLS_W) | 0) - ((game.start_cell / MAPFILE_CELLS_W) | 0));
  return across <= game.range && down <= game.range ? 1 : 0;
}

// The window of the reach: the places the Probe reaches round the flag's place and the ring of land past them, centred in the
// view and cut by it. The level is the reach's own side's, so a ring never makes the places smaller. room: as for map_whole_top;
// the window is centred above it.
function window_reach(game, room) {
  const range = game.range;
  const side = 2 * range + 1;
  const shown = side + 2 * MAPREACH_RING;
  const flag = game.start_cell;
  win.level = map_reach_level(side);
  win.scale = MAPFILE_SCALE[win.level];
  win.cols = shown;
  win.rows = shown;
  win.col = flag % MAPFILE_CELLS_W - range - MAPREACH_RING;
  win.row = ((flag / MAPFILE_CELLS_W) | 0) - range - MAPREACH_RING;
  win.x = (VIEW_W - shown * MAPFILE_TILES_W * win.scale) >> 1;
  win.y = (VIEW_H - room - shown * MAPFILE_TILES_H * win.scale) >> 1;
}

// The view's x of the whole land's left edge: the land is centred across.
export function map_whole_left() {
  return (VIEW_W - MAPFILE_CELLS_W * MAPFILE_TILES_W) >> 1;
}

// The view's x and y of the left and top of the place of realm cell `cell` on the whole land scrolled to realm cell `focus` (no card).
export const map_whole_place_x = (cell) => map_whole_left() + (cell % MAPFILE_CELLS_W) * MAPFILE_TILES_W;
export const map_whole_place_y = (cell, focus) => ((cell / MAPFILE_CELLS_W) | 0) * MAPFILE_TILES_H - map_whole_top(focus, 0);
export const MAP_PLACE_W = MAPFILE_TILES_W;   // a place's width and height in the whole land
export const MAP_PLACE_H = MAPFILE_TILES_H;

// The window of the whole land, centred across and scrolled to the place of realm cell `focus`, with `room` left at the view's foot.
function window_whole(focus, room) {
  win.level = WHOLE_LEVEL;
  win.scale = MAPFILE_SCALE[WHOLE_LEVEL];
  win.cols = MAPFILE_CELLS_W;
  win.rows = MAPFILE_CELLS_H;
  win.col = 0;
  win.row = 0;
  win.x = map_whole_left();
  win.y = -map_whole_top(focus, room);
}

// The view's x of the left edge of the place of realm cell `cell`, and its y of the top edge, in the window drawn.
function place_x(cell) { return win.x + (cell % MAPFILE_CELLS_W - win.col) * MAPFILE_TILES_W * MAPFILE_SCALE[win.level]; }
function place_y(cell) { return win.y + (((cell / MAPFILE_CELLS_W) | 0) - win.row) * MAPFILE_TILES_H * MAPFILE_SCALE[win.level]; }



// The pawn's frame for a way he faces (the same as the world view's): down, left and up are baked, right is left turned round.
function pawn_index(dir) {
  if (dir === DIR_UP) return 4;
  if (dir === DIR_LEFT || dir === DIR_RIGHT) return 2;
  return 0;
}

// Him at the reach size: the pawn the reach view has drawn him as, in the middle of his place, inside orange corner marks. `bump` is the
// pixels the jitter of a refused step has moved him across (render/fx.mjs fx_bump_dx); the corner marks stay put.
function pawn_draw(view, realm, game, art, bump) {
  const scale = MAPFILE_SCALE[win.level];
  const width = MAPFILE_TILES_W * scale;
  const height = MAPFILE_TILES_H * scale;
  const x = place_x(game.cell);
  const y = place_y(game.cell);
  const pawn = art.pawn[pawn_index(game.last_dir)];
  const left = x + ((width - PAWN_SIZE) >> 1) + bump;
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

// The reach's square: the places within game.range of the flag's place, cut where the land ends, outlined one pixel wide and dashed on its
// own outermost pixels (the rules' reach, state/realm.mjs realm_in_range), in the window drawn. `size` says the dashes' length.
function reach_dash_draw(view, realm, game, size) {
  const width = MAPFILE_TILES_W * win.scale;
  const height = MAPFILE_TILES_H * win.scale;
  const flag = game.start_cell;
  const col = flag % MAPFILE_CELLS_W;
  const row = (flag / MAPFILE_CELLS_W) | 0;
  const left = win.x + (Math.max(0, col - game.range) - win.col) * width;
  const top = win.y + (Math.max(0, row - game.range) - win.row) * height;
  const right = win.x + (Math.min(MAPFILE_CELLS_W - 1, col + game.range) + 1 - win.col) * width - 1;
  const bottom = win.y + (Math.min(MAPFILE_CELLS_H - 1, row + game.range) + 1 - win.row) * height - 1;
  const dash = size === MAP_SIZE_WHOLE ? DASH_WHOLE : DASH_REACH;
  dash_line(view, { x: left, y: top, len: right - left + 1, vertical: 0 }, dash, realm.col_cream);
  dash_line(view, { x: left, y: bottom, len: right - left + 1, vertical: 0 }, dash, realm.col_cream);
  dash_line(view, { x: left, y: top, len: bottom - top + 1, vertical: 1 }, dash, realm.col_cream);
  dash_line(view, { x: right, y: top, len: bottom - top + 1, vertical: 1 }, dash, realm.col_cream);
}

// The cursor on the place of realm cell `cell` in the window drawn: an orange frame round the place and amber corner marks outside it. One
// drawing for the start map and the menu's map, sized to a place at the window's level.
function cursor_draw(view, realm, cell) {
  const x = place_x(cell);
  const y = place_y(cell);
  const width = MAPFILE_TILES_W * win.scale;
  const height = MAPFILE_TILES_H * win.scale;
  frame_draw(view, { x, y, w: width, h: height }, realm.col_orange);
  brackets_draw(view, { x: x - 4, y: y - 4, w: width + 8, h: height + 8 }, 8, realm.col_amber);
}

// A 20 px piece of the map art with its middle on (x, y).
function piece_centred(view, art, piece, x, y) {
  mark_blit(view, art, piece, x - (art.widths[piece] >> 1), y - (art.heights[piece] >> 1));
}

// The arrow piece, from MAPPIECE_WAY_ARROW_20, of a stretch that runs across and down pixels (one of them 0).
function bearing_of(across, down) {
  if (across !== 0) return across > 0 ? WAY_BEARING_E : WAY_BEARING_W;
  return down > 0 ? WAY_BEARING_S : WAY_BEARING_N;
}

// The four corner pieces on the corners of the place of realm cell `cell`.
function corners_draw(view, art, cell) {
  const left = place_x(cell);
  const top = place_y(cell);
  const right = left + MAPFILE_TILES_W * win.scale - art.widths[MAPPIECE_CORNER_20];
  const bottom = top + MAPFILE_TILES_H * win.scale - art.heights[MAPPIECE_CORNER_20];
  mark_blit(view, art, MAPPIECE_CORNER_20, left, top);
  mark_blit(view, art, MAPPIECE_CORNER_20 + 1, right, top);
  mark_blit(view, art, MAPPIECE_CORNER_20 + 2, left, bottom);
  mark_blit(view, art, MAPPIECE_CORNER_20 + 3, right, bottom);
}

// The pixel across of the middle of tile `k` of the way's line, in the window drawn: the tile's place, then the tile.
function line_x(ask, k) {
  return place_x(ask.way[ask.line.place[k]]) + ask.line.x[k] * win.scale + (win.scale >> 1);
}

// The pixel down of the middle of tile `k` of the way's line.
function line_y(ask, k) {
  return place_y(ask.way[ask.line.place[k]]) + ask.line.y[k] * win.scale + (win.scale >> 1);
}

// The last tile of the straight run that begins at tile `k` of the line (the tiles are side by side, so a run is one step repeated).
function run_end(ask, k) {
  const across = line_x(ask, k + 1) - line_x(ask, k);
  const down = line_y(ask, k + 1) - line_y(ask, k);
  let end = k + 1;
  while (end + 1 < ask.line.count) {
    if (line_x(ask, end + 1) - line_x(ask, end) !== across || line_y(ask, end + 1) - line_y(ask, end) !== down) break;
    end++;
  }
  return end;
}

// Whether tile `k` of the line is one that carries a dot: the first tile of each MAPWAY_PITCH pixels along the line.
const dot_tile = (k) => k === 0 || Math.floor((k * win.scale) / MAPWAY_PITCH) !== Math.floor(((k - 1) * win.scale) / MAPWAY_PITCH);

// The tile of the line the drawing begins at. The way is found from the tile he stands on, but the map draws him in the middle of his
// place (pawn_draw, square_draw), so on foot in the way's first place the line is drawn from the dot nearest that spot, and the dots
// between his tile and the pawn are left out; elsewhere from the first tile.
function line_from(ask, game) {
  if (game.phase !== PHASE_PLACE || game.cell !== ask.way[0]) return 0;
  const x = place_x(game.cell) + ((MAPFILE_TILES_W * win.scale) >> 1);
  const y = place_y(game.cell) + ((MAPFILE_TILES_H * win.scale) >> 1);
  let from = 0;
  let best = Infinity;
  for (let k = 0; k < ask.line.count && ask.line.place[k] === 0; k++) {
    const near = (line_x(ask, k) - x) ** 2 + (line_y(ask, k) - y) ** 2;
    if (dot_tile(k) && near < best) { best = near; from = k; }
  }
  return from;
}

// The dot pieces of the line from tile `from` on, one every MAPWAY_PITCH pixels along it (dot_tile), clear of the arrows.
function dots_draw(view, art, ask, arrows, from) {
  for (let k = from; k < ask.line.count; k++) {
    if (!dot_tile(k) || arrows.some((arrow) => Math.abs(k - arrow) * win.scale < MAPWAY_ARROW_CLEAR)) continue;
    piece_centred(view, art, MAPPIECE_DOT_WAY_20, line_x(ask, k), line_y(ask, k));
  }
}

// The way to the target (the line of tiles in ask.line, from his place's to the target's: state/way-line.mjs), in the pixel desk's
// signed pieces: a line of dots along it, an arrow in the middle of each straight run long enough to hold one (the reach sizes), and the
// four corner marks on the target's place.
function way_draw(view, art, ask, game) {
  if (ask.way_n === 0) return;
  const arrows = [];
  const from = line_from(ask, game);
  for (let k = 0; k + 1 < ask.line.count; k = run_end(ask, k)) {
    const end = run_end(ask, k);
    if ((end - k) * win.scale < 2 * art.widths[MAPPIECE_WAY_ARROW_20]) continue;
    const middle = (k + end) >> 1;
    arrows.push(middle);
    if ((from - middle) * win.scale >= MAPWAY_ARROW_CLEAR) continue;   // behind where the line is drawn from
    const bearing = bearing_of(line_x(ask, k + 1) - line_x(ask, k), line_y(ask, k + 1) - line_y(ask, k));
    piece_centred(view, art, MAPPIECE_WAY_ARROW_20 + bearing, line_x(ask, middle), line_y(ask, middle));
  }
  dots_draw(view, art, ask, arrows, from);
  corners_draw(view, art, ask.way[ask.way_n - 1]);
}

// Whether realm cell `cell` is the target's place: the signed corner marks frame it then, and the cursor's own frame would be a second one.
function on_target(ask, cell) {
  return ask.way_n > 0 && ask.way[ask.way_n - 1] === cell;
}

// The row of his own marks' shapes while he picks one, over the foot of the land: each shape's 20 px piece in a slot, the chosen one in the
// cursor's orange frame, on the page's ink so the land does not run through it.
function pick_draw(view, loaded, pick) {
  const art = loaded.mapart;
  const width = MARK_SHAPES * MARKPICK_SLOT + (MARK_SHAPES - 1) * MARKPICK_GAP;
  const left = (VIEW_W - width) >> 1;
  const top = VIEW_H - MAPCARD_ROOM - MARKPICK_RISE - MARKPICK_SLOT;
  slot.y = top;
  const backing = { x: left - MARKPICK_GAP, y: top - MARKPICK_GAP, w: width + 2 * MARKPICK_GAP, h: MARKPICK_SLOT + 2 * MARKPICK_GAP };
  rect_fill(view, backing, loaded.realm.col_ink);
  for (let shape = 0; shape < MARK_SHAPES; shape++) {
    const x = left + shape * (MARKPICK_SLOT + MARKPICK_GAP);
    slot.x = x;
    if (shape === pick) frame_draw(view, slot, loaded.realm.col_orange);
    piece_centred(view, art, MAPPIECE_MARK_20 + 2 * shape, x + (MARKPICK_SLOT >> 1), top + (MARKPICK_SLOT >> 1));
  }
}

// The bolt marks of the set-out from the cursor's place, the reach view's own pieces (the charged stone's bolt, the warm stone's hollow
// one), each in the mark row of its place: from its bottom left corner, MAPROW_INSET in. `signs`: the SIGN_* bits by realm cell.
function start_signs_draw(view, art, signs) {
  for (let cell = 0; cell < signs.length; cell++) {
    if ((signs[cell] & (SIGN_BOLT | SIGN_WARM)) === 0) continue;
    const piece = (signs[cell] & SIGN_BOLT) !== 0 ? MAPPIECE_BOLT_20 : MAPPIECE_WARM_20;
    const bottom = place_y(cell) + MAPFILE_TILES_H * win.scale;
    mark_blit(view, art, piece, place_x(cell) + MAPROW_INSET, bottom - MAPROW_INSET - art.heights[piece]);
  }
}

// The start map: the whole land scrolled to the cursor's place, the lights as amber corner marks round their places, the
// cursor's place in an orange frame.
function start_draw(view, loaded, game, signs) {
  const realm = loaded.realm;
  window_whole(game.cursor, 0);
  mapland_draw(view, game, land, win);
  mapmarks_draw(view, loaded, game, win, START_MARKS);
  if (signs !== null) start_signs_draw(view, loaded.mapart, signs);
  for (let i = 0; i < realm.start_n; i++) {
    const cell = realm.start_cell[i];
    brackets_draw(view, { x: place_x(cell), y: place_y(cell), w: MAPFILE_TILES_W, h: MAPFILE_TILES_H }, 6, realm.col_amber);
  }
  mapweather_over(view, loaded, win);
  ring_dots_draw(view, realm, game);
  cursor_draw(view, realm, game.cursor);
}

// With a Tuliko along, the places one ring past the Probe's own square round the place the cursor is on, if he can set out from it: a gold
// dot in each place where a place can be stood in (the old game's partner ring). The set-out's range is state/ring.mjs ring_range.
function ring_dots_draw(view, realm, game) {
  const cell = game.cursor;
  if (ring_extra(game) === 0 || (realm_start_index(realm, cell) < 0 && realm_revealed_start(realm, game.rev, cell) === 0)) return;
  const range = TIER_RANGE[game.dock.tier] + 1;
  const col = cell % MAPFILE_CELLS_W;
  const row = (cell / MAPFILE_CELLS_W) | 0;
  for (let j = Math.max(0, row - range); j <= Math.min(MAPFILE_CELLS_H - 1, row + range); j++) {
    for (let i = Math.max(0, col - range); i <= Math.min(MAPFILE_CELLS_W - 1, col + range); i++) {
      const on_rim = Math.max(Math.abs(i - col), Math.abs(j - row)) === range;
      if (on_rim && realm.pass[j * MAPFILE_CELLS_W + i] === 1) ring_dot(view, realm, j * MAPFILE_CELLS_W + i);
    }
  }
}

// One gold dot in the middle of the place of realm cell `cell` in the window drawn.
function ring_dot(view, realm, cell) {
  const x = place_x(cell) + ((MAPFILE_TILES_W * win.scale - RING_DOT) >> 1);
  const y = place_y(cell) + ((MAPFILE_TILES_H * win.scale - RING_DOT) >> 1);
  rect_fill(view, { x, y, w: RING_DOT, h: RING_DOT }, realm.col_amber);
}

// Draws the map the game is on into view: the start map before he sets out, else the reach or the whole land as `ask` says. loaded: the
// page's files (realm, walk art, tile set, map file, map art). ask, what the screen asks of the draw: size (MAP_SIZE_REACH or
// MAP_SIZE_WHOLE, data/map.mjs); cursor: the realm cell of the menu's map's cursor, -1 for none (the reach view at a set-out has none), and
// the whole land scrolls to keep it in view; layers: the bits of the marks' groups on (data/map.mjs MAP_SHOW); bump: the pixels the reach
// view's jitter has moved the pawn across, 0 when it is still; way and way_n: the places of the way to the target, 0 for none, and line:
// its tiles (state/way-line.mjs);
// pick: the shape the row of his own marks' shapes is on, -1 when that row is not up.
export function map_draw(view, loaded, game, ask) {
  const realm = loaded.realm;
  mapland_bind(land, loaded);
  mapland_dark_fill(view, land, VIEW_RECT);
  if (game.phase === PHASE_START) { start_draw(view, loaded, game, ask.start_signs ?? null); return; }
  const room = ask.cursor >= 0 ? MAPCARD_ROOM : 0;   // the menu's map has the card at its foot
  if (ask.size === MAP_SIZE_WHOLE) window_whole(ask.cursor >= 0 ? ask.cursor : game.cell, room); else window_reach(game, room);
  layers_draw(view, loaded, game, ask);
  if (ask.pick >= 0) pick_draw(view, loaded, ask.pick);
  if (ask.size === MAP_SIZE_WHOLE) square_draw(view, realm, game); else pawn_draw(view, realm, game, loaded.art, ask.bump);
}

// The land, the marks and the cursor and the way over them, in the window `win` is set to. The map room's options (the Station's pane,
// render/mappane.mjs), each off unless `ask` says: no_weather: 1 leaves out the storm and the fog bank, which the save at home holds
// from the last expedition; no_reach_square: 1 leaves out the reach's dashed square; own_on_top: 1 draws his own marks after every
// other mark; hide_loikas and trod_colour go to the marks' drawer, render/mapmarks.mjs, with the rest of `ask`.
function layers_draw(view, loaded, game, ask) {
  const weather = ask.no_weather !== 1;
  mapland_draw(view, game, land, win);
  if (weather) mapweather_under(view, loaded, game, win);
  mapmarks_draw(view, loaded, game, win, ask);
  if (ask.own_on_top === 1) {
    own_pass.size = ask.size;
    own_pass.own_scale = ask.own_scale ?? 1;
    mapmarks_draw(view, loaded, game, win, own_pass);
  }
  if (weather) {
    mapweather_over(view, loaded, win);
    mapflash_draw(view, loaded.mapweather, win);
    mapstrike_draw(view, loaded.mapweather, win);
    mapfog_draw(view, game, win);
  }
  if (ask.no_reach_square !== 1) reach_dash_draw(view, loaded.realm, game, ask.size);
  if (ask.cursor >= 0 && !on_target(ask, ask.cursor)) cursor_draw(view, loaded.realm, ask.cursor);
  way_draw(view, loaded.mapart, ask, game);
}

// The menu's map through a window of the caller's choice, a piece of a larger picture: the Station's pane draws one view of it at a time.
// span: { level, col, row, cols, rows, x, y }, as render/mapland.mjs's, the first place's corner at (x, y) of the view (negative to
// scroll). ask: as map_draw's, with the map room's options (layers_draw); no pick, bump or him.
export function map_window_draw(view, loaded, game, ask, span) {
  mapland_bind(land, loaded);
  mapland_dark_fill(view, land, VIEW_RECT);
  Object.assign(win, span, { scale: MAPFILE_SCALE[span.level] });
  layers_draw(view, loaded, game, ask);
}
