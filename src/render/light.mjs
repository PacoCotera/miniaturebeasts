// The day's light on the world picture: which table each layer is drawn through at the clock's level (clear, dusk, night), and the night's
// lamp. By day nothing, but for the rewrite's own grades of dawn, morning and afternoon (light_part_table); at dusk the land, the props and
// the crowns take the dusk grade and the veil is a flat step darker; at night the ground and the props take the night grade, a tree's trunk
// and every crown the crown grade, the veil keeps its dither over the dark step of the night table, and the land past the lamp goes dark.
// The explorer (and what he carries) is drawn through the dusk's own colour at dusk and at night, so he does not vanish. Every grade is
// parity/bake-day-light.mjs's. Whole numbers only; writes palette numbers into the view picture; no LVGL call.
import { partner_lights, partner_glow_reach } from '../state/partner-lights.mjs';
import { VIEW_W, VIEW_H, BAYER4, TILE } from '../data/walk.mjs';
import { scratch_sprites as other } from './scratch.mjs';
import {
  LEVEL_NIGHT, LEVEL_DUSK, LEVEL_CLEAR, LAMP_R, LAMP_BAND, PART_DAWN, PART_MORNING, PART_AFTERNOON, PART_DUSK, PART_NIGHT,
  DAY_LIGHT, DAY_PART_N, PART_LEN, PART_FROM,
} from '../data/day.mjs';
import { SEA_OUT_DUSK, SEA_OUT_NIGHT, steps_set, is_added, SUIT_HALF } from '../data/light-steps.mjs';

const SUIT_ORANGE = 39;   // the palette number of his suit's main orange (f2671b), his largest colour

// The palette number nearest to the colour (red, green, blue) in red, green and blue (a squared distance, as the reference's own
// search), the lowest number on a tie, among the numbers the page's palette has (not the six the pawn's colours were given).
function palette_nearest(palette, red, green, blue) {
  let best = 1;
  let best_d = 1 << 30;
  for (let i = 1; i < 256; i++) {
    if (is_added(i) === 1) continue;
    const dr = palette[i * 3] - red;
    const dg = palette[i * 3 + 1] - green;
    const db = palette[i * 3 + 2] - blue;
    const distance = dr * dr + dg * dg + db * db;
    if (distance < best_d) { best_d = distance; best = i; }
  }
  return best;
}

const HERO_FULL = 1;   // light.hero_by / hero_stage: the dusk's own table; HERO_HALF: half-way between his clear colours and it
const HERO_HALF = 2;

// Fills the table the explorer is drawn through at dusk and at night (he is drawn through the dusk step at night, not the night one,
// so he does not vanish): each number goes to the dark table's entry for its nearest colour of the page's palette. A colour of the
// page's own is its own nearest. HERO_HALF is the half-way table of the day's change: each number goes to the page's colour nearest the
// middle of its own colour and its dusk one (the suit's orange, which has no colour of the page's between, goes to SUIT_HALF by name),
// so a press moves him by about half of the dusk's step. The same 256 bytes are filled again for the other step; he holds one table.
function hero_fill(table, palette, dark, stage) {
  for (let colour = 1; colour < 256; colour++) {
    const own = colour * 3;
    const near = is_added(colour) === 1 ? palette_nearest(palette, palette[own], palette[own + 1], palette[own + 2]) : colour;
    const dusk = dark[near];
    if (stage === HERO_FULL) { table[colour] = dusk; continue; }
    table[colour] = palette_nearest(palette, (palette[colour * 3] + palette[dusk * 3]) >> 1,
      (palette[colour * 3 + 1] + palette[dusk * 3 + 1]) >> 1, (palette[colour * 3 + 2] + palette[dusk * 3 + 2]) >> 1);
  }
  if (stage === HERO_HALF) table[SUIT_ORANGE] = SUIT_HALF;
}

// The unseen rock of a wall keeps its own shade in the veil: the wall's five greys (the picture's own colour, then the step it takes
// under the veil), by the afternoon's and the dusk's way; the water's answers at dusk and at night (data/light-steps.mjs) are set the same way,
// after the veil is made. The rest of each veil is as it was.
const WALL_AFTERNOON = [149, 153, 151, 50, 152, 50, 210, 191, 234, 207];
const WALL_DUSK = [149, 153, 151, 153, 152, 153, 210, 51, 234, 180];
// The warm stony ground (tiles 179 to 210, and four pixels of heather) keeps its warmth in the veil, as steps on the same table: it read as
// water. Dawn, morning and midday take one set, the afternoon its own; dusk, night and rain are as they were.
const STONY_AFTERNOON = [207, 180, 211, 180, 191, 51, 218, 116, 237, 116];
const STONY_DAY = [207, 116, 211, 116, 191, 51, 218, 191, 237, 207];
const VEIL_DAY = 100;   // the key of the dawn, morning and midday veil (the afternoon's is its part number, the dusk's its level)

