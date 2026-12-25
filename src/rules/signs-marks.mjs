// The first-time lines of the marks look around and the map draw that no other sign names: a found landmark, a landmark told of, a bed,
// a dotted ring, a Loika last seen. A line is said only when the mark is drawn in front of him at that moment: it asks his own place (the
// place the game is in), never the whole land. A found landmark is said only where holding Call names it (PEEK_LANDMARK_NEAR); the dots
// of his way say nothing (their tile stands in the Probe's list from the start). After an action in a place each mark held there is said
// as a sign; rules/notes.mjs shows the loudest unspent one and spends it with its Probe tile (data/signs.mjs), so each is said once ever
// and never two in one press. Reads the map file's landmarks through the world (state/world.mjs `map`). Writes only through state/
// (game_note_say).
import {
  MSG_SIGN_LANDMARK, MSG_SIGN_LANDMARK_Q, MSG_SIGN_BED, MSG_SIGN_KEEPS, MSG_SIGN_SEEN,
} from '../data/codes.mjs';
import { ID_MAX } from '../data/night.mjs';
import { PEEK_LANDMARK_NEAR } from '../data/map.mjs';
import { SIGN_PRI_NOTICE } from '../data/signs.mjs';
import { once_met } from '../data/once-met.mjs';
import { TILE_LANDMARK, TILE_LANDMARKQ, TILE_BED, TILE_KEEPS, TILE_SEEN } from '../data/probe-tiles.mjs';
import { once_has } from '../state/once.mjs';
import { known_has_landmark, known_landmark_found, known_bed, known_keeps, KEEPS_SLOTS } from '../state/map-known.mjs';

// Is there a landmark in his own place, found (found is 1: and near enough for Call to read its name) or told of and not found (found is 0)?
function landmark_held(game, map, found) {
  const cell = game.cell;
  if (map === null || map === undefined || map.ok !== 1) return 0;
  if (known_has_landmark(map, cell) === 0 || known_landmark_found(game, map, cell) !== found) return 0;
  const far = Math.max(Math.abs(map.lm_x[cell] - game.x), Math.abs(map.lm_y[cell] - game.y)) > PEEK_LANDMARK_NEAR;
  return found === 1 && far ? 0 : 1;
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

// After an action in a place: the lines of the marks held in his own place. world: the world record (its `map` is the seed's map file), or null.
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
