// The weather's light and look on a place, as the reference draws it (index.html drawPatchBody :5641-5660, places/src/ground.mjs,
// exploration/src/render/edge.mjs and view.mjs): under the storm band the land takes the storm table (never lighter than the night's), the
// side the band comes from is dark over a width that grows as it nears, with a soft edge dithered per world pixel; in the fog bank the land
// out of sight takes the fog table, with a soft edge from the true sight; rain falls in screen space and six puffs drift outside what he
// sees. Reads the weather through state/weather.mjs and state/night.mjs; whole numbers except the two soft edges' noise, which
// the reference draws with floats (the edge is drawn once a frame, not a rule of the game). No LVGL call.
import { VIEW_W, VIEW_H, TILE, APRON, BAYER4 } from '../data/walk.mjs';
import { LEVEL_NIGHT, LEVEL_DUSK } from '../data/day.mjs';
import { steps_set } from '../data/light-steps.mjs';
import {
  STORM_DAY_OUT, STORM_DUSK_OUT, BAND_W, WD_BAND_X, SIGHT_FOG_SQ,
  STRIKE_OUTLINE_W, STRIKE_BLINK_MS, COLOUR_YELLOW, COLOUR_WHITE, PSTRIKE_BOLT_MS, PSTRIKE_LEGS, PSTRIKE_LEG,
  PSTRIKE_SWING, PSTRIKE_START, PSTRIKE_THICK, PSTRIKE_RING, PSTRIKE_GROW_MS, PSTRIKE_STILL,
} from '../data/weather.mjs';
import { COLOUR_CREAM } from '../data/hold.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { strike_warned_tile, strike_stray_tile } from '../state/strike.mjs';
import { weather_covers, weather_rain, weather_in_bank } from '../state/weather.mjs';
import { sight_d2 } from '../state/night.mjs';
import { dice_start, dice_int, dice_end } from '../data/dice-hash.mjs';
import { rect } from './blit.mjs';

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
  const veil_storm = veil_made(tables.dark, tables.storm, STORM_DAY_OUT, new Uint8Array(256));
  return {
    storm: tables.storm, fog: tables.fog, veil_storm: veil_storm,
    storm_day: tables.storm, dark: tables.dark,
    veil_dusk: 0,     // 1 while veil_storm is made over the dusk's table (storm_pick), 0 over the day's
    fog_day: tables.fog,
    fog_step: 0,      // 0 by day, 1 at dusk, 2 at night: the bank's table (weather art) and the puff's number go by it
    overcast: 0,      // 1 when the whole place takes the storm table (the band covers its column, by day or dusk)
    band: 0,          // 1 while the band's dark side is on screen (the soft edge is drawn per pixel)
    dark_w: 0, dark_left: 1, band_seed: 0, band_y: 0,   // band_y: picture rows to his own (the place next door)
    fog_on: 0, fog_cx: 0, fog_cy: 0, fog_r: 0, fog_seed: 0, px: 0, py: 0,   // px, py: his tile (picture tiles)
    d2: 0,            // the squared sight in whole tiles (state/night.mjs sight_d2): 0 no limit
    night_d2: 0,      // the night's squared sight whatever the picture (the change-over's signs: wild-marks.mjs)
    rain: 0, puffs: 0, sight: 0,
  };
}

// What a number looks like under the storm out of his sight: the dark table over the storm's, then the water's and the moss's answers.
function veil_made(dark, storm, steps, into) {
  for (let colour = 0; colour < 256; colour++) into[colour] = dark[storm[colour]];
  steps_set(into, steps);
  return into;
}

const lat_h = (i, seed) => {
  let hash = (Math.imul(i + 7919, 0x9E3779B1) ^ Math.imul(seed | 0, 0x85EBCA6B)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 15), 0x2C1B3C6D) >>> 0;
  return (hash ^ (hash >>> 12)) >>> 0;
};

function lat(i, seed) {
  return (lat_h(i, seed) & 0xffff) / 32767.5 - 1;
}

function vnoise(y, period, seed) {
  const scaled = y / period;
  const i = Math.floor(scaled);
  const fraction = scaled - i;
  const smooth = fraction * fraction * (3 - 2 * fraction);
  return lat(i, seed) * (1 - smooth) + lat(i + 1, seed) * smooth;
}

