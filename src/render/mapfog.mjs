// The fog bank on the map, laid over everything the map has drawn so far (the reference draws it after the marks, the band and the strike,
// and before the trail, the flag and him; render/map.mjs calls it in that place). Place by place: a place whose middle lies within
// MAPFOG_OUT of the bank's centre takes the fog colour on the 4 x 4 ordered grid, half the pixels in the core and a quarter in the rim.
// Our own blitter, no LVGL call. Whole numbers only in the pixels.
import { VIEW_W, VIEW_H, BAYER4 } from '../data/walk.mjs';
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import { MAPFOG_COLOUR, MAPFOG_OUT, MAPFOG_CORE, MAPFOG_CORE_LEVEL, MAPFOG_RIM_LEVEL } from '../data/map.mjs';
import { WD_BANK_X, WD_BANK_Y } from '../data/weather.mjs';
import { weather_bank_active } from '../state/weather.mjs';

// The grid's steps under `level` of the place at (x, y), width x height pixels, clipped to the view.
function place_dither(view, box, level) {
  for (let py = Math.max(0, box.y); py < Math.min(VIEW_H, box.y + box.h); py++) {
    for (let px = Math.max(0, box.x); px < Math.min(VIEW_W, box.x + box.w); px++) {
      if (BAYER4[(py & 3) * 4 + (px & 3)] < level) view[py * VIEW_W + px] = MAPFOG_COLOUR;
    }
  }
}

// The grid level the bank gives the place at (col, row), 0 for none: the place is off the land or its middle is past the bank's reach.
function place_level(bank, col, row) {
  if (col < 0 || row < 0 || col >= MAPFILE_CELLS_W || row >= MAPFILE_CELLS_H) return 0;
  const away = Math.hypot(col + 0.5 - bank.x, row + 0.5 - bank.y);
  if (away >= MAPFOG_OUT) return 0;
  return away < MAPFOG_CORE ? MAPFOG_CORE_LEVEL : MAPFOG_RIM_LEVEL;
}

// The bank over the places of the window `win` (the places in view). Nothing when this expedition has no bank or its action is not reached.
export function mapfog_draw(view, game, win) {
  const weather = game.weather;
  if (!weather_bank_active(weather, game.acts)) return;
  const bank = { x: weather.values[WD_BANK_X], y: weather.values[WD_BANK_Y] };
  const box = { x: 0, y: 0, w: MAPFILE_TILES_W * win.scale, h: MAPFILE_TILES_H * win.scale };
  for (let j = 0; j < win.rows; j++) {
    for (let i = 0; i < win.cols; i++) {
      const level = place_level(bank, win.col + i, win.row + j);
      if (level === 0) continue;
      box.x = win.x + i * box.w;
      box.y = win.y + j * box.h;
      place_dither(view, box, level);
    }
  }
}
