// The weather as rules, part 1: the band and the bank as the reference lays them at set-out (stormAt, stormFor, startExpeditionNow) and
// moves them once an action (advance, index.html:1753-1767). Writes only through state/. Not here: sight and the Call in the bank (part 2),
// strikes and the Shield (part 3), anything drawn or said (part 4). The set-out is a weather expedition's (the rewrite has no deep one):
// the band is always laid, the bank by a draw.
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import {
  BAND_W, BAND_SPEED, BAND_CRAWL, BAND_FROM_WEST, BAND_LEAD, BAND_LEAD_EAST, BAND_FIRST_LATE, BAND_GONE_EAST, BAND_GONE_WEST, DIR_EAST,
  DIR_WEST,
  FLASH_MARK, FLASH_LIT, BANK_SHARE, BANK_X_FROM, BANK_X_N, BANK_Y_FROM, BANK_Y_N, BANK_DRIFT, BANK_AT_FROM, BANK_AT_N, BANK_X_MAX,
  BANK_Y_MAX, BANK_EDGE,
  WD_BAND_X, WD_BANK_X, WD_BANK_Y, WD_BANK_DX, WD_BANK_DY,
} from '../data/weather.mjs';
import {
  weather_clear, weather_band_set, weather_band_move, weather_band_gone, weather_bank_set, weather_bank_move, weather_mark,
  weather_trip_set,
} from '../state/weather.mjs';
import { weather_covers, weather_lull, weather_bank_active } from '../state/weather.mjs';
import { game_map_reveal } from '../state/game.mjs';
import { dice_draw_isi, dice_draw_isii, dice_stream_new, dice_stream_below, dice_stream_share } from './dice.mjs';

// Lays the band for an anchor cell (the reference's stormFor): three columns upwind of the anchor's column, width 3, clock 0. The first
// expedition's starts two columns further off.
export function weather_band_lay(g, anchor) {
  const col = anchor % MAP_W;
  const from_west = col >= BAND_FROM_WEST;
  const dir = from_west ? DIR_EAST : DIR_WEST;
  let x = from_west ? col - BAND_LEAD - BAND_W : col + BAND_LEAD_EAST;
  if (g.exp_n === 1) x -= BAND_FIRST_LATE * dir;
  weather_band_set(g.weather, x, dir, 0);
}

// The bank's draws, in the reference's order, from the stream of the expedition's own number: on with a share of BANK_SHARE; then x, y, the
// drifts dx and dy, and the action it starts at.
function bank_lay(g, seed) {
  const st = dice_stream_new(dice_draw_isi(seed, 'exp', g.exp_n));
  if (!(dice_stream_share(st) < BANK_SHARE)) return;
  const x = BANK_X_FROM + dice_stream_below(st, BANK_X_N);
  const y = BANK_Y_FROM + dice_stream_below(st, BANK_Y_N);
  const dx = (dice_stream_share(st) - 0.5) * BANK_DRIFT;
  const dy = (dice_stream_share(st) - 0.5) * BANK_DRIFT;
  const at = BANK_AT_FROM + dice_stream_below(st, BANK_AT_N);
  weather_bank_set(g.weather, x, y, dx, dy, at);
}

// Set-out: the weather of a new expedition. The anchor is the cell the last expedition ended on, else the first start place (`first`).
export function weather_set_out(g, seed, first) {
  weather_clear(g.weather);
  weather_band_lay(g, g.weather.anchor >= 0 ? g.weather.anchor : first);
  bank_lay(g, seed);
}

// The cell the action's flash falls on (-1 for none): one cell under the band, its column drawn among the columns the band covers and its
// row from the map's rows; none in a lull or with no band. `n` is the expedition's number and `acts` the action it is.
export function weather_flash_cell(w, seed, n, acts) {
  if (w.band_on === 0 || weather_lull(w)) return -1;
  let covered = 0;
  for (let x = 0; x < MAP_W; x++) if (weather_covers(w, x)) covered += 1;
  if (covered === 0) return -1;
  const k = dice_draw_isii(seed, 'sm', n, acts) % covered;
  let col = 0;
  for (let seen = 0, x = 0; x < MAP_W; x++) {
    if (!weather_covers(w, x)) continue;
    if (seen === k) col = x;
    seen += 1;
  }
  return (dice_draw_isii(seed, 'smy', n, acts) % MAP_H) * MAP_W + col;
}

// The flash of one action. One in FLASH_MARK marks the cell for the world turn; one in FLASH_LIT lights it on the map if the map did
// not show it.
function flash(g, seed) {
  const w = g.weather;
  const cell = weather_flash_cell(w, seed, g.exp_n, g.acts);
  if (cell < 0) return;
  if (dice_draw_isii(seed, 'chg', g.exp_n, g.acts) % FLASH_MARK === 0) weather_mark(w, cell);
  if (dice_draw_isii(seed, 'lit', g.exp_n, g.acts) % FLASH_LIT === 0) game_map_reveal(g, cell);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// One action of the expedition, after the count has gone up and the light is spent (rules/day.mjs day_spend): the band moves (a crawl while
// it covers the Probe's column, which marks the trip), its clock goes up, it is gone past the map, else it flashes; the bank, once started,
// drifts, kept inside the map.
export function weather_act(g, seed) {
  const w = g.weather;
  if (w.band_on !== 0) {
    const over = weather_covers(w, g.cell % MAP_W);
    if (over) weather_trip_set(w);
    weather_band_move(w, (over ? BAND_CRAWL : BAND_SPEED) * w.band_dir);
    const x = w.d[WD_BAND_X];
    if (x > BAND_GONE_EAST || x + BAND_W < BAND_GONE_WEST) weather_band_gone(w);
    else flash(g, seed);
  }
  if (weather_bank_active(w, g.acts)) {
    weather_bank_move(
      w, clamp(w.d[WD_BANK_X] + w.d[WD_BANK_DX], BANK_EDGE, BANK_X_MAX), clamp(w.d[WD_BANK_Y] + w.d[WD_BANK_DY], BANK_EDGE, BANK_Y_MAX)
    );
  }
}
