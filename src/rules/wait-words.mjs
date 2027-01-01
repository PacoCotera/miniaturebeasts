// What a wait says of the weather, as codes (the reference's waitSnap and waitChanges, index.html:3241-3259): the weather is read before
// the wait's action and after it, and what changed is the line's parts. The snapshots are two fixed records of this module, filled in
// place: nothing is made per press. A part is a data/wait-words.mjs code with its way; the parts are kept in the order the reference joins
// them and packed two to a message number (a: the first and second, b: the third and fourth). The cups' part and the creatures' parts are
// further codes in that table; their jobs add a row of the table and one call to wait_words_add after wait_words_diff, and a fifth part
// needs a third message number. Not here: the map's wait and the fog's "drifts <way>" line (the map has no wait). Writes nothing of the
// game: it reads the weather through state/weather.mjs.
import { MAP_W } from '../data/expedition.mjs';
import { LEVEL_RAIN, DIR_EAST } from '../data/weather.mjs';
import {
  WAIT_STORM_PASSED, WAIT_RAIN_SETS_IN, WAIT_STORM_MOVES, WAIT_STORM_MOVES_OFF, WAIT_RAIN_EASES, WAIT_STORM_CREEPS, WAIT_FOG_ROLLS_IN,
  WAIT_FOG_DRIFTS_OFF,
  WAIT_WAY_SHIFT, WAIT_WAY_EAST, WAIT_WAY_WEST,
} from '../data/wait-words.mjs';
import { weather_level, weather_in_bank } from '../state/weather.mjs';

const S_BAND = 0;    // 1 while the band is on the map
const S_DIR = 1;     // its way, 1 east and -1 west
const S_LEVEL = 2;   // the level over his column
const S_FOG = 3;     // 1 in the bank
const S_N = 4;

const PARTS_MAX = 4;
const before = new Int8Array(S_N);
const after = new Int8Array(S_N);
const parts = new Uint8Array(PARTS_MAX);
let parts_n = 0;

function snap_fill(game, snap) {
  const weather = game.weather;
  snap[S_BAND] = weather.band_on;
  snap[S_DIR] = weather.band_dir;
  snap[S_LEVEL] = weather_level(weather, game.cell % MAP_W);
  snap[S_FOG] = weather_in_bank(weather, game.acts, game.cell);
}

// Read the weather before the action.
export function wait_words_before(game) {
  snap_fill(game, before);
}

function part_way(code, dir) {
  return code | ((dir === DIR_EAST ? WAIT_WAY_EAST : WAIT_WAY_WEST) << WAIT_WAY_SHIFT);
}

// What the level of the band's rain did, moving `dir`: it sets in, rises, moves off, eases or creeps on.
function level_part(level_before, level_after, dir) {
  if (level_after > level_before) {
    return level_after >= LEVEL_RAIN && level_before < LEVEL_RAIN ? WAIT_RAIN_SETS_IN : part_way(WAIT_STORM_MOVES, dir);
  }
  if (level_after < level_before) return level_after === 0 ? part_way(WAIT_STORM_MOVES_OFF, dir) : WAIT_RAIN_EASES;
  return part_way(WAIT_STORM_CREEPS, dir);
}

// The storm's part: gone, or said in a place only when the level was or is above 0. "Has passed" is said only of a band that was over his
// column this trip: the level reads 1 behind a band too, so it cannot tell a storm that crossed him from one that never came near.
function storm_part(trip) {
  if (before[S_BAND] !== 0 && after[S_BAND] === 0) return trip !== 0 ? WAIT_STORM_PASSED : 0;
  if (after[S_BAND] === 0 || (before[S_LEVEL] === 0 && after[S_LEVEL] === 0)) return 0;
  return level_part(before[S_LEVEL], after[S_LEVEL], after[S_DIR]);
}

function fog_part() {
  if (before[S_FOG] === 0 && after[S_FOG] !== 0) return WAIT_FOG_ROLLS_IN;
  if (before[S_FOG] !== 0 && after[S_FOG] === 0) return WAIT_FOG_DRIFTS_OFF;
  return 0;
}

// A further part, after the ones already made (the reference's order: storm, fog, cups, creatures).
function wait_words_add(part) {
  if (part === 0 || parts_n >= PARTS_MAX) return;
  parts[parts_n] = part;
  parts_n += 1;
}

// Read the weather after the action and make the parts of what changed; returns how many.
export function wait_words_diff(game) {
  snap_fill(game, after);
  parts_n = 0;
  parts.fill(0);   // wait_words_pack reads parts whatever parts_n is: an old weather part must not stay for the next line
  wait_words_add(storm_part(game.weather.trip));
  wait_words_add(fog_part());
  return parts_n;
}

// The parts packed for a message: 0 for the first and second, 1 for the third and fourth.
export function wait_words_pack(k) {
  return parts[2 * k] | (parts[2 * k + 1] << 8);
}

