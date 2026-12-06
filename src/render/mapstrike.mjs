// The strike landing on the map (the reference's :5458-5460), laid over the band and before the fog as the reference draws it: a cream
// square past the place with a white core for MAPSTRIKE_MS and, for the first MAPSTRIKE_BOLT_MS, the bolt's zig-zag from the top of the
// land down to the place (only with motion; the square alone with less asked for). The zig-zag is the place's own line at the reach
// sizes (cream, with a white core line) and the map's thinner one at the whole land. The layer's record says which cell and how old
// (main-fx.mjs). Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { MAPFILE_CELLS_W, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import {
  MAPSTRIKE_BOLT_MS, MAPSTRIKE_PAST, MAPSTRIKE_CORE, MAPSTRIKE_WHITE, MAPSTRIKE_LEG_MIN, MAPSTRIKE_REACH_LEGS, MAPSTRIKE_REACH_DIV,
  MAPSTRIKE_REACH_SWING, MAPSTRIKE_REACH_WIDTH, MAPSTRIKE_WHOLE_LEGS, MAPSTRIKE_WHOLE_DIV, MAPSTRIKE_WHOLE_SWING, MAPSTRIKE_WHOLE_WIDTH,
  MAPWEATHER_REACH_SCALE,
} from '../data/map.mjs';
import { COLOUR_CREAM } from '../data/hold.mjs';

// A line's stroke: the squares it is stamped with (width), the pixels it is moved across (shift) and its colour.
const CORE_STROKE = { width: 1, shift: 1, colour: MAPSTRIKE_WHITE };

// The zig-zag at each size: the legs, the share of the way down a leg takes (1 / div), the swing from the place's middle, the cream stroke
// and whether the white core line runs beside it.
const REACH = {
  legs: MAPSTRIKE_REACH_LEGS, div: MAPSTRIKE_REACH_DIV, swing: MAPSTRIKE_REACH_SWING, cored: 1,
  cream: { width: MAPSTRIKE_REACH_WIDTH, shift: 0, colour: COLOUR_CREAM },
};
const WHOLE = {
  legs: MAPSTRIKE_WHOLE_LEGS, div: MAPSTRIKE_WHOLE_DIV, swing: MAPSTRIKE_WHOLE_SWING, cored: 0,
  cream: { width: MAPSTRIKE_WHOLE_WIDTH, shift: 0, colour: COLOUR_CREAM },
};

// A square `side` wide with its top left at (x, y), one colour, clipped to the view.
function square_stamp(view, x, y, side, colour) {
  for (let py = Math.max(0, y); py < Math.min(VIEW_H, y + side); py++) {
    for (let px = Math.max(0, x); px < Math.min(VIEW_W, x + side); px++) view[py * VIEW_W + px] = colour;
  }
}

// The place `spot` grown by `grow` pixels on every side (shrunk when it is negative), filled with one colour, clipped to the view.
function spot_fill(view, spot, grow, colour) {
  for (let y = Math.max(0, spot.y - grow); y < Math.min(VIEW_H, spot.y + spot.h + grow); y++) {
    for (let x = Math.max(0, spot.x - grow); x < Math.min(VIEW_W, spot.x + spot.w + grow); x++) view[y * VIEW_W + x] = colour;
  }
}

// A line from (x0, y0) to (x1, y1) as squares of the stroke's width stamped one pixel apart along its longer way, moved by its shift.
function line_put(view, line, stroke) {
  const steps = Math.max(Math.abs(line.x1 - line.x0), Math.abs(line.y1 - line.y0), 1);
  for (let step = 0; step <= steps; step++) {
    const x = line.x0 + stroke.shift + Math.round(((line.x1 - line.x0) * step) / steps) - (stroke.width >> 1);
    square_stamp(view, x, line.y0 + Math.round(((line.y1 - line.y0) * step) / steps), stroke.width, stroke.colour);
  }
}

// The zig-zag from the top of the land (spot.top) down to the middle row of the place `spot` ({ x, y, w, h, top }): legs that swing from
// side to side of the place's middle, each as long as a share of the way down but not shorter than MAPSTRIKE_LEG_MIN.
function zigzag_put(view, look, spot) {
  const end = spot.y + (spot.h >> 1);
  const leg = Math.max(MAPSTRIKE_LEG_MIN, (spot.y - spot.top) / look.div);
  const line = { x0: spot.x + (spot.w >> 1) + look.swing, y0: spot.top, x1: 0, y1: 0 };
  for (let k = 0; k < look.legs && line.y0 < end; k++) {
    line.x1 = spot.x + (spot.w >> 1) + (k % 2 === 1 ? look.swing : -look.swing);
    line.y1 = Math.min(end, Math.round(line.y0 + leg));
    line_put(view, line, look.cream);
    if (look.cored === 1) line_put(view, line, CORE_STROKE);
    line.x0 = line.x1;
    line.y0 = line.y1;
  }
}

// The strike on the window `win` as the layer's record `layer` says (layer.strike_cell, layer.strike_age: -1 for none, layer.motion):
// nothing when none has landed or its place is off the window.
export function mapstrike_draw(view, layer, win) {
  if (layer.strike_cell < 0) return;
  const i = (layer.strike_cell % MAPFILE_CELLS_W) - win.col;
  const j = ((layer.strike_cell / MAPFILE_CELLS_W) | 0) - win.row;
  if (i < 0 || j < 0 || i >= win.cols || j >= win.rows) return;
  const width = MAPFILE_TILES_W * win.scale;
  const height = MAPFILE_TILES_H * win.scale;
  const spot = { x: win.x + i * width, y: win.y + j * height, w: width, h: height, top: Math.max(0, win.y - win.row * height) };
  spot_fill(view, spot, MAPSTRIKE_PAST, COLOUR_CREAM);
  spot_fill(view, spot, -MAPSTRIKE_CORE, MAPSTRIKE_WHITE);
  const look = win.scale >= MAPWEATHER_REACH_SCALE ? REACH : WHOLE;
  if (layer.motion !== 0 && layer.strike_age < MAPSTRIKE_BOLT_MS) zigzag_put(view, look, spot);
}
