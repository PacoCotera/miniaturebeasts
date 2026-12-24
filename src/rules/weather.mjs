// The weather as rules, part 1: the band and the bank as the reference lays them at set-out (stormAt, stormFor, startExpeditionNow) and
// moves them once an action (advance, index.html:1753-1767). Writes only through state/. Not here: sight and the Call in the bank (part 2),
// strikes and the Shield (part 3), anything drawn or said (part 4). The set-out is a weather expedition's (the rewrite has no deep one):
// the band is always laid, the bank by a draw.
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import {
  BAND_W, BAND_SPEED, BAND_CRAWL, BAND_FROM_WEST, BAND_LEAD, BAND_LEAD_EAST, BAND_FIRST_LATE, BAND_GONE_EAST, BAND_GONE_WEST, DIR_EAST,
  DIR_WEST, GAP_IN, GAP_BEHIND,
  FLASH_MARK, FLASH_LIT, BANK_SHARE, BANK_X_FROM, BANK_X_N, BANK_Y_FROM, BANK_Y_N, BANK_DRIFT, BANK_AT_FROM, BANK_AT_N, BANK_X_MAX,
  BANK_Y_MAX, BANK_EDGE, BANK_RADIUS, STORM_SHARE, GAP_NONE,
  WD_BAND_X, WD_BANK_X, WD_BANK_Y, WD_BANK_DX, WD_BANK_DY,
} from '../data/weather.mjs';
import {
  weather_clear, weather_band_set, weather_band_move, weather_band_gone, weather_bank_set, weather_bank_move, weather_mark,
  weather_trip_set,
} from '../state/weather.mjs';
import { weather_covers, weather_lull, weather_bank_active, weather_beat, weather_in_bank } from '../state/weather.mjs';
import { EV_STORM_FLASH } from '../data/codes.mjs';
import { DIR_UP, DIR_LEFT, DIR_RIGHT } from '../data/walk.mjs';
import { game_emit } from '../state/game.mjs';
import { sweep_show } from './sweep.mjs';
import { dice_draw_isi, dice_draw_isii, dice_stream_new, dice_stream_below, dice_stream_share } from './dice.mjs';

// Lays the band for an anchor cell (the reference's stormFor): three columns upwind of the anchor's column, width 3, clock 0. The first
// expedition's starts two columns further off.
export function weather_band_lay(game, anchor) {
  weather_band_set(game.weather, band_west_edge(anchor, game.exp_n), band_dir(anchor), 0);
}

// The way a band laid for an anchor moves: from the west when the anchor's column is in the east half.
function band_dir(anchor) {
  return anchor % MAP_W >= BAND_FROM_WEST ? DIR_EAST : DIR_WEST;
}

// The west edge, in columns, of the band laid for an anchor on expedition number `exp_n`.
function band_west_edge(anchor, exp_n) {
  const col = anchor % MAP_W;
  const dir = band_dir(anchor);
  const x = dir === DIR_EAST ? col - BAND_LEAD - BAND_W : col + BAND_LEAD_EAST;
  return exp_n === 1 ? x - BAND_FIRST_LATE * dir : x;
}

// The cell the band is laid from: the one the last expedition ended on, else the first start place (`first`).
function band_anchor(game, first) {
  return game.weather.anchor >= 0 ? game.weather.anchor : first;
}

// What the start map says of the storm for the cell under the cursor (the reference's stormGap): the band as set-out would lay it, read
// before it is laid. GAP_NONE: this expedition has no band; GAP_IN: the cell is under the band; GAP_BEHIND: the band has passed it; else
// the light the band's leading edge takes to reach it, at least 1.
export function weather_start_gap(game, seed, first, cell) {
  if (!storm_comes(game, seed)) return GAP_NONE;
  const anchor = band_anchor(game, first);
  const col = cell % MAP_W;
  const x = band_west_edge(anchor, game.exp_n);
  const east = band_dir(anchor) === DIR_EAST;
  if (col >= x && col < x + BAND_W) return GAP_IN;
  if (east ? col < x : col >= x + BAND_W) return GAP_BEHIND;
  const gap = east ? col - (x + BAND_W) : x - (col + 1);
  // the epsilon: a whole number of light divided by 0.03 can come out a hair over and would count one light too many
  return Math.max(1, Math.ceil(gap / BAND_SPEED - 1e-9));
}

