// The first-time lines of the marks look around and the map draw that no other sign names: a found landmark, a landmark told of, a bed,
// a dotted ring, a Loika last seen. A line is said only when the mark is drawn in front of him at that moment: it asks his own place (the
// place the game is in), never the whole land. A found landmark is said only where holding Call names it (PEEK_LANDMARK_NEAR); the dots
// of his way say nothing (their tile stands in the Probe's list from the start). After an action in a place each mark held there is said
// as a sign; rules/notes.mjs shows the loudest unspent one and spends it with its Probe tile (data/signs.mjs), so each is said once ever
// and never two in one press. Reads the map file's landmarks through the world's `map`; writes only through game_note_say.
// The same landmarks pay their Data once when found (landmark_pay), are counted for the Probe (landmark_count) and are a camp for the
// night within two tiles of them (landmark_camp, asked by rules/keep.mjs). `paid` is the place's own bit (state/place.mjs): 0 in an older
// save, so a landmark found before pays too, once; one that does not fit the hold says so once (paid 2) and
// stays unpaid; it pays at the next action with room.
import {
  MSG_LANDMARK_PAID, MSG_LANDMARK_WAITS, MSG_SIGN_LANDMARK, MSG_SIGN_LANDMARK_Q, MSG_SIGN_BED, MSG_SIGN_KEEPS, MSG_SIGN_SEEN,
} from '../data/codes.mjs';
import { ID_MAX } from '../data/night.mjs';
import { MAT_D, CAP } from '../data/hold.mjs';
import { LANDMARK_DATA, LANDMARK_CAMP_NEAR } from '../data/marks.mjs';
import { MAPFILE_CELLS } from '../data/mapfile.mjs';
import { LM_TRIP_MAX, LM_SPAN } from '../data/save-limits.mjs';
import { PHASE_PLACE, PHASE_MAP } from '../data/expedition.mjs';
import { PEEK_LANDMARK_NEAR } from '../data/map.mjs';
import { SIGN_PRI_NOTICE } from '../data/signs.mjs';
import { once_met } from '../data/once-met.mjs';
import { TILE_LANDMARK, TILE_LANDMARKQ, TILE_BED, TILE_KEEPS, TILE_SEEN } from '../data/probe-tiles.mjs';
import { once_has } from '../state/once.mjs';
import { game_set_msg } from '../state/game.mjs';
import { game_set_paid, game_set_paid_waits } from '../state/paid.mjs';
import { trip_lm_add } from '../state/bay.mjs';
import { hold_set_mat } from '../state/hold.mjs';
import { known_has_landmark, known_landmark_name, known_landmark_found, known_bed, known_keeps, KEEPS_SLOTS } from '../state/map-known.mjs';

// Is there a landmark in his own place: found (found is 1, and near enough for Call to read its name) or told of, not found (found 0)?
function landmark_held(game, map, found) {
  const cell = game.cell;
  if (map === null || map === undefined || map.ok !== 1) return 0;
  if (known_has_landmark(map, cell) === 0 || known_landmark_found(game, map, cell) !== found) return 0;
  const far = Math.max(Math.abs(map.lm_x[cell] - game.x), Math.abs(map.lm_y[cell] - game.y)) > PEEK_LANDMARK_NEAR;
  return found === 1 && far ? 0 : 1;
}

// What the place-name box says of the landmark of the place at `cell` (`map` may be null): 0 none, 1 told of and not found, 2 found.
// Asked as he comes in, before the place counts as entered (an entered place has every tile seen). The box tells only what the map's
// mark tells: a landmark the map file holds.
export function landmark_arrival(game, map, cell) {
  if (map === null || map === undefined || known_has_landmark(map, cell) === 0) return 0;
  return known_landmark_found(game, map, cell) === 1 ? 2 : 1;
}

// Is a Loika's bed marked in his own place.
function bed_held(game) {
  for (let id = 0; id < ID_MAX; id++) if (known_bed(game, game.cell, id) === 1) return 1;
  return 0;
}

// Is a haunt she keeps by day marked in his own place.
function keeps_held(game) {
  for (let at = 0; at < KEEPS_SLOTS; at++) if (known_keeps(game, game.cell, at) === 1) return 1;
  return 0;
}

// Has a Loika her last sighting in his own place.
function seen_held(game) {
  for (let id = 0; id < ID_MAX; id++) if (game.her.seen_cell[id] === game.cell && game.her.seen_tile[id] >= 0) return 1;
  return 0;
}

// Says the sign of a mark that is held, when its tile is not met yet (a met one is said no more, so a press adds no note for it).
function say(game, note_say, held, kind, tile) {
  if (held === 1 && once_has(game.once, once_met(tile)) === 0) note_say(game, kind, 0, 0, SIGN_PRI_NOTICE);
}

// After an action in a place: the lines of the marks held in his own place. world: the world record (its `map`), or null.
// note_say: state/note-say.mjs game_note_say (handed in by rules/signs.mjs).
export function signs_marks(game, world, note_say) {
  if (game.cell < 0) return;   // no place: nothing is drawn in front of him
  const map = world === null ? null : world.map;
  say(game, note_say, landmark_held(game, map, 1), MSG_SIGN_LANDMARK, TILE_LANDMARK);
  say(game, note_say, landmark_held(game, map, 0), MSG_SIGN_LANDMARK_Q, TILE_LANDMARKQ);
  say(game, note_say, bed_held(game), MSG_SIGN_BED, TILE_BED);
  say(game, note_say, keeps_held(game), MSG_SIGN_KEEPS, TILE_KEEPS);
  say(game, note_say, seen_held(game), MSG_SIGN_SEEN, TILE_SEEN);
}

