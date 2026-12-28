// The map's sign book (the reference's mapSigns :5114 and pickSigns, src/logic/map-rules.mjs :59, for the signs the rewrite holds): which
// of the signs the Probe's sweep read in a place (state/place.mjs: tracks, a slow beat, a charged stone) the map shows now, with the pod
// found and the skull that rank above them. A reading shows on the turn it was made and the one after, faded then; never in a place he has
// explored, nor inside the fog bank. A cell with a skull or a pod shows whatever it holds; the others in the order of their priority (beat,
// charge, tracks, a warm stone) and then of their cell, as many as 40 % of the cells the map shows (at least three entries in all). One
// question stands behind the marks, the reach view's words and the card, so none of them can disagree.
// Read-only: no field of its own but the answer.
import { SP_N } from '../data/species.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import {
  SWEEP_BEAT, SWEEP_BOLT, SWEEP_WARM, SWEEP_READ,
  SIGN_BEAT, SIGN_POD, SIGN_TRACKS, SIGN_BOLT, SIGN_WARM, SIGN_OLD, SIGN_PRI_SKULL, SIGN_PRI_POD,
  SIGN_PRI_BEAT, SIGN_PRI_BOLT, SIGN_PRI_WARM,
  SIGN_PRI_TRACKS, SIGN_PRI_ALWAYS, SIGN_CAP_PERCENT, SIGN_CAP_LEAST, SIGN_AGE_MAX,
} from '../data/map.mjs';
import { dock_known_has } from './dock.mjs';
import { weather_in_bank } from './weather.mjs';
import { strike_skull_at } from './strike.mjs';
import { known_pod } from './map-known.mjs';

const SHOWN = new Uint8Array(MAP_CELLS);   // the answer: the SIGN_* bits of each cell

// Is one of the kinds of tracks read in a place one the Station does not know yet?
function tracks_unknown(game, tracks) {
  for (let sp = 0; sp < SP_N; sp++) {
    if (((tracks >>> sp) & 1) === 1 && dock_known_has(game.dock, sp) === 0) return 1;
  }
  return 0;
}

// What the sweep read in the place as SIGN_* bits, whatever its age: the beat, the charge, and tracks the Station has not a name for.
function reading_kinds(game, place) {
  const beat = (place.signs & SWEEP_BEAT) !== 0 ? SIGN_BEAT : 0;
  const bolt = (place.signs & SWEEP_BOLT) !== 0 ? SIGN_BOLT : 0;
  const warm = (place.signs & SWEEP_WARM) !== 0 ? SIGN_WARM : 0;
  return beat | bolt | warm | (tracks_unknown(game, place.tracks) === 1 ? SIGN_TRACKS : 0);
}

// The signs the sweep's reading of the cell shows (SIGN_* bits, SIGN_OLD with them when the sweep was a turn ago): none for a reading
// two turns old, in a place he has explored (nothing hidden is left to sign) or inside the fog bank.
function reading_shown(game, cell) {
  const place = game.place[cell];
  if (place.tracks === 0 && place.signs === 0) return 0;
  const age = game.days - place.sweep_turn;
  if (age > SIGN_AGE_MAX || place.walked === 1 || weather_in_bank(game.weather, game.acts, cell) !== 0) return 0;
  const kinds = reading_kinds(game, place);
  return kinds !== 0 && age !== 0 ? kinds | SIGN_OLD : kinds;
}

// Does the cell hold a pod he has seen: a place he has been in, a pod of it known?
function pod_shown(game, cell) {
  const place = game.place[cell];
  if (place.entered === 0) return 0;
  for (let i = 0; i < place.pod.count; i++) if (known_pod(game, cell, i) === 1) return 1;
  return 0;
}

// The priority of the cell's entry in the book: the highest thing it holds, 0 for none.
function entry_pri(game, cell) {
  if (strike_skull_at(game.strike, cell) === 1) return SIGN_PRI_SKULL;
  const kinds = SHOWN[cell];
  if ((kinds & SIGN_POD) !== 0) return SIGN_PRI_POD;
  if ((kinds & SIGN_BEAT) !== 0) return SIGN_PRI_BEAT;
  if ((kinds & SIGN_BOLT) !== 0) return SIGN_PRI_BOLT;
  if ((kinds & SIGN_TRACKS) !== 0) return SIGN_PRI_TRACKS;
  return (kinds & SIGN_WARM) !== 0 ? SIGN_PRI_WARM : 0;
}

// The entries of priority `pri` in the order of their cell take the next ranks from `rank`, and lose their signs once the cap is reached.
// Returns the next rank.
function cap_level(game, pri, rank, cap) {
  let next = rank;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    if (entry_pri(game, cell) !== pri) continue;
    if (next >= cap) SHOWN[cell] = 0;
    next += 1;
  }
  return next;
}

// Has the Probe read the place at `cell`, whatever it found there, and he has not walked it? The map draws it one step lighter.
export function known_place_read(game, cell) {
  const place = game.place[cell];
  return (place.signs & SWEEP_READ) !== 0 && place.entered === 0 ? 1 : 0;
}

// The SIGN_* bits of every cell the map shows a sign in, by cell, for what the beat, the charge, the tracks and the pods found hold.
// The array is the book's own and stands until the next call; the caller reads it at once.
export function known_signs(game) {
  let revealed = 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    SHOWN[cell] = reading_shown(game, cell) | (pod_shown(game, cell) === 1 ? SIGN_POD : 0);
    revealed += game.rev[cell];
  }
  const cap = Math.max(SIGN_CAP_LEAST, Math.floor((revealed * SIGN_CAP_PERCENT) / 100));
  let rank = 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) if (entry_pri(game, cell) >= SIGN_PRI_ALWAYS) rank += 1;
  for (let pri = SIGN_PRI_BEAT; pri >= SIGN_PRI_WARM; pri--) rank = cap_level(game, pri, rank, cap);
  return SHOWN;
}
