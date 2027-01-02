// The two records main fills and every screen reads, each named once: what the page loaded (`loaded`) and what one picture is
// drawn from (`scene`). A field is added here and nowhere else; main-load.mjs fills the ones that are null here, and main.mjs
// those of the game in play.
import { veil_new } from './render/veil.mjs';
import { pieces_new } from './render/pieces.mjs';
import { mapfile_place } from './store/mapfile.mjs';
import { mapweather_new } from './render/mapweather.mjs';
import { weather_band_read } from './state/weather.mjs';
import { weather_band_preview } from './rules/weather.mjs';
import { realm_first_cell } from './state/realm.mjs';
import { SET_SEEDS } from './data/sets.mjs';
import { PHASE_START, PHASE_MAP, PHASE_PLACE } from './data/expedition.mjs';
import { AHEAD_LAND } from './data/map.mjs';
import { known_entered_name, known_landmark_name } from './state/map-known.mjs';
import { GOAL_TARGET, GOAL_LAST, MSG_HAB_TELL, MSG_HAB_BEAT, MSG_HAB_NOTE, MSG_BEAT_SAY, MSG_EASE_SAY,
  MSG_LANDMARK_PAID, MSG_LANDMARK_WAITS, MSG_DIG_LINE, MSG_NONE, MSG_PLACE_NAMED } from './data/codes.mjs';
import { dig_help_line } from './render/dig.mjs';
import { target_name, place_where, land_word } from './ui/map-card.mjs';
import { APRON, BAR_H, SCREEN_W, SCREEN_H, TILE, DIR_DX, DIR_DY } from './data/walk.mjs';
import { TAG_H, TAG_PTR } from './data/look.mjs';
import { game_here } from './state/game.mjs';
import { name_out } from './state/restore-dock.mjs';
import { partner_pick } from './rules/partner.mjs';
import { cassette_den_tile as den_of } from './rules/cassette.mjs';
import { expedition_status } from './rules/expedition.mjs';

// What the page loaded: the files every game shares, then what the game in play adds.
export function loaded_new() {
  return {
    // main-load.mjs load_files
    blocked: null, set: null, art: null, hud: null, look: null, fxart: null, mapart: null, strip: null, faces: null, cards: null,
    mapweather: mapweather_new(),   // the storm's layer on the map: its two tables bound in main-load.mjs, its band filled by band_fill
    seeds: SET_SEEDS,
    probe: null,   // the Probe screen's art
    // main.mjs game_begin, from the places of the game's seed
    realm: null, places: [], map: null, map_place: mapfile_place,
  };
}

// The band the map draws (render/mapweather.mjs), filled before each draw of it: the game's own band in an expedition, and on the start
// map the one the next set-out would lay. Render reads no rules, so main reads both and hands the draw one record.
function band_fill(loaded, game) {
  const band = loaded.mapweather.band;
  if (game.phase === PHASE_START) weather_band_preview(game, loaded.realm.seed, realm_first_cell(loaded.realm, game.trip.atlas), band);
  else weather_band_read(game.weather, band);
}

// What the picture of the world and the screen's words read before each draw: the storm's band the map draws, and the name of the place
// the goal band says its way to (the band names it as the map's card does, by its landmark when found).
export function goal_fill_name(status, loaded, game) {
  band_fill(loaded, game);
  status.goal_name = '';
  if (status.goal === GOAL_TARGET) status.goal_name = target_name(loaded, game);
  if (status.goal === GOAL_LAST) status.goal_name = place_where(loaded, game, game.her.seen_cell[status.goal_id]);
  const lm_says = status.msg_kind === MSG_LANDMARK_PAID || status.msg_kind === MSG_LANDMARK_WAITS;
  status.lm_name = lm_says && status.msg_a === 1 ? known_landmark_name(loaded.map, status.msg_b) : '';
  if (status.msg_kind === MSG_PLACE_NAMED && status.msg_b === 1) status.lm_name = known_landmark_name(loaded.map, game.cell);
  status.here_name = game.phase === PHASE_MAP ? known_entered_name(game, loaded.map, game.cell) : '';
  status.ahead_name = ahead_name(status, loaded, game);
}

// The name of the land he faces on the map: its landmark's once he has been in, else the word of its ground ('' when no land is shown).
function ahead_name(status, loaded, game) {
  if (game.phase !== PHASE_MAP || status.ahead !== AHEAD_LAND) return '';
  const entered = known_entered_name(game, loaded.map, status.ahead_cell);
  return entered === '' ? land_word(game, status.ahead_land) : entered;
}

// The status record before a draw: who walks with him as the clock stands (wall_ms, the wall clock in milliseconds; every picture asks, so
// the partner is chosen again when the carried list or her growing time changes), her name for the screen's words, then the rules' fill.
// While his Rupar's digs show (`now`, the page's clock) the box says the line of the dig on show, not the last one the press made.
export function status_make(status, game, held, wall_ms, now) {
  partner_pick(game, Math.floor(wall_ms / 1000));
  status.pt_name = game.partner >= 0 ? name_out(game.dock.mibi_name, game.partner) : '';
  expedition_status(status, game, held);
  if (status.msg_kind !== MSG_DIG_LINE) return;
  status.msg_b = dig_help_line(game, now, status.msg_b);
  if (status.msg_b < 0) status.msg_kind = MSG_NONE;   // she is going to the bank: no line yet
}