// The map of the land in play, or null when the game holds none (a seed with no map file has no landmark).
function map_of(game) {
  const world = game.world;
  return world === null || world === undefined || world.map === undefined || world.map === null || world.map.ok !== 1 ? null : world.map;
}

// How many landmarks of the land are found, and how many the land has: out.lm_found and out.lm_total (the Probe's record).
export function landmark_count(game, out) {
  const map = map_of(game);
  out.lm_found = 0;
  out.lm_total = 0;
  if (map === null) return;
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    if (known_has_landmark(map, cell) === 0) continue;
    out.lm_total += 1;
    out.lm_found += known_landmark_found(game, map, cell);
  }
}

// Pays the landmarks found and not yet paid, as many as the hold has room for, and says it in one line: "<Name> · found · +3 Data", or for
// several together their count. When none paid and a found one finds no room, says once that it waits ("<Name> · found · 3 Data when
// there is room"; the place's paid bit becomes 2, so it is not said again); it pays as above when there is room. Returns how many
// paid or were told. Called after an action in a place (rules/signs.mjs) and at a load into the field.
// pri: the priority of the line among the press's notes (note_say: game_note_say, handed in by
// rules/signs.mjs); 0 sets it as the box's own line (a load into the field, which has no press).
export function landmark_pay(game, pri, note_say) {
  const map = map_of(game);
  if (map === null) return 0;
  let paid = 0;
  let last = -1;
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    if (game.place[cell].paid === 1 || known_landmark_found(game, map, cell) === 0) continue;
    if (CAP - game.hold.mat[MAT_D] < LANDMARK_DATA) break;   // full: it stays unpaid
    hold_set_mat(game.hold, MAT_D, game.hold.mat[MAT_D] + LANDMARK_DATA);
    // found when first told of: told once already, it is an earlier walk's
    if (game.place[cell].paid === 0) trip_lm_add(game.trip, game.world.slot, cell);
    game_set_paid(game, cell);
    paid += 1;
    last = cell;
  }
  if (paid === 0) return landmark_wait(game, map, pri, note_say);
  if (pri > 0) note_say(game, MSG_LANDMARK_PAID, paid, last, pri);
  else game_set_msg(game, MSG_LANDMARK_PAID, paid, last);
  return paid;
}

// Nothing paid for lack of room: the found landmarks not yet told of say once that they wait. Returns how many were told.
function landmark_wait(game, map, pri, note_say) {
  let told = 0;
  let last = -1;
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    if (game.place[cell].paid !== 0 || known_landmark_found(game, map, cell) === 0) continue;
    game_set_paid_waits(game, cell);
    trip_lm_add(game.trip, game.world.slot, cell);   // found when first told of: the walk's finds go home with it
    told += 1;
    last = cell;
  }
  if (told > 0 && pri > 0) note_say(game, MSG_LANDMARK_WAITS, told, last, pri);
  if (told > 0 && pri === 0) game_set_msg(game, MSG_LANDMARK_WAITS, told, last);
  return told;
}

// A game opened in the field (a load, a land taken up): what was found before it paid pays now, as many as fit, and the box says it.
export function landmark_pay_load(game) {
  return game.phase === PHASE_PLACE || game.phase === PHASE_MAP ? landmark_pay(game, 0, null) : 0;
}

// Is he on a found landmark's tile, or within LANDMARK_CAMP_NEAR tiles of it, in its own place? At night it is a camp (keep.mjs).
export function landmark_camp(game) {
  const map = map_of(game);
  if (map === null || game.cell < 0 || game.phase !== PHASE_PLACE) return 0;
  if (known_has_landmark(map, game.cell) === 0 || known_landmark_found(game, map, game.cell) === 0) return 0;
  const near = Math.max(Math.abs(map.lm_x[game.cell] - game.x), Math.abs(map.lm_y[game.cell] - game.y));
  return near <= LANDMARK_CAMP_NEAR ? 1 : 0;
}

// The kind of the found landmark of the place at `cell` (land/landmarks-k.mjs LM_*): -1 for a place with none, or one not found.
export function landmark_found_kind(game, cell) {
  const map = map_of(game);
  if (map === null || known_has_landmark(map, cell) === 0 || known_landmark_found(game, map, cell) === 0) return -1;
  return map.lm_kind[cell] - 1;
}

// What each pending trip's landmarks say, in the order found, read from the map of the land each lies in (map_at(slot): that map,
// or null when it cannot be read: then none is sent): for the shared save's trip rows (platform/station-old-out.mjs).
// `say(map, cell)` is one landmark's word.
function dock_trip_landmarks(game, map_at, say) {
  const list = [];
  for (let i = 0; i < game.dock.trip_n; i++) {
    list.push([]);
    for (let k = 0; k < LM_TRIP_MAX; k++) {
      const code = game.dock.trip_lm[i * LM_TRIP_MAX + k] - 1;
      const cell = code % LM_SPAN;
      const map = code >= 0 ? map_at((code / LM_SPAN) | 0) : null;
      const held = cell < MAPFILE_CELLS && map?.ok === 1 && known_has_landmark(map, cell) === 1;
      if (held) list[i].push(say(map, cell));
    }
  }
  return list;
}
// Each landmark's name, the words of the Station's receipt; and its kind (land/landmarks-k.mjs LM_*), which the Station names a
// picture by (it does not carry the land's name lists).
export const dock_trip_names = (game, map_at) => dock_trip_landmarks(game, map_at, known_landmark_name);
export const dock_trip_kinds = (game, map_at) => dock_trip_landmarks(game, map_at, (map, cell) => map.lm_kind[cell] - 1);
