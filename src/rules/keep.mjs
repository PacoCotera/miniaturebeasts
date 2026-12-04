// Keeping still on a creature is one act (the reference's keepStill, holdStill and holdRun, index.html f901589 :2052-2067 and
// src/logic/ease.mjs): the note (one light), then the hold, then the note's line put on the box last so it stands over the hold's.
// The hold is one beat while any habit plays in the place; else waits until a stop, KEEP_MAX at most, the stops tested after each wait
// in this order: her ease is not what it was when the hold began, a tell started or ended in the place, the rain over the place started
// or stopped, the part of day changed. The plain hold is a loop inside one press: nothing of it is kept in the game.
// Not here: the rest at camp, and the offer's hold (the next job). The reference's "the day ends" stop is not made: no wait can end
// the walk.
import { MSG_KEPT, MSG_HAB_NOTE } from '../data/codes.mjs';
import { NOTE_PRI_PLAIN, NOTE_PRI_DAY } from '../data/day.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { CR_MAX, ST_TELLS } from '../data/creatures.mjs';
import { KEEP_MAX, KEEP_TEN, KEEP_EASE, KEEP_TELL, KEEP_WEATHER, KEEP_PART, KEEP_BEAT } from '../data/ease.mjs';
import { HAB_NONE } from '../data/habit.mjs';
import { SP_FLAGS, SPF_ROUTINE } from '../data/species.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { game_here, game_note_add, game_events_clear, game_msg_clear, game_count_press } from '../state/game.mjs';
import { day_part } from '../state/night.mjs';
import { weather_rain } from '../state/weather.mjs';
import { seen_is_seen } from './seen.mjs';
import { sight_has } from './sight.mjs';
import { note_take } from './note.mjs';
import { wait_light } from './wait.mjs';

// The ids of the creatures in a tell or a habit before a wait, in the place's order (the reference joins them into a text and compares).
const tell_ids = new Int16Array(CR_MAX);
let tell_count = 0;

// What was true before the wait: her ease when the hold began, the rain over the place, the part of day.
const before = { ease: 0, rain: 0, part: 0 };

function tells_take(game) {
  const place = game_here(game);
  tell_count = 0;
  for (let i = 0; i < place.cr_n; i++) {
    if (ST_TELLS[place.cr_st[i]] === 0) continue;
    tell_ids[tell_count] = place.cr_id[i];
    tell_count += 1;
  }
}

function tells_changed(game) {
  const place = game_here(game);
  let at = 0;
  for (let i = 0; i < place.cr_n; i++) {
    if (ST_TELLS[place.cr_st[i]] === 0) continue;
    if (at >= tell_count || tell_ids[at] !== place.cr_id[i]) return 1;
    at += 1;
  }
  return at !== tell_count ? 1 : 0;
}

// Does it rain over the place's column (never in a cave).
function rain_now(game, lv) {
  return lv.ground !== GROUND_CAVE && weather_rain(game.weather, game.cell % MAP_W) ? 1 : 0;
}

// Is a habit playing in the place, by a creature that is not hiding: then keeping still is one beat of it.
function habit_playing(game) {
  const place = game_here(game);
  for (let i = 0; i < place.cr_n; i++) if (place.cr_hab[i] !== HAB_NONE && place.cr_hide[i] === 0) return 1;
  return 0;
}

// The stop after a wait, in the reference's order, or -1 to go on.
function keep_stop(game, lv, i) {
  if (game_here(game).cr_ease[i] !== before.ease) return KEEP_EASE;
  if (tells_changed(game) === 1) return KEEP_TELL;
  if (rain_now(game, lv) !== before.rain) return KEEP_WEATHER;
  return day_part(game.spent) !== before.part ? KEEP_PART : -1;
}

// The hold: why it ended (KEEP_*); KEEP_BEAT for one beat while a habit plays.
function keep_run(game, lv, places, i) {
  if (habit_playing(game) === 1) {
    wait_light(game, lv, places);
    return KEEP_BEAT;
  }
  before.ease = game_here(game).cr_ease[i];
  for (let count = 0; count < KEEP_MAX; count++) {
    before.rain = rain_now(game, lv);
    before.part = day_part(game.spent);
    tells_take(game);
    wait_light(game, lv, places);
    const why = keep_stop(game, lv, i);
    if (why >= 0) return why;
  }
  return KEEP_TEN;
}

// A note is written first when she keeps a routine, is not hiding, his hand holds no fruit, the place is no cave, and her tile is seen
// and in sight.
function note_allowed(game, lv, i) {
  const place = game_here(game);
  if ((SP_FLAGS[place.cr_sp[i]] & SPF_ROUTINE) === 0 || place.cr_hide[i] !== 0 || game.carry !== 0 || lv.ground === GROUND_CAVE) return 0;
  return seen_is_seen(game, lv, place.cr_x[i], place.cr_y[i]) === 1 && sight_has(game, place.cr_x[i], place.cr_y[i]) === 1 ? 1 : 0;
}

// Keep still facing creature `i` (the one in front, or the one the check button is about): the note, the hold, then the lines: the hold's
// at the Call's priority, the note's over it. The press is counted once, before the note: a repeat that writes no note is still a press.
export function keep_still(game, lv, places, i) {
  const id = game_here(game).cr_id[i];
  game_events_clear(game);
  game_msg_clear(game);
  game_count_press(game);
  const noted = note_allowed(game, lv, i) === 1 ? note_take(game, lv, places, i) : 0;
  const why = keep_run(game, lv, places, i);
  if (why !== KEEP_BEAT) game_note_add(game, { kind: MSG_KEPT, a: why, b: 0, pri: NOTE_PRI_PLAIN, age: 0 });
  if (noted !== 0) game_note_add(game, { kind: MSG_HAB_NOTE, a: id, b: noted, pri: NOTE_PRI_DAY, age: 0 });
}
