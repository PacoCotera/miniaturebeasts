// The strikes as rules (weather part 3, first half): the stray strike that lands one action after it was aimed, the warned strikes of the
// map and of a place, and the roll of the next stray. The reference's advance (index.html f901589 :1748-1752 and :1774-1777),
// mapStrikeTick :1879, patchTick :3367-3400 and pickStrike :3521. The five moments are the five functions below, in the reference's order:
//   strike_land_stray   rules/day.mjs day_spend, after the count and the clock and before the band moves: a stray rolled on the action
//                       before lands; no rain over his column ends the pass's warning.
//   strike_tick_map     after day_spend on the map (rules/map.mjs, a crossing): the map's warned strike lands, then one may be drawn.
//   strike_land_place   rules/press.mjs, before the creatures' turn: a place's warned strike lands, charges a stone, lifts its square.
//   strike_draw_place   rules/press.mjs, after the creatures' turn: under rain a warned strike may be drawn for the next action.
//   strike_roll         last, on the map and in a place: the stray for the next action.
// A Probe with no plates left reads as the reference's dark Probe (no strike lands on it, no stray is rolled): rewrite-weather-dark-1 gives
// it the dark itself. Whole numbers all the way: a share is the draw under ceil(share * 2^32) (data/strike.mjs). Writes only through
// state/; marks through weather_mark, the lit cell through game_map_reveal.
import { MAP_W, MAP_H, PLACE_RECS } from '../data/expedition.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import {
  STRAY_PEAK, STRAY_RAIN, SAFE_AFTER_HIT, STRAY_LEVEL_MIN, FIRST_EXP_HITS, MAP_SHARE, PLACE_SHARE, PLACE_STONE_SHARE, PLACE_STONE_RANGE,
  PLACE_TRIES, PLACE_TRY_SPAN, PLACE_TRY_FROM, PLACE_TRY_MIN, STONE_CHARGE_PEAK, STONE_CHARGE_RAIN, STONE_LIFT_R, SCOPE_MAP, SCOPE_PLACE,
} from '../data/strike.mjs';
import { EV_PLATE_LOST, MSG_PLATE_LOST_FIRST, MSG_STRUCK_AGAIN } from '../data/codes.mjs';
import { NOTE_PRI_DAY, NOTE_PRI_NEW_DAY } from '../data/day.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { game_emit, game_map_reveal, game_note_add, game_here, game_place } from '../state/game.mjs';
import { dock_set_exp_shield } from '../state/dock.mjs';
import {
  strike_clear, strike_stray_set, strike_stray_clear, strike_ms_set, strike_ms_clear, strike_ps_set, strike_ps_clear, strike_pass_set,
  strike_hit_set,
} from '../state/strike.mjs';
import { piece_set_ch, piece_set_struck, piece_struck_clear } from '../state/pieces.mjs';
import { weather_mark } from '../state/weather.mjs';
import { weather_rain, weather_peak, weather_level, weather_in_bank } from '../state/read-weather.mjs';
import { LEVEL_PEAK } from '../data/weather.mjs';
import { stone_charge } from '../state/read-pieces.mjs';
import { level_sheltered, level_walks } from '../state/level.mjs';
import { seen_is_seen, seen_square_lift } from './seen.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';

// A new expedition: nothing waits and nothing has hit, and no stone of any place has been struck.
export function strike_set_out(g) {
  strike_clear(g.strike);
  for (let c = 0; c < PLACE_RECS; c++) piece_struck_clear(game_place(g, c).piece);
}

// The plates he has left; none reads as the reference's dark Probe.
function plates(g) {
  return g.dock.exp_shield;
}

// A plate goes (the reference's shieldHit): the warning is spent, the hit is kept, the plate's fill blinks in the top bar (EV_PLATE_LOST;
// the page stops a held walk and waits 250 ms on it). The first loss of
// the expedition says the sign's own line and a later one "Struck again · a plate lost"; the last plate says nothing.
function shield_hit(g) {
  const left = plates(g) - 1;
  dock_set_exp_shield(g.dock, left);
  strike_pass_set(g.strike, 0);
  strike_hit_set(g.strike, g.cr_acts, left, g.presses);
  game_emit(g, EV_PLATE_LOST, left, g.dock.exp_smax);
  if (left <= 0) return;
  if (g.strike.hits === 1) game_note_add(g, MSG_PLATE_LOST_FIRST, 0, 0, NOTE_PRI_DAY, 0);
  else game_note_add(g, MSG_STRUCK_AGAIN, 0, 0, NOTE_PRI_NEW_DAY, 0);
}

// A stray rolled on the action before lands now (:1748-1751). It hits if he still stands where it was aimed (the same cell on the map, the
// same tile of the same place, the same of the two), has plates, it rains over his column, he is not sheltered (a tile of the place; never
// on the map) and his cell is not in the bank; the cell is marked either way. Then, with no rain over his column, the pass's warning ends
// (:1752). `lv` is the place he is in, `on_map` 1 for a step of the map (a crossing is one, though the place is still `lv`).
export function strike_land_stray(g, lv, on_map) {
  const s = g.strike;
  if (s.stray_on !== 0 && s.stray_at <= g.cr_acts) {
    const hit = stray_hits(g, lv, on_map);
    const aimed = s.stray_cell;
    strike_stray_clear(s);
    weather_mark(g.weather, hit !== 0 ? g.cell : aimed);
    if (hit !== 0) shield_hit(g);
  }
  if (!weather_rain(g.weather, g.cell % MAP_W)) strike_pass_set(s, 0);
}

