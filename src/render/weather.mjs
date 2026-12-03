// The weather's light and look on a place, as the reference draws it (index.html drawPatchBody :5641-5660, places/src/ground.mjs, exploration/src/render/edge.mjs and view.mjs): under the storm band the
// land takes the storm table (never lighter than the night's), the side the band comes from is dark over a width that grows as it nears, with a soft edge dithered per world pixel; in the fog bank the land out of
// sight takes the fog table, with a soft edge from the true sight; rain falls in screen space and six puffs drift outside what he sees. Reads the weather through state/read-weather.mjs and
// state/read-sight.mjs; whole numbers except the two soft edges' noise, which the reference draws with floats (the edge is drawn once a frame, not a rule of the game). No LVGL call.
import { VIEW_W, VIEW_H, TILE, APRON, BAYER4 } from '../data/walk.mjs';
import { LEVEL_NIGHT } from '../data/day.mjs';
import { BAND_W, WD_BAND_X, STRIKE_OUTLINE_W, STRIKE_BLINK_MS, COLOUR_YELLOW } from '../data/weather.mjs';
import { COLOUR_CREAM } from '../data/hold.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { strike_warned_tile, strike_stray_tile } from '../state/read-strike.mjs';
import { weather_covers, weather_rain, weather_in_bank } from '../state/read-weather.mjs';
import { sight_d2 } from '../state/read-sight.mjs';
import { pagehash_start, pagehash_int, pagehash_end } from './pagehash.mjs';

const BAND_PX = 144;        // the storm band's soft edge, px (3 tiles)
const FOG_BAND_PX = 120;    // the fog's soft edge, px (2.5 tiles)
const BAND_REACH = 3;       // the band's dark side starts this many columns off
const RAIN_N = 110;
const RAIN_SEED = 7;
const PUFF_SEED = 9;
const VIEW_Y = 32;          // the page's screen row of the view's top: the puffs' dots lie on the screen's Bayer grid
const SCREEN_W = 450;
const KEEP_EXTRA = 3;       // a puff keeps off the explorer by (sight + 1.5) tiles: in halves

// The record: the tables it reads (the light's), the veil's tables over the storm and fog tables, and what this frame needs of the weather.
export function wl_new(tables) {
  const veil_storm = new Uint8Array(256);
  for (let c = 0; c < 256; c++) veil_storm[c] = tables.dark[tables.storm[c]];
  return {
    storm: tables.storm, fog: tables.fog, veil_storm: veil_storm,
    overcast: 0,      // 1 when the whole place takes the storm table (the band covers its column, by day or dusk)
    band: 0,          // 1 while the band's dark side is on screen (the soft edge is drawn per pixel)
    dark_w: 0, dark_left: 1, band_seed: 0,
    fog_on: 0, fog_cx: 0, fog_cy: 0, fog_r: 0, fog_seed: 0, px: 0, py: 0,   // px, py: his tile (picture tiles)
    d2: 0,            // the squared sight in whole tiles (state/read-sight.mjs sight_d2): 0 no limit
    rain: 0, puffs: 0, sight: 0,
  };
}

const lat_h = (i, seed) => {
  let h = (Math.imul(i + 7919, 0x9E3779B1) ^ Math.imul(seed | 0, 0x85EBCA6B)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D) >>> 0;
  return (h ^ (h >>> 12)) >>> 0;
};

function lat(i, seed) {
  return (lat_h(i, seed) & 0xffff) / 32767.5 - 1;
}

function vnoise(y, period, seed) {
  const t = y / period;
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  return lat(i, seed) * (1 - u) + lat(i + 1, seed) * u;
}

// The band's edge offset in px for a pixel row (within 1 to 2 tiles).
export function storm_wobble(py, seed) {
  return Math.round(vnoise(py, 240, seed) * 72 + vnoise(py, 96, seed ^ 0x5bd1e995) * 24);
}

// Whether the pixel takes the storm table in the band's soft edge: ds its distance from the screen side the band comes from, wob its row's offset.
export function band_hit(ds, wob, dark_w, py, px) {
  const d = dark_w + wob - ds;
  return d >= BAND_PX || (d > 0 && BAYER4[(py & 3) * 4 + (px & 3)] * BAND_PX < d * 16);
}

function fog_wobble(theta, seed) {
  const a1 = (lat(1, seed) + 1) * Math.PI;
  const a2 = (lat(2, seed) + 1) * Math.PI;
  const a3 = (lat(3, seed) + 1) * Math.PI;
  return Math.max(0, Math.round(48 * (0.5 + 0.3 * Math.sin(2 * theta + a1) + 0.2 * Math.sin(3 * theta + a2) + 0.15 * Math.sin(5 * theta + a3)) / 1.15));
}