// The one table the veil takes by day and at dusk, filled only when that light is not the one it holds.
function veil_wall_set(light, key) {
  if (light.veil_for === key) return;
  const wall = light.veil_wall;
  if (key === LEVEL_DUSK) {
    for (let colour = 0; colour < 256; colour++) wall[colour] = light.tables.dark[light.tables.dusk[colour]];
    steps_set(wall, WALL_DUSK);
    steps_set(wall, SEA_OUT_DUSK);
  } else if (key === PART_AFTERNOON) {
    wall.set(light.tables.dark);
    steps_set(wall, WALL_AFTERNOON);
    steps_set(wall, STONY_AFTERNOON);
  } else {
    wall.set(light.tables.dark);
    steps_set(wall, STONY_DAY);
  }
  light.veil_for = key;
}

// tables: store/light.mjs's. The record holds the table each layer takes now; light_set changes them when the clock's level changes.
export function light_new(tables) {
  const veil_night = new Uint8Array(256);
  for (let colour = 0; colour < 256; colour++) veil_night[colour] = tables.dark[tables.night[colour]];
  steps_set(veil_night, SEA_OUT_NIGHT);
  return {
    tables: tables, veil_night: veil_night, veil_wall: new Uint8Array(256), veil_for: -1, level: 0,
    ground: null, veil: tables.dark, dots: 1, prop: null, trunk: null, crown: null, pawn: null, art: null, lamp: 0,
    hero: null, hero_lit: 0, hero_by: -1, hero_stage: 0, cx: 0, cy: 0, radius: LAMP_R, lamp_far: 0, night_cross: 0,
  };
}

// The table the explorer is drawn through now: none by day; at dusk and at night the dusk's own (hero_fill), made from the page's palette;
// while the day changes over, the half-way one as well (hero_by, light_cross_draw).
export function light_hero(light, palette) {
  const stage = light.hero_by < 0 ? light.hero_lit : light.hero_by;
  if (stage === 0) return null;
  if (light.hero === null) light.hero = new Uint8Array(256);
  if (light.hero_stage !== stage) { hero_fill(light.hero, palette, light.tables.dark, stage); light.hero_stage = stage; }
  return light.hero;
}

// The clear day's parts that have a grade of their own (dawn, morning, afternoon; midday is the plain palette): the land, the props and
// the crowns go through the part's table. The explorer and the Loikas are not, so they keep their contrast against it.
function light_part_table(tables, part) {
  if (part === PART_DAWN) return tables.dawn;
  if (part === PART_MORNING) return tables.morning;
  if (part === PART_AFTERNOON) return tables.afternoon;
  return null;
}

// level: the clock's light (clear, dusk, night); part: the part of day, which only the clear level reads. lamp_far: how far the night's
// lamp is open, 0 (its own radius) to 16 (the screen's far corner), while the day changes over (light_cross_draw below).
export function light_set(light, level, part, lamp_far = 0) {
  const tables = light.tables;
  light.level = level;
  light.lamp_far = lamp_far;
  light.hero_lit = level === LEVEL_DUSK || level === LEVEL_NIGHT ? 1 : 0;
  light.ground = null; light.veil = tables.dark; light.dots = 1; light.prop = null; light.trunk = null; light.crown = null;
  light.pawn = null; light.art = null; light.lamp = 0; light.hero_by = -1;
  if (level === LEVEL_DUSK) {
    light.ground = tables.dusk; light.veil = light.veil_wall; light.dots = 0;
    veil_wall_set(light, LEVEL_DUSK);
    // the painted props (the bush, the pods) are the page's prop pieces: at dusk the tile set's dark table
    // over each colour's nearest palette number
    light.prop = tables.dusk; light.trunk = tables.dusk; light.crown = tables.dusk;
    light.pawn = tables.lit_near; light.art = tables.dark;
  } else if (level === LEVEL_NIGHT) {
    light.ground = tables.night; light.veil = light.veil_night;
    light.prop = tables.night; light.trunk = tables.crown; light.crown = tables.crown;
    light.pawn = tables.lit_near; light.art = tables.night; light.lamp = 1;
  } else {
    const graded = light_part_table(tables, part);
    light.ground = graded; light.prop = graded; light.trunk = graded; light.crown = graded;
    const veil_key = part === PART_AFTERNOON ? PART_AFTERNOON : VEIL_DAY;
    light.veil = light.veil_wall; veil_wall_set(light, veil_key);
  }
}