// Does the stray that is due find him: where it was aimed (the same scope, cell and, in a place, tile), plates, rain over his column, the
// open (never on the map) and out of the bank.
function stray_hits(g, lv, on_map) {
  const s = g.strike;
  const scope = on_map !== 0 ? SCOPE_MAP : SCOPE_PLACE;
  if (s.stray_scope !== scope || s.stray_cell !== g.cell || plates(g) <= 0) return 0;
  if (scope === SCOPE_PLACE && stray_tile_safe(g, lv) !== 0) return 0;
  return weather_rain(g.weather, g.cell % MAP_W) && weather_in_bank(g.weather, g.cr_acts, g.cell) === 0 ? 1 : 0;
}

// He is not on the tile the stray was aimed at, or that tile is sheltered.
function stray_tile_safe(g, lv) {
  return g.strike.stray_x !== g.x || g.strike.stray_y !== g.y || level_sheltered(lv, g.y * lv.grid.w + g.x) !== 0 ? 1 : 0;
}

// The cells round a cell that lie inside the map, in the reference's order (up, down, left, right): written to `out`, how many.
const opts = new Int16Array(4);
const OPT_DX = [0, 0, -1, 1];
const OPT_DY = [-1, 1, 0, 0];

function map_neighbours(cell) {
  const px = cell % MAP_W;
  const py = (cell / MAP_W) | 0;
  let n = 0;
  for (let d = 0; d < 4; d++) {
    const x = px + OPT_DX[d];
    const y = py + OPT_DY[d];
    if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) { opts[n] = y * MAP_W + x; n += 1; }
  }
  return n;
}

// The map's tick (:1879-1892), after the action's light is spent: a warned strike that is due lands (its cell marked and shown on the map,
// the pass warned); then under rain and with none waiting one is drawn
// with a share of 0.3 onto one of the neighbour cells inside the map, for the next action.
export function strike_tick_map(g) {
  const s = g.strike;
  const seed = g.trip.seed;
  if (s.ms_on !== 0 && s.ms_at <= g.cr_acts) {
    const c = s.ms_cell;
    strike_ms_clear(s);
    weather_mark(g.weather, c);
    game_map_reveal(g, c);
    strike_pass_set(s, 1);
  }
  if (s.ms_on !== 0 || !weather_rain(g.weather, g.cell % MAP_W)) return;
  if (dice_draw_isii(seed, 'ms', g.exp_n, g.cr_acts) >= MAP_SHARE) return;
  const n = map_neighbours(g.cell);
  strike_ms_set(s, opts[dice_pick_index(dice_draw_isii(seed, 'mo', g.exp_n, g.cr_acts), n)], g.cr_acts + 1);
}

// Does it rain on the place he is in? (A cave has no weather.)
function place_rain(g, lv) {
  return lv.ground !== GROUND_CAVE && weather_rain(g.weather, g.cell % MAP_W) ? 1 : 0;
}

// A warned strike of the place is due (the reference's live.strike, kept for the one place it was aimed in).
function place_due(g) {
  const s = g.strike;
  return s.ps_on[g.cell] !== 0 && s.ps_at[g.cell] <= g.cr_acts ? 1 : 0;
}

// The stone on tile (x, y) as its place in the level's list, or -1.
function stone_at(lv, x, y) {
  for (let i = 0; i < lv.feat_n; i++) if (lv.feat_kind[i] === FEAT_STONE && lv.feat_x[i] === x && lv.feat_y[i] === y) return i;
  return -1;
}

// A place's warned strike that is due lands (:3367-3375): the pass is warned; a stone on its tile not struck before on this expedition
// takes the charge max(what it holds, 3 at the peak else 2) and, if its tile
// was veiled, the 3 x 3 round it lifts (:1458); the place's cell is marked.
export function strike_land_place(g, lv) {
  if (place_due(g) === 0) return;
  const s = g.strike;
  const p = game_here(g).piece;
  const x = s.ps_x[g.cell];
  const y = s.ps_y[g.cell];
  const peak = s.ps_peak[g.cell];
  strike_ps_clear(s, g.cell);
  strike_pass_set(s, 1);
  const st = stone_at(lv, x, y);
  if (st >= 0 && p.struck[st] === 0) {
    piece_set_struck(p, st, 1);
    const own = stone_charge(lv, p, st);
    const want = peak !== 0 ? STONE_CHARGE_PEAK : STONE_CHARGE_RAIN;
    piece_set_ch(p, st, own > want ? own : want);
    if (lv.ground !== GROUND_CAVE && seen_is_seen(g, lv, x, y) === 0) seen_square_lift(g, lv, x, y, STONE_LIFT_R);
  }
  weather_mark(g.weather, g.cell);
}

