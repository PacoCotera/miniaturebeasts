// The strikes as rules (weather part 3, first half): the stray strike that lands one action after it was aimed, the warned strikes of the
// map and of a place, and the roll of the next stray. The reference's advance (index.html f901589 :1748-1752 and :1774-1777),
// mapStrikeTick :1879, patchTick :3367-3400 and pickStrike :3521. The five moments are the five functions below, in the reference's order:
//   strike_land_stray   rules/day.mjs day_spend, after the count and the clock and before the band moves: a stray rolled on the action
//                       before lands; no rain over his column ends the pass's warning.
//   strike_tick_map     after day_spend on the map (rules/map.mjs, a crossing): the map's warned strike lands, then one may be drawn.
//   strike_land_place   rules/press.mjs, before the creatures' turn: a place's warned strike lands, charges a stone, lifts its square.
//   strike_draw_place   rules/press.mjs, after the creatures' turn: under rain a warned strike may be drawn for the next action.
//   strike_roll         last, on the map and in a place: the stray for the next action.
// A dark Probe (state/strike.mjs `dark`, set by rules/dark.mjs at the end of the action that took the last plate) is struck by no
// stray and rolls none. Whole numbers all the way: a share is the draw under ceil(share * 2^32) (data/strike.mjs). Writes only
// through
// state/; marks through weather_mark, the lit cell through sweep_show.
import { cheb } from './cheb.mjs';
import { MAP_W, PLACE_RECS } from '../data/expedition.mjs';
import { DIR_COUNT } from '../data/walk.mjs';
import { realm_neighbour } from '../state/realm.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { TILE_KEY } from '../data/creatures.mjs';
import {
  STRAY_PEAK, STRAY_RAIN, SAFE_AFTER_HIT, STRAY_LEVEL_MIN, FIRST_EXP_HITS, MAP_SHARE, PLACE_SHARE, PLACE_STONE_SHARE, PLACE_STONE_RANGE,
  PLACE_TRIES, PLACE_TRY_SPAN, PLACE_TRY_FROM, PLACE_TRY_MIN, STONE_CHARGE_PEAK, STONE_CHARGE_RAIN, STONE_LIFT_R, SCOPE_MAP, SCOPE_PLACE,
} from '../data/strike.mjs';
import { EV_PLATE_LOST, EV_STRIKE_LANDED, EV_STRIKE_PLACE, MSG_PLATE_LOST_FIRST, MSG_STRUCK_AGAIN, MSG_SIGN_WARN } from '../data/codes.mjs';
import { NOTE_PRI_DAY, NOTE_PRI_NEW_DAY } from '../data/day.mjs';
import { SIGN_PRI_HAZARD } from '../data/signs.mjs';
import { sight_on_screen } from './sight.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { game_emit, game_note_add, game_here, game_place } from '../state/game.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { sweep_read, sweep_show } from './sweep.mjs';
import { dock_set_exp_shield } from '../state/dock.mjs';
import {
  strike_clear, strike_stray_set, strike_stray_clear, strike_ms_set, strike_ms_clear, strike_ps_set, strike_ps_clear, strike_pass_set,
  strike_hit_set,
} from '../state/strike.mjs';
import { piece_set_ch, piece_set_struck, piece_struck_clear, piece_fresh_add } from '../state/pieces.mjs';
import { weather_mark } from '../state/weather.mjs';
import { partner_lee } from './lee.mjs';
import { weather_rain, weather_peak, weather_level, weather_in_bank, weather_beat } from '../state/weather.mjs';
import { LEVEL_PEAK } from '../data/weather.mjs';
import { stone_charge } from '../state/pieces.mjs';
import { grid_holds } from '../state/grid.mjs';
import { soft_aimed } from '../state/soft.mjs';
import { level_sheltered, level_walks, level_mark_add } from '../state/level.mjs';
import { seen_is_seen, seen_square_lift } from './seen.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';
import { PLACE_W, PLACE_H } from '../data/place-file.mjs';

// A new expedition: nothing waits and nothing has hit, and no stone of any place has been struck.
export function strike_set_out(game) {
  strike_clear(game.strike);
  for (let cell = 0; cell < PLACE_RECS; cell++) piece_struck_clear(game_place(game, cell).piece);
}

