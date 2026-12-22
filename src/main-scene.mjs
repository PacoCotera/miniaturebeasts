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
import { known_entered_name } from './state/map-known.mjs';
import { GOAL_TARGET, GOAL_LAST } from './data/codes.mjs';
import { target_name, place_where } from './ui/map-card.mjs';
import { APRON, BAR_H, SCREEN_W, TILE } from './data/walk.mjs';
import { name_out } from './state/restore-dock.mjs';
import { partner_pick } from './rules/partner.mjs';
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
  status.here_name = game.phase === PHASE_MAP ? known_entered_name(game, loaded.map, game.cell) : '';
  const facing_land = game.phase === PHASE_MAP && status.ahead === AHEAD_LAND;
  status.ahead_name = facing_land ? known_entered_name(game, loaded.map, status.ahead_cell) : '';
}

// The status record before a draw: who walks with him as the clock stands (wall_ms, the wall clock in milliseconds; every picture asks, so
// the partner is chosen again when the carried list or her growing time changes), her name for the screen's words, then the rules' fill.
export function status_make(status, game, held, wall_ms) {
  partner_pick(game, Math.floor(wall_ms / 1000));
  status.pt_name = game.partner >= 0 ? name_out(game.dock.mibi_name, game.partner) : '';
  expedition_status(status, game, held);
}

// Is the explorer on the right half of the screen? Then the menu's box stands on the left (the reference puts it
// on the side away from him).
export function pawn_right(play) {
  if (play.game.phase !== PHASE_PLACE || play.game.cam === null) return 0;
  return (play.game.x + APRON) * TILE + (TILE >> 1) - play.game.cam.x > (SCREEN_W >> 1) ? 1 : 0;
}

// The screen y of the foot of the explorer's tile (under the top bar), for the message box to keep clear of him; -1 when
// he is not in a place.
export function pawn_foot(play) {
  if (play.game.phase !== PHASE_PLACE || play.game.cam === null) return -1;
  return BAR_H + (play.game.y + APRON + 1) * TILE - play.game.cam.y;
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
// before each draw; lv: the level of the place in play; walk: 1 while the last step was one of a held arrow (the pawn is drawn
// standing). The art and the light come from main-load.mjs.
export function scene_new(game, status, fx) {
  return {
    game, lv: null, st: status, fx, now: 0, motion: 1, walk: 0, veil: veil_new(), pz: pieces_new(),
    hold_art: null, pieces_art: null, wart: null, glint: null, glint_dim: null, marks: null, rest: 0, ember: 0, light: null,
  };
}