// The band's edge offset in px for a pixel row (within 1 to 2 tiles).
export function storm_wobble(py, seed) {
  return Math.round(vnoise(py, 240, seed) * 72 + vnoise(py, 96, seed ^ 0x5bd1e995) * 24);
}

// Whether the pixel takes the storm table in the band's soft edge: ds its distance from the screen side the band
// comes from, wob its row's offset.
export function band_hit(ds, wob, dark_w, py, px) {
  const depth = dark_w + wob - ds;
  return depth >= BAND_PX || (depth > 0 && BAYER4[(py & 3) * 4 + (px & 3)] * BAND_PX < depth * 16);
}

function fog_wobble(theta, seed) {
  const a1 = (lat(1, seed) + 1) * Math.PI;
  const a2 = (lat(2, seed) + 1) * Math.PI;
  const a3 = (lat(3, seed) + 1) * Math.PI;
  return Math.max(
    0, Math.round(48 * (0.5 + 0.3 * Math.sin(2 * theta + a1) + 0.2 * Math.sin(3 * theta + a2) + 0.15 * Math.sin(5 * theta + a3)) / 1.15)
  );
}

// How far past the fog's wobbling edge the world pixel (px, py) lies (below 0 inside).
function fog_depth(wl, px, py) {
  const dx = px - wl.fog_cx;
  const dy = py - wl.fog_cy;
  return Math.hypot(dx, dy) - wl.fog_r - fog_wobble(Math.atan2(dy, dx), wl.fog_seed);
}

// Whether the world pixel (px, py) takes the fog table: past the sight's radius, the table coming in over FOG_BAND_PX by the Bayer step.
export function fog_hit(wl, px, py) {
  const depth = fog_depth(wl, px, py);
  return depth >= FOG_BAND_PX || (depth > 0 && BAYER4[(py & 3) * 4 + (px & 3)] * FOG_BAND_PX < depth * 16);
}

function isqrt(value) {
  let root = 0;
  while ((root + 1) * (root + 1) <= value) root += 1;
  return root;
}

// What this frame needs of the weather over the place he is in, from the game and the clock's level. game.weather is the band and the bank;
// the place's column is its cell's column on the map. art: the weather art (null before it is loaded: the day's fog table then).
export function wl_set(wl, game, level, art) {
  const weather = game.weather;
  const col = game.cell % MAP_W;
  const by_clock = level !== LEVEL_NIGHT;   // the storm's grade is never lighter than the night, so the night keeps its own table
  wl.overcast = 0; wl.band = 0; wl.fog_on = 0; wl.rain = 0; wl.puffs = 0;
  const bank = weather_in_bank(weather, game.acts, game.cell);
  // the night picture: the night reach whatever the clock; any other picture: the fog's reach in the bank, else none, whatever the clock
  wl.d2 = level === LEVEL_NIGHT ? sight_d2(game, 1) : bank !== 0 ? SIGHT_FOG_SQ : 0;
  wl.night_d2 = sight_d2(game, 1);
  fog_pick(wl, level, art);
  storm_pick(wl, level, art);
  if (weather.band_on !== 0) {
    if (weather_covers(weather, col)) wl.overcast = by_clock ? 1 : 0;
    else if (by_clock) band_set(wl, game, weather, col);
    if (weather_rain(weather, col)) wl.rain = 1;
  }
  if (bank !== 0) fog_set(wl, game);
}

// The table the storm draws through by the light: at dusk the weather art's own whole table (the day's is never right for it), else the
// light pack's, and the veil's over it (the one table, made again only when the light turns between the two).
function storm_pick(wl, level, art) {
  const dusk = level === LEVEL_DUSK && art !== null;
  wl.storm = dusk ? art.storm_dusk : wl.storm_day;
  const now = dusk ? 1 : 0;
  if (wl.veil_dusk !== now) veil_made(wl.dark, wl.storm, dusk ? STORM_DUSK_OUT : STORM_DAY_OUT, wl.veil_storm);
  wl.veil_dusk = now;
}