// The band the next set-out would lay, in `out` ({ on, west, dir, heading }) as the map reads the game's own band (state/weather.mjs
// weather_band_read): from the same anchor, west edge and way as weather_band_lay and weather_start_gap, so the start map's words and its
// picture cannot disagree. heading is 0: nothing moves yet. With no band for this expedition `on` is 0.
export function weather_band_preview(game, seed, first, out) {
  const anchor = band_anchor(game, first);
  out.on = storm_comes(game, seed) ? 1 : 0;
  out.west = band_west_edge(anchor, game.exp_n);
  out.dir = band_dir(anchor);
  out.heading = 0;
}

// Does the expedition have a band: the first always does; after it a draw of its own number, with a share of STORM_SHARE. Its own stream
// ('storm'), so the bank's draws below stay as the reference makes them.
function storm_comes(game, seed) {
  if (game.exp_n === 1) return true;
  return dice_stream_share(dice_stream_new(dice_draw_isi(seed, 'storm', game.exp_n))) < STORM_SHARE;
}

// The bank's draws, in the reference's order, from the stream of the expedition's own number: on with a share of BANK_SHARE; then x, y, the
// drifts dx and dy, and the action it starts at.
function bank_lay(game, seed) {
  const st = dice_stream_new(dice_draw_isi(seed, 'exp', game.exp_n));
  if (!(dice_stream_share(st) < BANK_SHARE)) return;
  const x = BANK_X_FROM + dice_stream_below(st, BANK_X_N);
  const y = BANK_Y_FROM + dice_stream_below(st, BANK_Y_N);
  const dx = (dice_stream_share(st) - 0.5) * BANK_DRIFT;
  const dy = (dice_stream_share(st) - 0.5) * BANK_DRIFT;
  const at = BANK_AT_FROM + dice_stream_below(st, BANK_AT_N);
  weather_bank_set(game.weather, { x, y, dx, dy, at });
}

// Set-out: the weather of a new expedition. The anchor is the cell the last expedition ended on, else the first start place (`first`).
export function weather_set_out(game, seed, first) {
  weather_clear(game.weather);
  if (storm_comes(game, seed)) weather_band_lay(game, band_anchor(game, first));
  bank_lay(game, seed);
}

// The cell the action's flash falls on (-1 for none): one cell under the band, its column drawn among the columns the band covers and its
// row from the map's rows; none in a lull or with no band. `n` is the expedition's number and `acts` the action it is.
export function weather_flash_cell(world, seed, expedition, acts) {
  if (world.band_on === 0 || weather_lull(world)) return -1;
  let covered = 0;
  for (let x = 0; x < MAP_W; x++) if (weather_covers(world, x)) covered += 1;
  if (covered === 0) return -1;
  const k = dice_draw_isii(seed, 'sm', expedition, acts) % covered;
  let col = 0;
  for (let seen = 0, x = 0; x < MAP_W; x++) {
    if (!weather_covers(world, x)) continue;
    if (seen === k) col = x;
    seen += 1;
  }
  return (dice_draw_isii(seed, 'smy', expedition, acts) % MAP_H) * MAP_W + col;
}

// The flash of one beat, told to the map as an event. One in FLASH_MARK marks the cell for the world turn; one in FLASH_LIT lights it
// on the map if the map did not show it.
function flash(game, seed) {
  const weather = game.weather;
  if (!weather_beat(weather)) return;
  const cell = weather_flash_cell(weather, seed, game.exp_n, game.acts);
  if (cell < 0) return;
  game_emit(game, EV_STORM_FLASH, cell, 0);
  if (dice_draw_isii(seed, 'chg', game.exp_n, game.acts) % FLASH_MARK === 0) weather_mark(weather, cell);
  if (dice_draw_isii(seed, 'lit', game.exp_n, game.acts) % FLASH_LIT === 0) sweep_show(game, cell);
}

