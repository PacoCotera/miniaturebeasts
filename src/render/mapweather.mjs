// The weather on the map (docs/map.md, row 7, 9 and 29), laid over the land render/mapland.mjs has drawn, for the window render/map.mjs
// hands it: the storm's dark over the places its columns cover, the cells a strike is aimed at, the band's two edges, its bolt and the
// way it moves. Two entries: mapweather_under before the marks (what darkens the land) and mapweather_over after them (what is drawn on
// top). The same two draw the reach, the whole land and the start map's would-be band; only the window differs. The band comes in a
// record main fills each draw (state/weather.mjs weather_band_read, rules/weather.mjs weather_band_preview); render reads no rules.
// Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H, BAYER4 } from '../data/walk.mjs';
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import {
  MAPPIECE_ARROW_E_20, MAPPIECE_ARROW_W_20, MAPSTORM_DASH_ON, MAPSTORM_DASH_OFF, MAPSTORM_BOLT_TOP, MAPSTORM_AIM_LEVEL, MAPSTORM_YELLOW,
} from '../data/map.mjs';
import { BAND_W } from '../data/weather.mjs';
import { weather_band_covers } from '../state/weather.mjs';
import { strike_ms_cell, strike_stray_map_cell } from '../state/strike.mjs';
import { blit_raw } from './blit.mjs';
import { dash_line } from './mapdash.mjs';
import { mark_blit } from './mapmarks.mjs';
import { maprain_draw } from './maprain.mjs';

const KEEP_STONE = 180;   // the one number the map's storm leaves as it is: the walk's table makes the far path a river (the walk keeps it)
const EDGE_DASH = { on: MAPSTORM_DASH_ON, off: MAPSTORM_DASH_OFF };
const land = { x: 0, y: 0, w: 0, h: 0 };   // the land in view, found once a draw (land_rect)
const rain_box = { x: 0, y: 0, w: 0, h: 0 };   // the band's part of it, where the rain falls

// The record the layer is drawn from, made once: storm (the light's 256 table that shades a pixel under the band) and bolt (the weather
// art's yellow bolt, 0 where clear), both bound once after the files are loaded (main-load.mjs); band: { on, west, dir, heading } as the
// reads say, filled before each draw; rain: the weather art's rain piece; now and motion: the page's clock for what falls and what flashes,
// and strike_cell and strike_age: the strike landing on the map, its cell and its age in ms (-1 for none), and the band's beat flashes
// (flash_n of them: their cells and the times they began, the fx record's own arrays), all filled by main-fx.mjs.
export function mapweather_new() {
  return {
    storm: null, bolt: null, rain: null, now: 0, motion: 0, strike_cell: -1, strike_age: -1, band: { on: 0, west: 0, dir: 0, heading: 0 },
    flash_n: 0, flash_cell: null, flash_at: null,
  };
}

// The part of the window that is land and in the view, in `out`: the rectangle the edges and the bolt are drawn in (a window past the
// land's edge shows the map's dark there, which the storm does not mark).
function land_rect(win, out) {
  const width = MAPFILE_TILES_W * win.scale;
  const height = MAPFILE_TILES_H * win.scale;
  const left = Math.max(win.col, 0);
  const top = Math.max(win.row, 0);
  const right = Math.min(win.col + win.cols, MAPFILE_CELLS_W);
  const bottom = Math.min(win.row + win.rows, MAPFILE_CELLS_H);
  const x = Math.max(0, win.x + (left - win.col) * width);
  const y = Math.max(0, win.y + (top - win.row) * height);
  out.x = x;
  out.y = y;
  out.w = Math.min(VIEW_W, win.x + (right - win.col) * width) - x;
  out.h = Math.min(VIEW_H, win.y + (bottom - win.row) * height) - y;
}

// Every pixel of the place at (col, row), clipped to the view, through the storm table: one lookup on the pixel the land drew,
// seen, soft edge and told alike.
function place_shade(view, storm, win, col, row) {
  const width = MAPFILE_TILES_W * win.scale;
  const height = MAPFILE_TILES_H * win.scale;
  const x = win.x + (col - win.col) * width;
  const y = win.y + (row - win.row) * height;
  for (let j = Math.max(0, y); j < Math.min(VIEW_H, y + height); j++) {
    for (let i = Math.max(0, x); i < Math.min(VIEW_W, x + width); i++) {
      const at = j * VIEW_W + i;
      if (view[at] !== KEEP_STONE) view[at] = storm[view[at]];
    }
  }
}