// He stepped across the map's edge: the strike that waited for him in the land he left is made none (the stray and the warning of the
// map), what hit him stays. The places' own warnings are the land's, put away with it.
export function strike_cross(game) {
  strike_stray_clear(game.strike);
  strike_ms_clear(game.strike);
  strike_pass_set(game.strike, 0);
}

// A plate goes (the reference's shieldHit): the warning is spent, the hit is kept, the plate's fill blinks in the top bar (EV_PLATE_LOST;
// the page stops a held walk and waits 250 ms on it). The first loss of
// the expedition says the sign's own line and a later one "Struck again · a plate lost"; the last plate says nothing.
function shield_hit(game) {
  const left = game.dock.exp_shield - 1;
  dock_set_exp_shield(game.dock, left);
  strike_pass_set(game.strike, 0);
  strike_hit_set(game.strike, game.acts);
  game_emit(game, EV_PLATE_LOST, left, game.dock.exp_smax);
  if (left <= 0) return;
  if (game.strike.hits === 1) game_note_add(game, { kind: MSG_PLATE_LOST_FIRST, first: 0, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  else game_note_add(game, { kind: MSG_STRUCK_AGAIN, first: 0, second: 0, pri: NOTE_PRI_NEW_DAY, age: 0 });
}

// A stray rolled on the action before lands now (:1748-1751). It hits if he still stands where it was aimed (the same cell on the map, the
// same tile of the same place, the same of the two), has plates, it rains over his column, he is not sheltered (a tile of the place; never
// on the map) and his cell is not in the bank; the cell is marked either way. Then, with no rain over his column, the pass's warning ends
// (:1752). `lv` is the place he is in, `on_map` 1 for a step of the map (a crossing is one, though the place is still `lv`).
export function strike_land_stray(game, lv, on_map) {
  const strike = game.strike;
  if (strike.stray_on !== 0 && strike.stray_at <= game.acts) {
    const hit = stray_hits(game, lv, on_map);
    const aimed = strike.stray_cell;
    const tile_x = strike.stray_x;
    const tile_y = strike.stray_y;
    const on_the_map = strike.stray_scope === SCOPE_MAP;
    strike_stray_clear(strike);
    weather_mark(game.weather, hit !== 0 ? game.cell : aimed);
    if (on_the_map) game_emit(game, EV_STRIKE_LANDED, hit !== 0 ? game.cell : aimed, 0);   // the map's flash (:1868-1869, :1875-1876)
    else game_emit(game, EV_STRIKE_PLACE, tile_x, tile_y);   // the place's bolt and ring, hit or missed (:1867, :1874)
    if (hit !== 0) shield_hit(game);
  }
  if (!weather_rain(game.weather, game.cell % MAP_W)) strike_pass_set(strike, 0);
}

// Does the stray that is due find him: where it was aimed (the same scope, cell and, in a place, tile), plates, rain over his column, the
// open (never on the map) and out of the bank.
function stray_hits(game, lv, on_map) {
  const strike = game.strike;
  const scope = on_map !== 0 ? SCOPE_MAP : SCOPE_PLACE;
  if (strike.stray_scope !== scope || strike.stray_cell !== game.cell || strike.dark !== 0) return 0;
  if (scope === SCOPE_PLACE && stray_tile_safe(game, lv) !== 0) return 0;
  return weather_rain(game.weather, game.cell % MAP_W) && weather_in_bank(game.weather, game.acts, game.cell) === 0 ? 1 : 0;
}

// Does a stray wait that lands on him where he stands (the one strike that harms him: a place's warned strike only charges a stone)?
export function strike_stray_waits_on_him(game, lv) {
  return game.strike.stray_on !== 0 && stray_hits(game, lv, 0) !== 0 ? 1 : 0;
}

// He is not on the tile the stray was aimed at, that tile is sheltered, or he is in her lee (rules/lee.mjs).
function stray_tile_safe(game, lv) {
  const moved = game.strike.stray_x !== game.x || game.strike.stray_y !== game.y;
  return moved || level_sheltered(lv, game.y * lv.grid.width + game.x) !== 0 || partner_lee(game) === 1 ? 1 : 0;
}

// The cells round a cell that lie inside the map, in the reference's order (up, down, left, right): written to `out`, how many.
const opts = new Int16Array(4);

function map_neighbours(cell) {
  let next_door = 0;
  for (let direction = 0; direction < DIR_COUNT; direction++) {
    const beside = realm_neighbour(cell, direction);
    if (beside >= 0) { opts[next_door] = beside; next_door += 1; }
  }
  return next_door;
}

// The map's tick (:1879-1892), after the action's light is spent: a warned strike that is due lands (its cell marked and shown on the map,
// the pass warned); then under rain and with none waiting one is drawn
// with a share of 0.3 onto one of the neighbour cells inside the map, for the next action.
export function strike_tick_map(game) {
  const strike = game.strike;
  const seed = game.trip.seed;
  if (strike.ms_on !== 0 && strike.ms_at <= game.acts) {
    const cell = strike.ms_cell;
    strike_ms_clear(strike);
    weather_mark(game.weather, cell);
    game_emit(game, EV_STRIKE_LANDED, cell, 0);   // the map's flash (:1883)
    sweep_show(game, cell);
    strike_pass_set(strike, 1);
  }
  if (strike.ms_on !== 0 || !weather_beat(game.weather) || !weather_rain(game.weather, game.cell % MAP_W)) return;
  if (dice_draw_isii(seed, 'ms', game.exp_n, game.acts) >= MAP_SHARE) return;
  const next_door = map_neighbours(game.cell);
  strike_ms_set(strike, opts[dice_pick_index(dice_draw_isii(seed, 'mo', game.exp_n, game.acts), next_door)], game.acts + 1);
}

// Does it rain on the place he is in? (A cave has no weather.)
function place_rain(game, lv) {
  return lv.ground !== GROUND_CAVE && weather_rain(game.weather, game.cell % MAP_W) ? 1 : 0;
}

// A warned strike of the place is due (the reference's live.strike, kept for the one place it was aimed in).
function place_due(game) {
  const strike = game.strike;
  return strike.ps_on[game.cell] !== 0 && strike.ps_at[game.cell] <= game.acts ? 1 : 0;
}

// The stone on tile (x, y) as its place in the level's list, or -1.
function stone_at(lv, x, y) {
  for (let i = 0; i < lv.feat_n; i++) if (lv.feat_kind[i] === FEAT_STONE && lv.feat_x[i] === x && lv.feat_y[i] === y) return i;
  return -1;
}

// A place's warned strike that is due lands (:3367-3375): the pass is warned; a stone on its tile not struck before on this expedition
// takes the charge max(what it holds, 4 at the peak else 3) and, if its tile
// was veiled, the 3 x 3 round it lifts (:1458); the place's cell is marked. Returns the tile it landed on (y * TILE_KEY + x), -1 when none
// was due: the creatures near it are startled.
export function strike_land_place(game, lv) {
  if (place_due(game) === 0) return -1;
  const strike = game.strike;
  const piece = game_here(game).piece;
  const x = strike.ps_x[game.cell];
  const y = strike.ps_y[game.cell];
  const peak = strike.ps_peak[game.cell];
  strike_ps_clear(strike, game.cell);
  strike_pass_set(strike, 1);
  const st = stone_at(lv, x, y);
  if (st >= 0 && piece.struck[st] === 0) {
    piece_set_struck(piece, st, 1);
    const own = stone_charge(lv, piece, st);
    const want = peak !== 0 ? STONE_CHARGE_PEAK : STONE_CHARGE_RAIN;
    piece_set_ch(piece, st, own > want ? own : want);
    sweep_read(game, game.cell);   // the stone gives again: his own place is read again for the Map
    if (lv.ground !== GROUND_CAVE && seen_is_seen(game, lv, x, y) === 0) seen_square_lift(game, lv, x, y, STONE_LIFT_R);
  }
  weather_mark(game.weather, game.cell);
  game_emit(game, EV_STRIKE_PLACE, x, y);   // the place's bolt and ring (:3370)
  return y * TILE_KEY + x;
}

// Can a strike be aimed at tile (x, y): inside the place, not sheltered, not a tile that blocks; mud and scree too while he stands on
// mud or scree himself (tile `at`).
function aim_open(lv, x, y, at) {
  if (!grid_holds(lv.grid, x, y)) return 0;
  const i = y * lv.grid.width + x;
  return level_sheltered(lv, i) === 0 && level_walks(lv, i) + soft_aimed(lv, i, at) !== 0 ? 1 : 0;
}

// The stones within PLACE_STONE_RANGE of him that no warned strike has charged on this expedition, as their places in the list, into `out`;
// how many.
const aim_stones = new Uint8Array(64);

function stones_near(game, lv, piece) {
  let count = 0;
  for (let i = 0; i < lv.feat_n; i++) {
    if (lv.feat_kind[i] !== FEAT_STONE || piece.struck[i] !== 0) continue;
    if (cheb(lv.feat_x[i], lv.feat_y[i], game.x, game.y) <= PLACE_STONE_RANGE) {
      aim_stones[count] = i;
      count += 1;
    }
  }
  return count;
}

const aim = { x: 0, y: 0 };

// The tile a warned strike is aimed at (the reference's pickStrike): with a share of 0.65 a stone within 8 not yet struck, picked by 'st2';
// else up to ten tries ('zx', 'zy') for a tile within 5 that is open, not
// sheltered and 2 or more from him. Returns 1 with aim.x and aim.y filled, or 0 for none.
function pick_tile(game, lv, piece) {
  const seed = game.trip.seed;
  const count = stones_near(game, lv, piece);
  if (count > 0 && dice_draw_isii(seed, 'st', game.exp_n, game.acts) < PLACE_STONE_SHARE) {
    const i = aim_stones[dice_pick_index(dice_draw_isii(seed, 'st2', game.exp_n, game.acts), count)];
    aim.x = lv.feat_x[i];
    aim.y = lv.feat_y[i];
    return 1;
  }
  for (let k = 0; k < PLACE_TRIES; k++) {
    const x = game.x + dice_pick_index(dice_draw_isii(seed, 'zx', game.acts, k), PLACE_TRY_SPAN) - PLACE_TRY_FROM;
    const y = game.y + dice_pick_index(dice_draw_isii(seed, 'zy', game.acts, k), PLACE_TRY_SPAN) - PLACE_TRY_FROM;
    if (aim_open(lv, x, y, game.y * lv.grid.width + game.x) !== 0 && cheb(x, y, game.x, game.y) >= PLACE_TRY_MIN) {
      aim.x = x;
      aim.y = y;
      return 1;
    }
  }
  return 0;
}

// After the creatures' turn (:3396-3400): under rain and with none waiting in this place, a warned strike is drawn with a share of 0.5 for
// the next action, keeping whether it is the peak; with no rain the one waiting here is dropped.
export function strike_draw_place(game, lv) {
  const strike = game.strike;
  const here = strike.ps_on[game.cell];
  if (place_rain(game, lv) === 0) {
    if (here !== 0) strike_ps_clear(strike, game.cell);
    return;
  }
  if (here !== 0 || !weather_beat(game.weather)) return;
  if (dice_draw_isii(game.trip.seed, 'sk', game.exp_n, game.acts) >= PLACE_SHARE) return;
  if (pick_tile(game, lv, game_here(game).piece) === 0) return;
  const peak = weather_peak(game.weather, game.cell % MAP_W) ? 1 : 0;
  strike_ps_set(strike, { cell: game.cell, x: aim.x, y: aim.y, at: game.acts + 1, peak });
  // the warned tile is on the screen: the 'warn' sign (:3398)
  if (sight_on_screen(game, aim.x, aim.y) === 1) game_note_say(game, MSG_SIGN_WARN, 0, 0, SIGN_PRI_HAZARD);
}

// No stray is rolled: the action is not a beat of the band's clock (the rolls and draws of this file are made once in BAND_BEAT light, so a
// storm that lasts longer in light does not strike more often), or SAFE_AFTER_HIT actions have not gone by since a hit, or this is
// expedition 1 and it has taken its one hit.
function roll_quiet(game) {
  if (!weather_beat(game.weather)) return 1;
  return game.acts - game.strike.hit_at < SAFE_AFTER_HIT || (game.exp_n === 1 && game.strike.hits >= FIRST_EXP_HITS) ? 1 : 0;
}

// The stray's roll for the next action (:1774-1777): none waiting, plates left, the level 2 or 3, his cell not in the bank, a warned strike
// landed on this pass, SAFE_AFTER_HIT actions or more since the last hit,
// on expedition 1 no hit yet, and the draw under 1 in 10 at the peak or 1 in 20 in rain. It is aimed at his own tile (a place) or cell (the
// map). `in_place` 0 on the map and on a crossing.
export function strike_roll(game, in_place) {
  const strike = game.strike;
  if (strike.stray_on !== 0 || strike.dark !== 0 || strike.pass_warned === 0 || roll_quiet(game) !== 0) return;
  const lvl = weather_level(game.weather, game.cell % MAP_W);
  if (lvl < STRAY_LEVEL_MIN || weather_in_bank(game.weather, game.acts, game.cell) !== 0) return;
  if (dice_draw_isii(game.trip.seed, 'stray', game.exp_n, game.acts) >= (lvl === LEVEL_PEAK ? STRAY_PEAK : STRAY_RAIN)) return;
  if (in_place !== 0) {
    strike_stray_set(strike, { at: game.acts + 1, scope: SCOPE_PLACE, cell: game.cell, x: game.x, y: game.y });
    game_note_say(game, MSG_SIGN_WARN, 0, 0, SIGN_PRI_HAZARD);
  } else strike_stray_set(strike, { at: game.acts + 1, scope: SCOPE_MAP, cell: game.cell, x: 0, y: 0 });
}

// The fresh strike mark of a storm (the reference's freshStrike, :1380-1387): ONE pick over the tiles of the place that are reachable,
// standing (no tile that blocks, none under a line), not taken by a piece (a bush, a slab, a stone, a cup, a mark, fresh or baked),
// and bare (sand, path or earth in the reference's terrain: the record's bare bit); with no bare tile among them, any of those.
// A held place lands its mark at once; a place not held keeps the draw (state/far-strike.mjs), landed when it is first held
// (far_hold_cells, rules/far-hold.mjs), as the page's own code does.
function mark_taken(lv, tile) {
  for (let feature = 0; feature < lv.feat_n; feature++) if (lv.feat_y[feature] * lv.grid.width + lv.feat_x[feature] === tile) return 1;
  return 0;
}

// May a mark take the tile, and with `bare` 1 only if the tile is bare?
function mark_open(lv, tile, bare) {
  if (lv.grid.reach[tile] === 0 || level_walks(lv, tile) === 0 || mark_taken(lv, tile) === 1) return 0;
  return bare === 0 || ((lv.grid.bare[tile >> 3] >> (tile & 7)) & 1) === 1 ? 1 : 0;
}

function mark_open_count(lv, bare) {
  let count = 0;
  for (let tile = 0; tile < PLACE_W * PLACE_H; tile++) count += mark_open(lv, tile, bare);
  return count;
}

// 1 when the pick is over the bare tiles, 0 when the place has none open and the pick is over all the open ones.
function mark_pool_bare(lv) {
  return mark_open_count(lv, 1) > 0 ? 1 : 0;
}

// How many tiles the pick is over: 0 when the place has none, and then the reference draws nothing.
export function strike_mark_pool(lv) {
  return mark_open_count(lv, mark_pool_bare(lv));
}

// The mark of the world turn `born` comes to the held place of level `lv` and pieces `piece` on the tile `draw` picks (the reference's
// rng.pick of a list of n). Returns 1 when a mark came; 0 when no tile is open, or the place holds as many fresh marks as it can.
export function strike_mark_land(lv, piece, born, draw) {
  const bare = mark_pool_bare(lv);
  const count = mark_open_count(lv, bare);
  if (count === 0) return 0;
  let nth = dice_pick_index(draw, count);
  let tile = 0;
  for (; tile < PLACE_W * PLACE_H; tile++) {
    if (mark_open(lv, tile, bare) === 0) continue;
    if (nth === 0) break;
    nth -= 1;
  }
  const x = tile % lv.grid.width;
  const y = (tile - x) / lv.grid.width;
  const at = piece_fresh_add(piece, x, y, born);
  if (at < 0) return 0;
  level_mark_add(lv, at, x, y);
  return 1;
}