// The reference's lampHit in whole numbers: a pixel past the lamp's inner radius goes dark where the 4 x 4 matrix reads under ten times the
// share of the band it has crossed. Squared: 100 d^2 > (10 r0 + band bayer)^2 for a matrix number `bayer` under 10, d from the pixel's
// centre to the lamp's centre (lamp.cx, lamp.cy), which doubling the coordinates keeps whole; lamp.radius: the inner radius plus the band.
export function lamp_hit(px, py, lamp) {
  const bayer = BAYER4[(py & 3) * 4 + (px & 3)];
  if (bayer >= 10) return 0;
  const dx2 = 2 * px + 1 - 2 * lamp.cx;
  const dy2 = 2 * py + 1 - 2 * lamp.cy;
  const lim = 10 * (lamp.radius - LAMP_BAND) + LAMP_BAND * bayer;
  return 25 * (dx2 * dx2 + dy2 * dy2) > lim * lim ? 1 : 0;
}

// The land past the lamp (the night's radius, or the Tuikis's at his heel: the same round as state/night.mjs sight_d2) is dark, over
// whatever the ground is there; (cx, cy) the explorer's tile centre
// in picture pixels, the port's corner the view's.
const LAMP_SAFE = 84;   // 84 * 84 * 2 is under the inner radius (120) squared

// The lamp as a sprite's blit reads it ({ light, ox, oy }: the lamp, and the camera's corner that turns the view's pixels into the lamp's),
// or null when no pixel of sprite `spr` (spr_of) laid at `at` can be past it: by day and at dusk, or wholly inside the square no pixel
// of which is past the inner circle. The record is one, reused.
const lamp_at = { light: null, ox: 0, oy: 0 };
export function lamp_for(light, port, at, spr) {
  if (light.lamp === 0) return null;
  const x0 = at.x - spr.ax;
  const y0 = at.y - spr.ay;
  const x1 = x0 + spr.width;
  const y1 = y0 + spr.height;
  if (x0 > light.cx - LAMP_SAFE && x1 < light.cx + LAMP_SAFE && y0 > light.cy - LAMP_SAFE && y1 < light.cy + LAMP_SAFE) return null;
  lamp_at.light = light;
  lamp_at.ox = port.x;
  lamp_at.oy = port.y;
  return lamp_at;
}

// The whole number at or under the square root of `square`.
function isqrt(square) {
  let root = 0;
  while ((root + 1) * (root + 1) <= square) root += root < 64 ? 1 : 16;
  while (root * root > square) root -= 1;
  return root;
}

// The lit round now: the night's, or a Tuikis's at his heel, opened toward the view's far corner by lamp_far sixteenths.
function lamp_radius(port, light, cx, cy, game) {
  const own = partner_lights(game) === 1 ? partner_glow_reach(game) * TILE : LAMP_R;
  if (light.lamp_far === 0) return own;
  const dx = Math.max(cx - port.x, port.x + VIEW_W - cx);
  const dy = Math.max(cy - port.y, port.y + VIEW_H - cy);
  const far = isqrt(dx * dx + dy * dy) + LAMP_BAND;
  return far > own ? own + (((far - own) * light.lamp_far) >> 4) : own;
}

export function light_lamp(port, light, cx, cy, game) {
  const { pixels: view, x: cam_x, y: cam_y } = port;
  if (light.lamp === 0) return;
  light.cx = cx;
  light.cy = cy;
  light.radius = lamp_radius(port, light, cx, cy, game);
  for (let vy = 0; vy < VIEW_H; vy++) {
    const py = cam_y + vy;
    for (let vx = 0; vx < VIEW_W; vx++) {
      const at = vy * VIEW_W + vx;
      if (view[at] === 0) continue;
      const px = cam_x + vx;
      // inside the square inscribed in the inner circle no pixel is past it
      if (Math.abs(px - cx) < LAMP_SAFE && Math.abs(py - cy) < LAMP_SAFE) continue;
      if (lamp_hit(px, py, light)) view[at] = 0;
    }
  }
}

// The change of the day's light from one part to the next, over many presses (owner 12-24: the day's changes pop). Round each crossing
// (the start of a part) the world is drawn through BOTH parts' tables: each pixel of the view takes the outgoing or the incoming
// picture by the page's own 4 x 4 matrix (BAYER4) at a level 0 to 16 that rises with the light spent. The matrix is read at the
// view's own pixel, so the pattern stays on the screen when he walks. No colour is made: only the two signed tables are used.
// The window is CROSS_SHARE hundredths of the shorter of the two parts, wholly before the crossing (60 light on a 150 part, 3.75 light a
// level): the change is done when the part starts, so a part's start and a Wait that lands on it are a clear picture. The night's lamp
// closes in (dusk to night) or opens (night to dawn) over the same span.

