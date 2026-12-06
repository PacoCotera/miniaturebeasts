// The strike landing on the map (the reference's :5458-5460), laid over the band and before the fog as the reference draws it: a cream
// square past the place with a white core for MAPSTRIKE_MS and, for the first MAPSTRIKE_BOLT_MS, the bolt's zig-zag from the top of the land
// down to the place (only with motion; the square alone with less asked for). The zig-zag is the place's own line at the reach sizes (cream,
// with a white core line) and the map's thinner one at the whole land. The layer's record says which cell and how old (main-fx.mjs).
// Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { MAPFILE_CELLS_W, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import {
  MAPSTRIKE_BOLT_MS, MAPSTRIKE_PAST, MAPSTRIKE_CORE, MAPSTRIKE_WHITE, MAPSTRIKE_LEG_MIN, MAPSTRIKE_REACH_LEGS, MAPSTRIKE_REACH_DIV,
  MAPSTRIKE_REACH_SWING, MAPSTRIKE_REACH_WIDTH, MAPSTRIKE_WHOLE_LEGS, MAPSTRIKE_WHOLE_DIV, MAPSTRIKE_WHOLE_SWING, MAPSTRIKE_WHOLE_WIDTH,
  MAPWEATHER_REACH_SCALE,
} from '../data/map.mjs';
import { COLOUR_CREAM } from '../data/hold.mjs';

const REACH = { legs: MAPSTRIKE_REACH_LEGS, div: MAPSTRIKE_REACH_DIV, swing: MAPSTRIKE_REACH_SWING, width: MAPSTRIKE_REACH_WIDTH, cored: 1 };
const WHOLE = { legs: MAPSTRIKE_WHOLE_LEGS, div: MAPSTRIKE_WHOLE_DIV, swing: MAPSTRIKE_WHOLE_SWING, width: MAPSTRIKE_WHOLE_WIDTH, cored: 0 };

// A filled rectangle of one colour, clipped to the view.
function rect_put(view, box, colour) {
  for (let y = Math.max(0, box.y); y < Math.min(VIEW_H, box.y + box.h); y++) {
    for (let x = Math.max(0, box.x); x < Math.min(VIEW_W, box.x + box.w); x++) view[y * VIEW_W + x] = colour;
  }
}

// A line from (x0, y0) to (x1, y1) as squares `width` wide stamped one pixel apart along its longer way, in one colour.
function line_put(view, line, colour) {
  const steps = Math.max(Math.abs(line.x1 - line.x0), Math.abs(line.y1 - line.y0), 1);
  const box = { x: 0, y: 0, w: line.width, h: line.width };
  for (let step = 0; step <= steps; step++) {
    box.x = line.x0 + Math.round(((line.x1 - line.x0) * step) / steps) - (line.width >> 1);
    box.y = line.y0 + Math.round(((line.y1 - line.y0) * step) / steps);
    rect_put(view, box, colour);
  }
}

// The zig-zag from the top of the land (spot.top) down to the middle row of the place `spot` ({ x, y, w, h, top }): legs that swing from
// side to side of the place's middle, each as long as a share of the way down but not shorter than MAPSTRIKE_LEG_MIN.
function zigzag_put(view, look, spot) {
  const end = spot.y + (spot.h >> 1);
  const leg = Math.max(MAPSTRIKE_LEG_MIN, (spot.y - spot.top) / look.div);
  const line = { x0: spot.x + (spot.w >> 1) + look.swing, y0: spot.top, x1: 0, y1: 0, width: look.width };
  for (let k = 0; k < look.legs && line.y0 < end; k++) {
    line.x1 = spot.x + (spot.w >> 1) + (k % 2 === 1 ? look.swing : -look.swing);
    line.y1 = Math.min(end, Math.round(line.y0 + leg));
    line_put(view, line, COLOUR_CREAM);
    if (look.cored === 1) line_put(view, { ...line, x0: line.x0 + 1, x1: line.x1 + 1, width: 1 }, MAPSTRIKE_WHITE);
    line.x0 = line.x1;
    line.y0 = line.y1;
  }
}

// The strike on the window `win` as the layer's record `layer` says (layer.strike_cell, layer.strike_age: -1 for none, layer.motion): nothing
// when none has landed or its place is off the window.
export function mapstrike_draw(view, layer, win) {
  if (layer.strike_cell < 0) return;
  const i = (layer.strike_cell % MAPFILE_CELLS_W) - win.col;
  const j = ((layer.strike_cell / MAPFILE_CELLS_W) | 0) - win.row;
  if (i < 0 || j < 0 || i >= win.cols || j >= win.rows) return;
  const spot = { x: win.x + i * MAPFILE_TILES_W * win.scale, y: win.y + j * MAPFILE_TILES_H * win.scale, w: MAPFILE_TILES_W * win.scale,
    h: MAPFILE_TILES_H * win.scale, top: Math.max(0, win.y - win.row * MAPFILE_TILES_H * win.scale) };
  rect_put(view, { x: spot.x - MAPSTRIKE_PAST, y: spot.y - MAPSTRIKE_PAST, w: spot.w + 2 * MAPSTRIKE_PAST, h: spot.h + 2 * MAPSTRIKE_PAST }, COLOUR_CREAM);
  rect_put(view, { x: spot.x + MAPSTRIKE_CORE, y: spot.y + MAPSTRIKE_CORE, w: spot.w - 2 * MAPSTRIKE_CORE, h: spot.h - 2 * MAPSTRIKE_CORE }, MAPSTRIKE_WHITE);
  if (layer.motion !== 0 && layer.strike_age < MAPSTRIKE_BOLT_MS) zigzag_put(view, win.scale >= MAPWEATHER_REACH_SCALE ? REACH : WHOLE, spot);
}
