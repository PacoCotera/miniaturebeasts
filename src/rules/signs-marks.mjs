// The first-time lines of the marks the map and look around draw that no other sign names: a found landmark, a landmark told of, a bed,
// a dotted ring, a Loika last seen, the dots of the way. After an action in a place each mark the game holds now (the one the map or look
// around draws) is said as a sign; rules/notes.mjs shows the loudest unspent one and spends it with its Probe tile (data/signs.mjs), so
// each is said once ever and never two in one press. Reads the map file's landmarks through the world (state/world.mjs `map`).
// Writes only through state/ (game_note_say).
import {
  MSG_SIGN_LANDMARK, MSG_SIGN_LANDMARK_Q, MSG_SIGN_BED, MSG_SIGN_KEEPS, MSG_SIGN_SEEN, MSG_SIGN_DOTS,
} from '../data/codes.mjs';
import { ID_MAX } from '../data/night.mjs';
import { MAPFILE_CELLS } from '../data/mapfile.mjs';
import { SIGN_PRI_NOTICE } from '../data/signs.mjs';
import { once_met } from '../data/once-met.mjs';
import {
  TILE_LANDMARK, TILE_LANDMARKQ, TILE_BED, TILE_KEEPS, TILE_SEEN, TILE_DOTS,
} from '../data/probe-tiles.mjs';
import { once_has } from '../state/once.mjs';
import {
  known_has_landmark, known_landmark_found, known_bed, known_keeps, known_sighting_tile, known_place_trodden, KEEPS_SLOTS,
} from '../state/map-known.mjs';

// Is there a landmark (found is 1) or one told of and not found (found is 0) anywhere on the land? The map draws both at every size.
function landmark_held(game, map, found) {
  if (map === null || map === undefined || map.ok !== 1) return 0;
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    if (known_has_landmark(map, cell) === 1 && known_landmark_found(game, map, cell) === found) return 1;
  }
  return 0;
}

// Is a Loika's bed marked anywhere: the place her page holds it in.
function bed_held(game) {
  for (let id = 0; id < ID_MAX; id++) if (game.her.keep_cell[id] >= 0 && known_bed(game, game.her.keep_cell[id], id) === 1) return 1;
  return 0;
}

// Is a haunt she keeps by day marked anywhere.
function keeps_held(game) {
  const parts = KEEPS_SLOTS / ID_MAX;   // the parts of the day a page holds a haunt for
  for (let at = 0; at < KEEPS_SLOTS; at++) {
    const cell = game.her.keep_cell[(at / parts) | 0];
    if (cell >= 0 && known_keeps(game, cell, at) === 1) return 1;
  }
  return 0;
}

// Has any Loika a place she was last seen in.
function seen_held(game) {
  for (let id = 0; id < ID_MAX; id++) if (known_sighting_tile(game, id) >= 0) return 1;
  return 0;
}

// Says the sign of a mark that is held, when its tile is not met yet (a met one is said no more, so a press adds no note for it).
function say(game, note_say, held, kind, tile) {
  if (held === 1 && once_has(game.once, once_met(tile)) === 0) note_say(game, kind, 0, 0, SIGN_PRI_NOTICE);
}

// After an action in a place: the lines of the marks the game holds. world: the world record (its `map` is the seed's map file), or null.
// note_say: state/note-say.mjs game_note_say (handed in by rules/signs.mjs).
export function signs_marks(game, world, note_say) {
  const map = world === null ? null : world.map;
  say(game, note_say, landmark_held(game, map, 1), MSG_SIGN_LANDMARK, TILE_LANDMARK);
  say(game, note_say, landmark_held(game, map, 0), MSG_SIGN_LANDMARK_Q, TILE_LANDMARKQ);
  say(game, note_say, bed_held(game), MSG_SIGN_BED, TILE_BED);
  say(game, note_say, keeps_held(game), MSG_SIGN_KEEPS, TILE_KEEPS);
  say(game, note_say, seen_held(game), MSG_SIGN_SEEN, TILE_SEEN);
  const here = game.cell >= 0 && known_place_trodden(game, game.cell) === 1 ? 1 : 0;   // a cell of -1: no place
  say(game, note_say, here, MSG_SIGN_DOTS, TILE_DOTS);
}