// The fog bank's table and its puff's number by the light: the day's, the dusk's or the night's (the weather art's, once it is loaded).
function fog_pick(wl, level, art) {
  wl.fog_step = level === LEVEL_NIGHT ? 2 : level === LEVEL_DUSK ? 1 : 0;
  wl.fog = wl.fog_day;
  if (art === null) return;
  if (wl.fog_step === 1) wl.fog = art.fog_dusk;
  if (wl.fog_step === 2) wl.fog = art.fog_night;
}

// The band's dark edge on a place beside the band's own columns, when it is within reach of its side.
function band_set(wl, game, weather, col) {
  const x = weather.values[WD_BAND_X];
  const gap = weather.band_dir > 0 ? col - (x + BAND_W) : x - (col + 1);
  if (gap < 0 || gap >= BAND_REACH) return;
  wl.band = 1;
  wl.dark_w = Math.floor((7 * Math.round((BAND_REACH - gap) * 20) + 99) / 100) * TILE;
  wl.dark_left = weather.band_dir > 0 ? 1 : 0;
  wl.band_seed = Math.imul(game.cell, 7919) ^ (BAND_W * 131 + weather.band_dir);
}

// The fog bank round him: its sight, its centre and its radius in picture pixels.
function fog_set(wl, game) {
  wl.fog_on = 1;
  wl.puffs = 1;
  wl.sight = isqrt(wl.d2);
  wl.px = game.x + APRON;
  wl.py = game.y + APRON;
  wl.fog_cx = wl.px * TILE + (TILE >> 1);
  wl.fog_cy = wl.py * TILE + (TILE >> 1);
  wl.fog_r = wl.sight * TILE + (TILE >> 1);
  wl.fog_seed = Math.imul(game.cell, 2654435761);
}

// Whether the picture tile (tx, ty) is in the fog's sight (always, with no bank).
export function wl_sees(wl, tx, ty) {
  if (wl.fog_on === 0) return 1;
  const dx = tx - wl.px;
  const dy = ty - wl.py;
  return dx * dx + dy * dy <= wl.d2 ? 1 : 0;
}

// The table a thing standing on picture tile (tx, ty) is drawn through: `base` (the clock's) unless the storm or the fog takes the tile.
// cam_x: the view's left edge in picture pixels, from which the band's side is measured.
export function wl_sprite_table(wl, tx, ty, cam_x, base) {
  if (wl.overcast === 0 && wl.band === 0 && wl.fog_on === 0) return base;
  const cx = tx * TILE + (TILE >> 1);
  const cy = ty * TILE + (TILE >> 1);
  if (wl.fog_on !== 0 && wl_sees(wl, tx, ty) === 0 && fog_depth(wl, cx, cy) * 2 >= FOG_BAND_PX) return wl.fog;
  if (wl.overcast !== 0) return wl.storm;
  return wl.band !== 0 && band_covers(wl, cx - cam_x, cy) ? wl.storm : base;
}

// Whether the band's dark edge takes the thing standing at the point (cy) of the picture, `sx` its x on the screen: when the edge is
// half over it (the dot pattern at the tile's middle is never a fair read of it), as the fog's is in wl_sprite_table.
function band_covers(wl, sx, cy) {
  const ds = wl.dark_left !== 0 ? sx : VIEW_W - 1 - sx;
  return (wl.dark_w + storm_wobble(cy, wl.band_seed) - ds) * 2 >= BAND_PX;
}

// The page's hash of two whole numbers (the dice's FNV with its part mixes, data/dice-hash.mjs).
export function hash2(first, second) {
  return dice_end(dice_int(dice_int(dice_start(), first), second));
}