// The dark: each place of the window in a column the band covers that the map tells. A place that is not told, or off
// the land, stays the map's dark.
function dark_draw(view, layer, map, win) {
  const band = layer.band;
  for (let i = 0; i < win.cols; i++) {
    const col = win.col + i;
    if (col < 0 || col >= MAPFILE_CELLS_W || !weather_band_covers(band.on, band.west, col)) continue;
    for (let j = 0; j < win.rows; j++) {
      const row = win.row + j;
      const told = row >= 0 && row < MAPFILE_CELLS_H && map.ok === 1 && map.told[row * MAPFILE_CELLS_W + col] === 1;
      if (told) place_shade(view, layer.storm, win, col, row);
    }
  }
}

// The place at `cell` aimed at, when the reference's map shows it (game.rev: the fog bank hides a warned strike there): the bolt's yellow
// on the 4 x 4 ordered grid at the level in data/map.mjs over the place's rectangle, and the bolt centred on it. No outline, no blink.
function aim_draw(view, layer, game, win, cell) {
  if (cell < 0 || game.rev[cell] !== 1) return;
  const i = cell % MAPFILE_CELLS_W - win.col;
  const j = ((cell / MAPFILE_CELLS_W) | 0) - win.row;
  if (i < 0 || j < 0 || i >= win.cols || j >= win.rows) return;
  const width = MAPFILE_TILES_W * win.scale;
  const height = MAPFILE_TILES_H * win.scale;
  const x = win.x + i * width;
  const y = win.y + j * height;
  for (let py = Math.max(0, y); py < Math.min(VIEW_H, y + height); py++) {
    for (let px = Math.max(0, x); px < Math.min(VIEW_W, x + width); px++) {
      if (BAYER4[(py & 3) * 4 + (px & 3)] < MAPSTORM_AIM_LEVEL) view[py * VIEW_W + px] = MAPSTORM_YELLOW;
    }
  }
  blit_raw(view, x + ((width - layer.bolt.width) >> 1), y + ((height - layer.bolt.height) >> 1), layer.bolt, null);
}

// Under the marks: the dark, then the cell the map's warned strike waits for and the one a stray aimed at his cell does.
// loaded: the page's files (the map file, the layer's record); game: the game in play; win: the window map_draw hands the land.
export function mapweather_under(view, loaded, game, win) {
  const layer = loaded.mapweather;
  dark_draw(view, layer, loaded.map, win);
  aim_draw(view, layer, game, win, strike_ms_cell(game.strike));
  aim_draw(view, layer, game, win, strike_stray_map_cell(game.strike));
}

// The heading: the arrow of the way the band moves, its tail on the leading edge `lead`, at the middle of the land's height in view; only
// where that edge lies inside the land in view.
function heading_draw(view, loaded, dir, lead) {
  if (lead <= land.x || lead >= land.x + land.w) return;
  const piece = dir > 0 ? MAPPIECE_ARROW_E_20 : MAPPIECE_ARROW_W_20;
  const art = loaded.mapart;
  mark_blit(view, art, piece, dir > 0 ? lead : lead - art.widths[piece], land.y + ((land.h - art.heights[piece]) >> 1));
}

// The bolt centred on the band's middle, a little under the top of the land in view, when that middle lies in the land.
function bolt_draw(view, bolt, west, east) {
  const left = (west + east + 1 - bolt.width) >> 1;
  const middle = left + (bolt.width >> 1);
  if (middle >= land.x && middle < land.x + land.w) blit_raw(view, left, land.y + MAPSTORM_BOLT_TOP, bolt, null);
}

// The rain in the part of the band that lies on the land in view, for the game's own band only (the start map's would-be band has none).
function rain_over(view, layer, win, west, east) {
  if (layer.band.heading !== 1) return;
  rain_box.x = Math.max(west, land.x);
  rain_box.y = land.y;
  rain_box.w = Math.min(east + 1, land.x + land.w) - rain_box.x;
  rain_box.h = land.h;
  maprain_draw(view, layer, win, rain_box);
}

// Over the marks: the rain, then the band's two edges at its own x and x + BAND_W (rounded to a pixel once; the east one on the pixel
// before the next column), 1 px dashed from the top to the bottom of the land in view, each where it lies inside the land; the bolt; the
// heading when the record says so.
export function mapweather_over(view, loaded, win) {
  const layer = loaded.mapweather;
  const band = layer.band;
  if (band.on === 0) return;
  land_rect(win, land);
  const width = MAPFILE_TILES_W * win.scale;
  const west = Math.round(win.x + (band.west - win.col) * width);
  const east = Math.round(win.x + (band.west + BAND_W - win.col) * width) - 1;
  rain_over(view, layer, win, west, east);
  for (const x of [west, east]) {
    if (x >= land.x && x < land.x + land.w) dash_line(view, { x, y: land.y, len: land.h, vertical: 1 }, EDGE_DASH, loaded.realm.col_cream);
  }
  bolt_draw(view, layer.bolt, west, east);
  if (band.heading === 1) heading_draw(view, loaded, band.dir, band.dir > 0 ? east + 1 : west);
}