export const CROSS_SHARE = 40;   // of a hundred
export const CROSS_LEVELS = 16;
const HERO_STEP = 5;   // the levels he keeps the outgoing light's table; as many at the end for the incoming's, the rest half-way

function level_of(part) {
  if (part === PART_NIGHT) return LEVEL_NIGHT;
  return part === PART_DUSK ? LEVEL_DUSK : LEVEL_CLEAR;
}

// The explorer's table in the picture `level` (0 to 15) of the change from part `from` to part `to`: whole, in three steps of the window
// (the outgoing light's, a half-way one, the incoming's), so the matrix has nothing to speckle and no press moves him by more than
// about 60 hundredths of the old single jump (played: 55 to 58 hundredths). Dusk and dawn step at the same levels, 5 and 11: in both the
// ground is as bright as he is where he steps.
function hero_stage(from, to, level) {
  const lit_from = level_of(from) === LEVEL_CLEAR ? 0 : HERO_FULL;
  const lit_to = level_of(to) === LEVEL_CLEAR ? 0 : HERO_FULL;
  if (lit_from === lit_to) return lit_from;
  if (level < HERO_STEP) return lit_from;
  return level < CROSS_LEVELS - HERO_STEP ? HERO_HALF : lit_to;
}

// Is `spent` inside a window of change? Says the part reached times 16 plus the level (0 to 15), or -1 for none; the part left is the one before.
export function cross_find(spent) {
  for (let to = 0; to < DAY_PART_N; to++) {
    const from = (to + DAY_PART_N - 1) % DAY_PART_N;
    const wide = Math.floor((Math.min(PART_LEN[from], PART_LEN[to]) * CROSS_SHARE) / 100);
    const start = PART_FROM[to] - wide;
    const off = (((spent - start) % DAY_LIGHT) + DAY_LIGHT) % DAY_LIGHT;
    if (off >= wide) continue;
    return to * CROSS_LEVELS + Math.floor((off * CROSS_LEVELS) / wide);
  }
  return -1;
}

// 1 while the night's picture is all but the whole frame of a change (the last 2 of 16 levels of the way into the night, the first half of the way
// out of it): what the clock's part said when the window lay half either side of the part's start. No sign (wild-marks.mjs
// past_night_sight) hangs over a creature past the night's sight then: the bubble, pips, glint, corner marks and name tag all ask this.
export function night_cross_of(spent) {
  const at = cross_find(spent);
  if (at < 0) return 0;
  const level = at % CROSS_LEVELS;
  const to = Math.floor(at / CROSS_LEVELS);
  const from = (to + DAY_PART_N - 1) % DAY_PART_N;
  return (to === PART_NIGHT && level >= CROSS_LEVELS - 2) || (from === PART_NIGHT && level < CROSS_LEVELS / 2) ? 1 : 0;
}

// Draws the world with `draw(pixels)`: at once when no change is on, else through both parts and merged. The light record ends set to
// the part the clock is in, as light_set of the caller left it. The first draw waits in the look-around's sprite picture (render/
// scratch.mjs, view sized and already counted): the look-around never draws while the walk or the edge peek does.
export function light_cross_draw(light, status, pixels, draw) {
  const at = cross_find(status.spent);
  if (at < 0) { draw(pixels); return; }
  const level = at % CROSS_LEVELS;
  const to = Math.floor(at / CROSS_LEVELS);
  const from = (to + DAY_PART_N - 1) % DAY_PART_N;
  const hero = hero_stage(from, to, level);
  other.set(pixels);
  light_set(light, level_of(from), from, level);
  light.hero_by = hero;
  light.night_cross = night_cross_of(status.spent);
  draw(other);
  light_set(light, level_of(to), to, to === PART_NIGHT ? CROSS_LEVELS - level : 0);
  light.hero_by = hero;
  draw(pixels);
  const rows = Math.floor(pixels.length / VIEW_W);
  for (let vy = 0; vy < rows; vy++) {
    const row = (vy & 3) << 2;
    for (let vx = 0; vx < VIEW_W; vx++) {
      const at = vy * VIEW_W + vx;
      if (BAYER4[row + (vx & 3)] >= level) pixels[at] = other[at];   // under the level: the incoming picture stays
    }
  }
  light_set(light, level_of(status.part), status.part);
  light.night_cross = 0;
}