// One streak of the weather's rain at (x, y) of the view (a picture of palette numbers, 0 nothing).
function pic_put(view, pic, x, y) {
  for (let j = 0; j < pic.height; j++) {
    const vy = y + j;
    if (vy < 0 || vy >= VIEW_H) continue;
    for (let i = 0; i < pic.width; i++) {
      const vx = x + i;
      const colour = pic.pixels[j * pic.width + i];
      if (colour !== 0 && vx >= 0 && vx < VIEW_W) view[vy * VIEW_W + vx] = colour;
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
export function strike_outline_beat(strike, cell, t_ms, motion) {
  const waits = strike_warned_tile(strike, cell, aimed) + strike_stray_tile(strike, cell, aimed);
  return waits !== 0 && motion !== 0 ? 1 + blink_frame(t_ms, motion) : 0;
}

// A filled rectangle of one colour at (x, y) of the view, clipped to it.
function rect_put(view, box, colour) {
  const { x, y, w: width, h: height } = box;
  for (let j = Math.max(y, 0); j < Math.min(y + height, VIEW_H); j++) {
    for (let i = Math.max(x, 0); i < Math.min(x + width, VIEW_W); i++) view[j * VIEW_W + i] = colour;
  }
}

// A frame STRIKE_OUTLINE_W wide inside the four sides of the place's tile (tx, ty); cam its picture's camera.
function outline_put(view, cam, tx, ty, colour) {
  const x = (tx + APRON) * TILE - cam.x;
  const y = (ty + APRON) * TILE - cam.y;
  rect_put(view, rect(x, y, TILE, STRIKE_OUTLINE_W), colour);
  rect_put(view, rect(x, y + TILE - STRIKE_OUTLINE_W, TILE, STRIKE_OUTLINE_W), colour);
  rect_put(view, rect(x, y, STRIKE_OUTLINE_W, TILE), colour);
  rect_put(view, rect(x + TILE - STRIKE_OUTLINE_W, y, STRIKE_OUTLINE_W, TILE), colour);
}

// The tiles of the place `cell` that a warned strike and a stray will hit, each outlined one action before the lightning lands.
export function strike_outlines_draw(view, strike, cell, cam, colour) {
  if (strike_warned_tile(strike, cell, aimed) === 1) outline_put(view, cam, aimed.x, aimed.y, colour);
  if (strike_stray_tile(strike, cell, aimed) === 1) outline_put(view, cam, aimed.x, aimed.y, colour);
}

// The strokes of the strike: a square `size` wide stamped along a line, moved `shift` px right, and its colour.
const BOLT_STROKE = { size: PSTRIKE_THICK, shift: 0, colour: COLOUR_CREAM };
const CORE_STROKE = { size: 1, shift: 1, colour: COLOUR_WHITE };
const RING_STROKE = { size: 1, shift: 0, colour: COLOUR_YELLOW };

// A line from (x0, y0) to (x1, y1) with the stroke's square stamped along it (Bresenham, as the reference's pline), clipped to the view.
function line_put(view, line, stroke) {
  let { x0, y0 } = line;
  const dx = Math.abs(line.x1 - x0);
  const dy = -Math.abs(line.y1 - y0);
  const sx = x0 < line.x1 ? 1 : -1;
  const sy = y0 < line.y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    rect_put(view, rect(x0 + stroke.shift, y0, stroke.size, stroke.size), stroke.colour);
    if (x0 === line.x1 && y0 === line.y1) return;
    const twice = 2 * err;
    if (twice >= dy) { err += dy; x0 += sx; }
    if (twice <= dx) { err += dx; y0 += sy; }
  }
}

// The eight pixels the midpoint circle makes of one octant step (x, y) about `centre`.
function octants_put(view, centre, x, y) {
  for (let side = -1; side <= 1; side += 2) {
    for (let flip = -1; flip <= 1; flip += 2) {
      rect_put(view, rect(centre.x + side * x, centre.y + flip * y, 1, 1), RING_STROKE.colour);
      rect_put(view, rect(centre.x + side * y, centre.y + flip * x, 1, 1), RING_STROKE.colour);
    }
  }
}

// A one pixel circle of radius about `centre` by the midpoint rule, clipped to the view.
function circle_put(view, centre, radius) {
  let x = radius;
  let y = 0;
  let err = 1 - radius;
  while (x >= y) {
    octants_put(view, centre, x, y);
    y += 1;
    if (err < 0) err += 2 * y + 1;
    else { x -= 1; err += 2 * (y - x) + 1; }
  }
}

// The bolt of a strike on the tile middle (x, y): from the view's top, legs that swing to either side of the middle, in cream with a white
// core line one pixel right of it.
function bolt_put(view, x, y) {
  const line = { x0: x + PSTRIKE_START, y0: 0, x1: 0, y1: 0 };
  for (let leg = 0; line.y0 < y && leg < PSTRIKE_LEGS; leg++) {
    line.x1 = x + (leg % 2 === 1 ? PSTRIKE_SWING : -PSTRIKE_SWING);
    line.y1 = Math.min(y, line.y0 + PSTRIKE_LEG);
    line_put(view, line, BOLT_STROKE);
    line_put(view, line, CORE_STROKE);
    line.x0 = line.x1;
    line.y0 = line.y1;
  }
}

// The strikes that landed on tiles of the place `fx` holds (fx.pstrike_*), each with its bolt for PSTRIKE_BOLT_MS (all along with less
// motion asked for) and its 2 px yellow ring. `cam` is the picture's camera, `clock` { now, motion }.
export function strike_bolts_draw(view, fx, cam, clock) {
  for (let i = 0; i < fx.pstrike_n; i++) {
    const age = clock.now - fx.pstrike_at[i];
    const middle = {
      x: (fx.pstrike_x[i] + APRON) * TILE + (TILE >> 1) - cam.x,
      y: (fx.pstrike_y[i] + APRON) * TILE + (TILE >> 1) - cam.y,
    };
    if (age < PSTRIKE_BOLT_MS || clock.motion === 0) bolt_put(view, middle.x, middle.y);
    const radius = clock.motion !== 0 ? PSTRIKE_RING + Math.floor(age / PSTRIKE_GROW_MS) : PSTRIKE_STILL;
    circle_put(view, middle, radius);
    circle_put(view, middle, radius - 1);
  }
}

// What a strike draws over the place, in the reference's order: the outline of the tiles aimed at, then the bolts and rings of the strikes
// that have landed. `port` is the picture's camera and view, `sc` the scene ({ game, fx, now, motion }).
export function strike_over(port, sc) {
  strike_outlines_draw(port.pixels, sc.game.strike, sc.game.cell, port, strike_outline_colour(sc.now, sc.motion));
  strike_bolts_draw(port.pixels, sc.fx, port, sc);
}

// Rain: 110 streaks in screen space, still under reduced motion (t_ms the clock; motion 0 stands them still).
export function rain_draw(view, art, t_ms, motion) {
  for (let i = 0; i < RAIN_N; i++) {
    const hash = hash2(RAIN_SEED, i);
    const x = hash % SCREEN_W;
    const sp = 300 + (hash >>> 22) % 160;
    const y = (((hash >>> 10) % VIEW_H) + (motion !== 0 ? Math.floor((t_ms * sp) / 1000) : 0)) % VIEW_H;
    pic_put(view, art.rain, x, y);
  }
}

// One puff: its dots on the screen's Bayer grid at its origin's phase, in the light's number `tone` (day, dusk or night).
function puff_dots(view, puff, px, py, tone) {
  const ax = px & 3;
  const ay = (py + VIEW_Y) & 3;
  for (let y = 0; y < puff.height; y++) {
    const vy = py + y;
    if (vy < 0 || vy >= VIEW_H) continue;
    for (let x = 0; x < puff.width; x++) {
      const vx = px + x;
      if (vx < 0 || vx >= VIEW_W) continue;
      if (BAYER4[((y + ay) & 3) * 4 + ((x + ax) & 3)] < puff.share[y * puff.width + x]) view[vy * VIEW_W + vx] = tone;
    }
  }
}

// Six drifting puffs over the fogged area, never over what he sees: a puff within (sight + 1.5) tiles of him is left out. `him` = { x, y }:
// his tile's middle on the view; `clock` = { now, motion } (the scene's own two numbers).
export function puffs_draw(view, art, wl, him, clock) {
  const { now: t_ms, motion } = clock;
  const drift = motion !== 0 ? Math.floor((t_ms / 1000) * 9) : 0;
  const keep = wl.sight * TILE + (TILE >> 1) * KEEP_EXTRA;   // (sight + 1.5) tiles
  for (let i = 0; i < art.puffs.length; i++) {
    const hash = hash2(PUFF_SEED, i);
    const px = ((hash % 600) + drift * (1 + (i % 2))) % 600 - 96;
    const py = 20 + (hash >>> 12) % 460;
    const puff = art.puffs[i];
    const ex = Math.max(Math.abs(px + puff.width / 2 - him.x) - puff.width / 2, 0);
    const ey = Math.max(Math.abs(py + puff.height / 2 - him.y) - puff.height / 2, 0);
    if (ex * ex + ey * ey < keep * keep) continue;
    puff_dots(view, puff, px, py, art.puff_tones[wl.fog_step]);
  }
}