// Can a strike be aimed at tile (x, y): inside the place, not sheltered, not a tile that blocks.
function aim_open(lv, x, y) {
  if (x < 0 || y < 0 || x >= lv.grid.w || y >= lv.grid.h) return 0;
  const i = y * lv.grid.w + x;
  return level_sheltered(lv, i) === 0 && level_walks(lv, i) !== 0 ? 1 : 0;
}

// The stones within PLACE_STONE_RANGE of him that no warned strike has charged on this expedition, as their places in the list, into `out`;
// how many.
const aim_stones = new Uint8Array(64);

function stones_near(g, lv, p) {
  let n = 0;
  for (let i = 0; i < lv.feat_n; i++) {
    if (lv.feat_kind[i] !== FEAT_STONE || p.struck[i] !== 0) continue;
    if (Math.max(Math.abs(lv.feat_x[i] - g.x), Math.abs(lv.feat_y[i] - g.y)) <= PLACE_STONE_RANGE) { aim_stones[n] = i; n += 1; }
  }
  return n;
}

const aim = { x: 0, y: 0 };

// The tile a warned strike is aimed at (the reference's pickStrike): with a share of 0.65 a stone within 8 not yet struck, picked by 'st2';
// else up to ten tries ('zx', 'zy') for a tile within 5 that is open, not
// sheltered and 2 or more from him. Returns 1 with aim.x and aim.y filled, or 0 for none.
function pick_tile(g, lv, p) {
  const seed = g.trip.seed;
  const n = stones_near(g, lv, p);
  if (n > 0 && dice_draw_isii(seed, 'st', g.exp_n, g.cr_acts) < PLACE_STONE_SHARE) {
    const i = aim_stones[dice_pick_index(dice_draw_isii(seed, 'st2', g.exp_n, g.cr_acts), n)];
    aim.x = lv.feat_x[i];
    aim.y = lv.feat_y[i];
    return 1;
  }
  for (let k = 0; k < PLACE_TRIES; k++) {
    const x = g.x + dice_pick_index(dice_draw_isii(seed, 'zx', g.cr_acts, k), PLACE_TRY_SPAN) - PLACE_TRY_FROM;
    const y = g.y + dice_pick_index(dice_draw_isii(seed, 'zy', g.cr_acts, k), PLACE_TRY_SPAN) - PLACE_TRY_FROM;
    if (aim_open(lv, x, y) !== 0 && Math.max(Math.abs(x - g.x), Math.abs(y - g.y)) >= PLACE_TRY_MIN) { aim.x = x; aim.y = y; return 1; }
  }
  return 0;
}

// After the creatures' turn (:3396-3400): under rain and with none waiting in this place, a warned strike is drawn with a share of 0.5 for
// the next action, keeping whether it is the peak; with no rain the one
// waiting here is dropped.
export function strike_draw_place(g, lv) {
  const s = g.strike;
  const here = s.ps_on[g.cell];
  if (place_rain(g, lv) === 0) {
    if (here !== 0) strike_ps_clear(s, g.cell);
    return;
  }
  if (here !== 0 || dice_draw_isii(g.trip.seed, 'sk', g.exp_n, g.cr_acts) >= PLACE_SHARE) return;
  if (pick_tile(g, lv, game_here(g).piece) === 0) return;
  const peak = weather_peak(g.weather, g.cell % MAP_W) ? 1 : 0;
  strike_ps_set(s, g.cell, aim.x, aim.y, g.cr_acts + 1, peak);
}

// Quiet after a hit: SAFE_AFTER_HIT actions have not gone by, or this is expedition 1 and it has taken its one hit.
function roll_quiet(g) {
  return g.cr_acts - g.strike.hit_at < SAFE_AFTER_HIT || (g.exp_n === 1 && g.strike.hits >= FIRST_EXP_HITS) ? 1 : 0;
}

// The stray's roll for the next action (:1774-1777): none waiting, plates left, the level 2 or 3, his cell not in the bank, a warned strike
// landed on this pass, SAFE_AFTER_HIT actions or more since the last hit,
// on expedition 1 no hit yet, and the draw under 1 in 10 at the peak or 1 in 20 in rain. It is aimed at his own tile (a place) or cell (the
// map). `in_place` 0 on the map and on a crossing.
export function strike_roll(g, in_place) {
  const s = g.strike;
  if (s.stray_on !== 0 || plates(g) <= 0 || s.pass_warned === 0 || roll_quiet(g) !== 0) return;
  const lvl = weather_level(g.weather, g.cell % MAP_W);
  if (lvl < STRAY_LEVEL_MIN || weather_in_bank(g.weather, g.cr_acts, g.cell) !== 0) return;
  if (dice_draw_isii(g.trip.seed, 'stray', g.exp_n, g.cr_acts) >= (lvl === LEVEL_PEAK ? STRAY_PEAK : STRAY_RAIN)) return;
  if (in_place !== 0) strike_stray_set(s, g.cr_acts + 1, SCOPE_PLACE, g.cell, g.x, g.y);
  else strike_stray_set(s, g.cr_acts + 1, SCOPE_MAP, g.cell, 0, 0);
}