// Whether the world pixel (px, py) takes the fog table: past the sight's radius, the table coming in over FOG_BAND_PX by the Bayer step.
export function fog_hit(wl, px, py) {
  const dx = px - wl.fog_cx;
  const dy = py - wl.fog_cy;
  const d = Math.hypot(dx, dy) - wl.fog_r - fog_wobble(Math.atan2(dy, dx), wl.fog_seed);
  return d >= FOG_BAND_PX || (d > 0 && BAYER4[(py & 3) * 4 + (px & 3)] * FOG_BAND_PX < d * 16);
}

function isqrt(n) {
  let r = 0;
  while ((r + 1) * (r + 1) <= n) r += 1;
  return r;
}

// What this frame needs of the weather over the place he is in, from the game and the clock's level. g.weather is the band and the bank; the place's column is its cell's column on the map.
export function wl_set(wl, g, level) {
  const w = g.weather;
  const col = g.cell % MAP_W;
  const by_clock = level !== LEVEL_NIGHT;   // the storm's grade is never lighter than the night, so the night keeps its own table
  wl.overcast = 0; wl.band = 0; wl.fog_on = 0; wl.rain = 0; wl.puffs = 0;
  wl.d2 = sight_d2(g);
  if (w.band_on !== 0 && by_clock && weather_covers(w, col)) wl.overcast = 1;
  if (w.band_on !== 0 && !weather_covers(w, col)) {
    const x = w.d[WD_BAND_X];
    const gap = w.band_dir > 0 ? col - (x + BAND_W) : x - (col + 1);
    if (gap >= 0 && gap < BAND_REACH && by_clock) {
      wl.band = 1;
      wl.dark_w = Math.floor((7 * Math.round((BAND_REACH - gap) * 20) + 99) / 100) * TILE;
      wl.dark_left = w.band_dir > 0 ? 1 : 0;
      wl.band_seed = Math.imul(g.cell, 7919) ^ (BAND_W * 131 + w.band_dir);
    }
  }
  if (w.band_on !== 0 && weather_rain(w, col)) wl.rain = 1;
  if (weather_in_bank(w, g.acts, g.cell) !== 0) {
    wl.fog_on = 1;
    wl.puffs = 1;
    wl.sight = isqrt(wl.d2);
    wl.px = g.x + APRON;
    wl.py = g.y + APRON;
    wl.fog_cx = wl.px * TILE + (TILE >> 1);
    wl.fog_cy = wl.py * TILE + (TILE >> 1);
    wl.fog_r = wl.sight * TILE + (TILE >> 1);
    wl.fog_seed = Math.imul(g.cell, 2654435761);
  }
}

// Whether the picture tile (tx, ty) is in the fog's sight (always, with no bank).
export function wl_sees(wl, tx, ty) {
  if (wl.fog_on === 0) return 1;
  const dx = tx - wl.px;
  const dy = ty - wl.py;
  return dx * dx + dy * dy <= wl.d2 ? 1 : 0;
}

// The table a thing standing on picture tile (tx, ty) is drawn through: `base` (the clock's) unless the storm or the fog takes the tile. cam_x: the view's left edge in picture pixels, from which the band's side is measured.
export function wl_sprite_table(wl, tx, ty, cam_x, base) {
  if (wl.overcast === 0 && wl.band === 0 && wl.fog_on === 0) return base;
  const cx = tx * TILE + (TILE >> 1);
  const cy = ty * TILE + (TILE >> 1);
  if (wl.fog_on !== 0 && wl_sees(wl, tx, ty) === 0 && fog_hit(wl, cx, cy)) return wl.fog;
  if (wl.overcast !== 0) return wl.storm;
  if (wl.band !== 0) {
    const sx = cx - cam_x;
    const ds = wl.dark_left !== 0 ? sx : VIEW_W - 1 - sx;
    if (band_hit(ds, storm_wobble(cy, wl.band_seed), wl.dark_w, cy, cx)) return wl.storm;
  }
  return base;
}

// The page's hash of two whole numbers (rules/dice.mjs' FNV with its part mixes; render keeps its own, as render/peekedge.mjs does, since it may not read rules/).
export function hash2(a, b) {
  return pagehash_end(pagehash_int(pagehash_int(pagehash_start(), a), b));
}

// One streak of the weather's rain at (x, y) of the view (a picture of palette numbers, 0 nothing).
function pic_put(view, pic, x, y) {
  for (let j = 0; j < pic.h; j++) {
    const vy = y + j;
    if (vy < 0 || vy >= VIEW_H) continue;
    for (let i = 0; i < pic.w; i++) {
      const vx = x + i;
      const c = pic.pixels[j * pic.w + i];
      if (c !== 0 && vx >= 0 && vx < VIEW_W) view[vy * VIEW_W + vx] = c;
    }
  }
}

const aimed = { x: 0, y: 0 };   // the out record of the two reads

