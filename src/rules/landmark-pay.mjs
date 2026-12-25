// A landmark found pays once, and a found landmark is a camp for the night (owner 12-24 "ok all" on the marks page, section 2). Found is
// the map's own word (state/map-known.mjs known_landmark_found: its tile is seen). `paid` is the place's own bit (state/place.mjs): all 0
// in an older save, so a landmark found before this build pays too, once. Data is paid as a strike mark pays it (rules/hold.mjs
// hold_mat_add); a landmark that does not fit the hold stays unpaid and pays at the next action with room for it.
import { MSG_LANDMARK_PAID } from '../data/codes.mjs';
import { MAT_D, CAP } from '../data/hold.mjs';
import { LANDMARK_DATA, LANDMARK_CAMP_NEAR } from '../data/marks.mjs';
import { MAPFILE_CELLS } from '../data/mapfile.mjs';
import { PHASE_PLACE, PHASE_MAP } from '../data/expedition.mjs';
import { NOTE_PRI_PLAIN } from '../data/day.mjs';
import { known_landmark_found, known_has_landmark } from '../state/map-known.mjs';
import { game_set_msg } from '../state/game.mjs';
import { game_set_paid } from '../state/paid.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { end_can_send } from '../state/hold.mjs';
import { at_night } from '../state/night.mjs';
import { hold_mat_add } from './hold.mjs';

// The map of the land in play, or null when the game holds none (a seed with no map file has no landmark).
function map_of(game) {
  const world = game.world;
  return world === null || world === undefined || world.map === undefined || world.map.ok !== 1 ? null : world.map;
}

// How many landmarks of the land are found, and how many the land has: out[0] found, out[1] total.
export function landmark_count(game, out) {
  const map = map_of(game);
  out[0] = 0;
  out[1] = 0;
  if (map === null) return;
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    if (known_has_landmark(map, cell) === 0) continue;
    out[1] += 1;
    out[0] += known_landmark_found(game, map, cell);
  }
}

// Pays the landmarks found and not yet paid, as many as the hold has room for, and says it in one line: "<Name> · found · +3 Data", or for
// several together their count. Returns how many paid. Called after an action in a place (rules/signs.mjs) and at a load into the field.
// note: 1 puts the line among the press's notes; 0 sets it as the box's own line (a load into the field, which has no press).
export function landmark_pay(game, note) {
  const map = map_of(game);
  if (map === null) return 0;
  let paid = 0;
  let last = -1;
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    if (game.place[cell].paid === 1 || known_landmark_found(game, map, cell) === 0) continue;
    if (CAP - game.hold.mat[MAT_D] < LANDMARK_DATA) break;   // full: it stays unpaid
    hold_mat_add(game, MAT_D, LANDMARK_DATA);
    game_set_paid(game, cell);
    paid += 1;
    last = cell;
  }
  if (paid > 0 && note === 1) game_note_say(game, MSG_LANDMARK_PAID, paid, last, NOTE_PRI_PLAIN);
  if (paid > 0 && note === 0) game_set_msg(game, MSG_LANDMARK_PAID, paid, last);
  return paid;
}

// A game opened in the field (a load, a land taken up): what was found before it paid pays now, as many as fit, and the box says it.
export function landmark_pay_load(game) {
  return game.phase === PHASE_PLACE || game.phase === PHASE_MAP ? landmark_pay(game, 0) : 0;
}

// Is he on a found landmark's tile, or within LANDMARK_CAMP_NEAR tiles of it, in its own place?
function landmark_near(game) {
  const map = map_of(game);
  if (map === null || game.cell < 0 || game.phase !== PHASE_PLACE) return 0;
  if (known_has_landmark(map, game.cell) === 0 || known_landmark_found(game, map, game.cell) === 0) return 0;
  const near = Math.max(Math.abs(map.lm_x[game.cell] - game.x), Math.abs(map.lm_y[game.cell] - game.y));
  return near <= LANDMARK_CAMP_NEAR ? 1 : 0;
}

// Does the night's rest run to dawn here: at the camp (where the expedition was set out from), or at night by a found landmark.
// By day a landmark changes nothing.
export function camp_can_rest(game) {
  return end_can_send(game) === 1 || (at_night(game) && landmark_near(game) === 1) ? 1 : 0;
}