function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

// One action of the expedition, after the count has gone up and the light is spent (rules/day.mjs day_spend): the band moves by the light
// the action spent (a crawl while it covers the Probe's column, which marks the trip), its clock goes up by it, it is gone past the map,
// else it flashes on a beat; the bank, once started, drifts once an action, kept inside the map.
export function weather_act(game, seed, light) {
  const weather = game.weather;
  if (weather.band_on !== 0) {
    const over = weather_covers(weather, game.cell % MAP_W);
    if (over) weather_trip_set(weather);
    weather_band_move(weather, (over ? BAND_CRAWL : BAND_SPEED) * light * weather.band_dir, light);
    const x = weather.values[WD_BAND_X];
    if (x > BAND_GONE_EAST || x + BAND_W < BAND_GONE_WEST) weather_band_gone(weather);
    else flash(game, seed);
  }
  if (weather_bank_active(weather, game.acts)) {
    const bank_x = drift(weather.values[WD_BANK_X], weather.values[WD_BANK_DX], BANK_EDGE, BANK_X_MAX);
    const bank_y = drift(weather.values[WD_BANK_Y], weather.values[WD_BANK_DY], BANK_EDGE, BANK_Y_MAX);
    weather_bank_move(weather, bank_x, bank_y);
  }
}

// The bank's centre after one drift, kept inside the map; one that came in across the map's edge (weather_cross) stands outside it and
// drifts in by its own drift, it never jumps to the edge.
function drift(at, by, lo, hi) {
  return at < lo || at > hi ? at + by : clamp(at + by, lo, hi);
}

// The actions until the bank over the cell turns, 1 to `within`, else 0: it stands over the cell now and leaves, or it does not and comes
// (it starts at its action, or drifts over). The same drift once an action as weather_act, read ahead; nothing is written.
export function weather_bank_turns_in(weather, acts, cell, within) {
  if (weather.bank_on === 0) return 0;
  const cx = (cell % MAP_W) + 0.5, cy = Math.floor(cell / MAP_W) + 0.5;
  const now = weather_in_bank(weather, acts, cell);
  let x = weather.values[WD_BANK_X], y = weather.values[WD_BANK_Y];
  for (let step = 1; step <= within; step++) {
    const active = acts + step >= weather.bank_at;
    if (active) {
      x = drift(x, weather.values[WD_BANK_DX], BANK_EDGE, BANK_X_MAX);
      y = drift(y, weather.values[WD_BANK_DY], BANK_EDGE, BANK_Y_MAX);
    }
    if ((active && Math.hypot(cx - x, cy - y) < BANK_RADIUS ? 1 : 0) !== now) return step;
  }
  return 0;
}

// He stepped across a side of the map into the land beyond, to `dir` (a place's side): the weather is the same rain over him there. The
// band is counted in the map's columns and the bank in its cells, so across a west or east side both move by the map's width and across a
// north or south side the bank moves by its height (a band is whole columns, it stays). The bank may stand outside the map then.
export function weather_cross(game, dir) {
  const weather = game.weather;
  if (dir === DIR_LEFT || dir === DIR_RIGHT) {
    const by = dir === DIR_LEFT ? MAP_W : -MAP_W;
    if (weather.band_on !== 0) weather_band_move(weather, by, 0);
    if (weather.bank_on !== 0) weather_bank_move(weather, weather.values[WD_BANK_X] + by, weather.values[WD_BANK_Y]);
  } else if (weather.bank_on !== 0) {
    weather_bank_move(weather, weather.values[WD_BANK_X], weather.values[WD_BANK_Y] + (dir === DIR_UP ? MAP_H : -MAP_H));
  }
}