// The colour of the outline round an aimed tile: yellow, cream on the blink's second frame; with less motion asked for it stands yellow.
export function strike_outline_colour(t_ms, motion) {
  return blink_frame(t_ms, motion) === 1 ? COLOUR_CREAM : COLOUR_YELLOW;
}

function blink_frame(t_ms, motion) {
  return motion !== 0 ? Math.floor(t_ms / STRIKE_BLINK_MS) % 2 : 0;
}

// A key for the outline's blink: 0 while no strike waits in the place `cell` (or with less motion asked for), else 1 or 2 by the
// blink's frame. It changes when the blink turns, so the page redraws then and not every frame.
export function strike_outline_beat(s, cell, t_ms, motion) {
  const waits = strike_warned_tile(s, cell, aimed) + strike_stray_tile(s, cell, aimed);
  return waits !== 0 && motion !== 0 ? 1 + blink_frame(t_ms, motion) : 0;
}

// A filled rectangle of one colour at (x, y) of the view, clipped to it.
function rect_put(view, x, y, w, h, colour) {
  for (let j = Math.max(y, 0); j < Math.min(y + h, VIEW_H); j++) {
    for (let i = Math.max(x, 0); i < Math.min(x + w, VIEW_W); i++) view[j * VIEW_W + i] = colour;
  }
}

// A frame STRIKE_OUTLINE_W wide inside the four sides of the place's tile (tx, ty); cam its picture's camera.
function outline_put(view, cam, tx, ty, colour) {
  const x = (tx + APRON) * TILE - cam.x;
  const y = (ty + APRON) * TILE - cam.y;
  rect_put(view, x, y, TILE, STRIKE_OUTLINE_W, colour);
  rect_put(view, x, y + TILE - STRIKE_OUTLINE_W, TILE, STRIKE_OUTLINE_W, colour);
  rect_put(view, x, y, STRIKE_OUTLINE_W, TILE, colour);
  rect_put(view, x + TILE - STRIKE_OUTLINE_W, y, STRIKE_OUTLINE_W, TILE, colour);
}

// The tiles of the place `cell` that a warned strike and a stray will hit, each outlined one action before the lightning lands.
export function strike_outlines_draw(view, s, cell, cam, colour) {
  if (strike_warned_tile(s, cell, aimed) === 1) outline_put(view, cam, aimed.x, aimed.y, colour);
  if (strike_stray_tile(s, cell, aimed) === 1) outline_put(view, cam, aimed.x, aimed.y, colour);
}

// Rain: 110 streaks in screen space, still under reduced motion (t_ms the clock; motion 0 stands them still).
export function rain_draw(view, art, t_ms, motion) {
  for (let i = 0; i < RAIN_N; i++) {
    const h = hash2(RAIN_SEED, i);
    const x = h % SCREEN_W;
    const sp = 300 + (h >>> 22) % 160;
    const y = (((h >>> 10) % VIEW_H) + (motion !== 0 ? Math.floor((t_ms * sp) / 1000) : 0)) % VIEW_H;
    pic_put(view, art.rain, x, y);
  }
}

// One puff: its dots on the screen's Bayer grid at its origin's phase, the colour of the fog table's lightest tone.
function puff_dots(view, art, i, px, py) {
  const p = art.puffs[i];
  const ax = px & 3;
  const ay = (py + VIEW_Y) & 3;
  for (let y = 0; y < p.h; y++) {
    const vy = py + y;
    if (vy < 0 || vy >= VIEW_H) continue;
    for (let x = 0; x < p.w; x++) {
      const vx = px + x;
      if (vx < 0 || vx >= VIEW_W) continue;
      if (BAYER4[((y + ay) & 3) * 4 + ((x + ax) & 3)] < p.share[y * p.w + x]) view[vy * VIEW_W + vx] = art.puff_tone;
    }
  }
}

// Six drifting puffs over the fogged area, never over what he sees: a puff within (sight + 1.5) tiles of him is left out. (pl_x, pl_y): his tile's middle on the view.
export function puffs_draw(view, art, wl, pl_x, pl_y, t_ms, motion) {
  const d = motion !== 0 ? Math.floor((t_ms / 1000) * 9) : 0;
  const keep = wl.sight * TILE + (TILE >> 1) * KEEP_EXTRA;   // (sight + 1.5) tiles
  for (let i = 0; i < art.puffs.length; i++) {
    const h = hash2(PUFF_SEED, i);
    const px = ((h % 600) + d * (1 + (i % 2))) % 600 - 96;
    const py = 20 + (h >>> 12) % 460;
    const p = art.puffs[i];
    const ex = Math.max(Math.abs(px + p.w / 2 - pl_x) - p.w / 2, 0);
    const ey = Math.max(Math.abs(py + p.h / 2 - pl_y) - p.h / 2, 0);
    if (ex * ex + ey * ey < keep * keep) continue;
    puff_dots(view, art, i, px, py);
  }
}