// Is the explorer on the right half of the screen? Then the menu's box stands on the left (the reference puts it
// on the side away from him).
export function pawn_right(play) {
  if (play.game.phase !== PHASE_PLACE || play.game.cam === null) return 0;
  return (play.game.x + APRON) * TILE + (TILE >> 1) - play.game.cam.x > (SCREEN_W >> 1) ? 1 : 0;
}

// The screen y of the foot of the tile at (x, y) (under the top bar).
function tile_foot(play, x, y) {
  return BAR_H + (y + APRON + 1) * TILE - play.game.cam.y;
}

// The row of the animal he faces, when she stands on the tile in front of him, is not hiding (a bolted one is still drawn) and is
// lower than he is, or -1.
function faced_row(game) {
  const x = game.x + DIR_DX[game.facing];
  const y = game.y + DIR_DY[game.facing];
  if (y <= game.y) return -1;
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) {
    if (pl.cr_x[i] === x && pl.cr_y[i] === y && !pl.cr_hide[i]) return y;
  }
  return -1;
}

// What the box last asked: the line (kind, a, b) with where he stands and faces, and the row of the animal it found. While the same line
// stands the box keeps that choice, so it does not jump when she walks on.
const faced = { kind: -1, line_a: 0, line_b: 0, at_x: -1, at_y: -1, dir: -1, row: -1, her: -1 };

// The id of the one creature a line is about, found from the line's own numbers (never her name), or -1: a tell and a beat carry it above
// the low three bits of msg_a; a note, a beat said and an ease said carry it as msg_a.
function line_id(st) {
  if (st.msg_kind === MSG_HAB_TELL || st.msg_kind === MSG_HAB_BEAT) return (st.msg_a >> 3) - 1;
  return st.msg_kind === MSG_HAB_NOTE || st.msg_kind === MSG_BEAT_SAY || st.msg_kind === MSG_EASE_SAY ? st.msg_a : -1;
}

// The row (the tile's y) of the one creature the line is about, or -1: she is not in this place, is hiding, or the line is not about one.
function line_row(game, st) {
  const id = line_id(st);
  if (id < 0) return -1;
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) {
    if (!pl.cr_hide[i] && pl.cr_id[i] === id) return pl.cr_y[i];
  }
  return -1;
}

// What the box last asked, found again when the line, or where he stands and faces, has changed: the faced animal's row and the row of the
// one the line is about (her).
function faced_now(game, st) {
  const same = faced.kind === st.msg_kind && faced.line_a === st.msg_a && faced.line_b === st.msg_b;
  if (same && faced.at_x === game.x && faced.at_y === game.y && faced.dir === game.facing) return faced;
  faced.kind = st.msg_kind; faced.line_a = st.msg_a; faced.line_b = st.msg_b;
  faced.at_x = game.x; faced.at_y = game.y; faced.dir = game.facing;
  faced.row = faced_row(game);
  faced.her = line_row(game, st);
  return faced;
}

// The screen y of the foot the message box keeps clear of: his tile's, or the faced animal's when that is lower (-1 when he is not in a
// place: the box then keeps its place).
export function pawn_foot(play, st) {
  const game = play.game;
  if (game.phase !== PHASE_PLACE || game.cam === null) return -1;
  const asked = faced_now(game, st);
  const own = tile_foot(play, game.x, game.y);
  // her name label stands under her feet
  return asked.row < 0 ? own : Math.max(own, tile_foot(play, 0, asked.row) + TAG_PTR + TAG_H);
}

// The screen y of the foot of the creature the line is about, her name label included, when she is on the screen; else -1.
export function her_foot(play, st) {
  if (play.game.phase !== PHASE_PLACE || play.game.cam === null) return -1;
  const row = faced_now(play.game, st).her;
  const foot = row < 0 ? -1 : tile_foot(play, 0, row) + TAG_PTR + TAG_H;
  return foot > BAR_H && foot - TILE < SCREEN_H ? foot : -1;
}

// The game in play and what main keeps beside it, one record the page's bars and the played tests read where main changes it. game: the
// state the rules change; held: the places the rules read (store/set.mjs, null before the first game); rec: the save record of the
// game, written from the game after every action and the home of what the game does not model; ready:
// 1 once the game is on screen and takes keys (0 while the places of a new world are read); peeking: 1 while Call is held long enough
// that the whole place is shown (render/peek.mjs).
export function play_new(game) {
  return { game, held: null, rec: null, ready: 0, peeking: 0 };
}

// What one picture is drawn from. game: the game; st: the status record; fx: the effects' record, whose clock (now) and motion are set
// before each draw; lv: the level of the place in play; realm: the realm it is in (which sides of the place are water); walk: 1 while the
// last step was one of a held arrow (the pawn is drawn standing); lee: 1 while she plants herself at his side in rain (rules/lee.mjs);
// den_of: a wild Rupar's den tile.
// The art and the light come from main-load.mjs.
export function scene_new(game, status, fx) {
  return {
    game, lv: null, realm: null, st: status, fx, now: 0, motion: 1, lee: 0, walk: 0, veil: veil_new(), pz: pieces_new(), den_of,
    hold_art: null, pieces_art: null, wart: null, glint: null, glint_dim: null, marks: null, rest: 0, sunk: 0, ember: 0, light: null,
  };
}
