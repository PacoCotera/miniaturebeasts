// Noting a habit (the reference's habits.mjs rangeOf, givesAt, sleeperGives and index.html noteHabit :2290). The tables are pure: what a
// note gives is a function of the range, the air, the hour and whether she is stirred. What a note gives is the GOT_* bits of
// data/habit.mjs; a sleeper's note may also leave a keepsake, the one more bit NOTE_KEEPSAKE beside them. note_take is the note itself: it
// reads her and the day, writes her record, the day's marks, the Data, the keepsake and the Log's rows in the reference's order, spends
// its one light as a wait does and returns the parts of its line.
// Not carried (docs/differences.md): the card's `filled`, the counts of a record, the stats, the note's sparkle and `S.follow`.
import {
  RANGE_FAR, RANGE_MID, RANGE_NEAR, RANGE_FAR_OVER, RANGE_MID_FROM, GOT_COAT, GOT_FACE, GOT_PLACE, NOTE_KEEPSAKE,
  HAB_NONE, HAB_SLEEP, HAB_CALM, HAB_DIG, HAB_NAP, HAB_LUMBER, HAB_PLACE_AT_DUSK, habit_row, habit_kind,
  habit_sample, REC_NOTED, REC_KEPT, NOTED_SLEEPER, NOTED_STILL, NOTED_SIGHT, NOTE_B_HAB, NOTE_B_ASLEEP, NOTE_B_RANGE, NOTE_B_GIVES,
  NOTE_B_FIRST, NOTE_B_SIGHTING, NOTE_B_STIRRED, NOTE_B_ITEM, NOTE_B_NO_ROOM, NOTE_B_MADE,
} from '../data/habit.mjs';
import { PART_DUSK, PART_MORNING } from '../data/day.mjs';
import { HINT_FRUIT, HINT_STONES } from '../data/diet.mjs';
import { SP_UNTUVA, SP_TUIKIS, SP_AZKON } from '../data/species.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { EASE_UP } from '../data/ease.mjs';
import { MAT_D } from '../data/hold.mjs';
import { game_here } from '../state/game.mjs';
import { trip_habit_add } from '../state/bay.mjs';
import { level_dgap_of } from '../state/level-dgap.mjs';
import { game_cr_hab_note } from '../state/creature-routine.mjs';
import { night_rec, night_rec_set, night_noted_add, night_noted_has, day_part } from '../state/night.mjs';
import { her_keep_put, her_keep_place } from '../state/her.mjs';
import { cheb } from './cheb.mjs';
import { habit_asleep, habit_air_clear } from './habit.mjs';
import { creatures_rt_part } from './night.mjs';
import { round_bush, round_azkon_stop } from './round.mjs';
import { hold_mat_add, hold_keepsake_add } from './hold.mjs';
import { book_note, book_note_detail, book_near, book_find } from './book.mjs';
import { moment_nap_round } from './moment.mjs';
import { wait_light } from './wait.mjs';
import { follow_set } from './follow.mjs';

// The range of a note: far is more than 5 tiles, mid 3 to 5, near 2 or closer. distance: the larger of the two distances.
export function note_range(distance) {
  if (distance > RANGE_FAR_OVER) return RANGE_FAR;
  return distance >= RANGE_MID_FROM ? RANGE_MID : RANGE_NEAR;
}

// What a note gives by range (the range rule 3A): far, where she goes, in clear air and by day; else the shape only (nothing). Mid her
// coat, in any air; near her face. `clear`: no rain and no fog (weather only); `by_day`: the hour lets the place be seen (note_place_seen).
export function note_gives(range, clear, by_day) {
  if (range === RANGE_FAR) return clear !== 0 && by_day !== 0 ? GOT_PLACE : 0;
  return range === RANGE_MID ? GOT_COAT : GOT_FACE;
}

// Is the place she goes seen at this part of day: by day, and at dusk for a habit whose row says so (data/habit.mjs HAB_PLACE_AT_DUSK).
export function note_place_seen(part, row) {
  return part < PART_DUSK || (part === PART_DUSK && HAB_PLACE_AT_DUSK[row] === 1) ? 1 : 0;
}

// What a note on a sleeper gives (curled at her bed, from dusk through the night): her coat from mid while it is still dusk, never her
// face, never by night; the keepsake from near and not while she is stirred (her ease is ears up): near is not the easy range.
export function note_sleeper(range, part, stirred) {
  const gives = part === PART_DUSK && range !== RANGE_FAR ? GOT_COAT : 0;
  return range === RANGE_NEAR && stirred === 0 ? gives | NOTE_KEEPSAKE : gives;
}

// What a note of this range would give her now, by the day's air and hour (the watch view's chip says it before the note is made).
// `row`: her habit's row (data/habit.mjs habit_row).
export function note_gives_now(game, lv, range, row) {
  return note_gives(range, habit_air_clear(game, lv), note_place_seen(day_part(game.spent), row));
}

// The note being made: what she does (HAB_NONE is the plain sight), whether she is a sleeper at her bed, the range, and what the steps
// below found out. A fixed record, as the other rules keep theirs.
const making = { id: 0, kind: 0, hab: 0, asleep: 0, range: 0, stirred: 0, gives: 0, keep: 0, first: 0, sighting: 0, item: 0, no_room: 0 };

function note_look(game, i) {
  const place = game_here(game);
  making.id = place.cr_id[i];
  making.kind = place.cr_sp[i];
  making.asleep = place.cr_hab[i] === HAB_NONE && habit_asleep(game, i, creatures_rt_part(game.spent, 1), 0) === 1 ? 1 : 0;
  making.hab = making.asleep === 1 ? HAB_SLEEP : place.cr_hab[i];
  making.range = note_range(cheb(place.cr_x[i], place.cr_y[i], game.x, game.y));
  making.stirred = making.asleep === 1 && place.cr_ease[i] >= EASE_UP ? 1 : 0;
  making.gives = 0;
  making.keep = 0;
  making.first = 0;
  making.sighting = 0;
  making.item = 0;
  making.no_room = 0;
}

// Was this range of the habit in play already noted in this play? Her habit's squares are its own: a plain sight noted today or another
// habit's note at the range does not count.
export function note_habit_made(game, i, range) {
  return ((game_here(game).cr_hab_notes[i] >> range) & 1);
}

// Was this range already noted: of a habit in play, in this play; of a sleeper's, today; of a plain sight, today.
function note_repeated(game, i) {
  if (game_here(game).cr_hab[i] !== HAB_NONE) return note_habit_made(game, i, making.range);
  return night_noted_has(game.night, making.id, (making.hab === HAB_SLEEP ? NOTED_SLEEPER : NOTED_STILL) + making.range);
}

// Is there something left to learn by watching creature `i` now: a note at her range to make (a habit in play: once a range a play; a
// sleeper's or a plain sight: once a range a day), or the habit that plays missing from her record (a range that notes is a step away).
export function note_pending(game, i) {
  note_look(game, i);
  if (making.hab !== HAB_NONE && making.asleep === 0 && (night_rec(game.night, making.id, making.hab) & REC_NOTED) === 0) return 1;
  return note_repeated(game, i) === 0 ? 1 : 0;
}

// The marks of the note: the play's bit; the day's bit of the sleeper (a stirred sleeper's near note does not use up the range), or the
// day's bit of the plain sight.
function note_mark(game, i) {
  if (game_here(game).cr_hab[i] !== HAB_NONE) game_cr_hab_note(game, i, making.range);
  if (making.hab !== HAB_SLEEP) night_noted_add(game.night, making.id, NOTED_STILL + making.range);
  else if (making.stirred === 0 || making.range !== RANGE_NEAR) night_noted_add(game.night, making.id, NOTED_SLEEPER + making.range);
}

// What the note gives, and her record of the habit: the GOT_* bits and that a range was noted. The keepsake is from near; of a
// sleeper's note it is the table's.
function note_gain(game, lv) {
  const part = day_part(game.spent);
  let gives;
  if (making.asleep === 1) {
    gives = note_sleeper(making.range, part, making.stirred);
    making.keep = (gives & NOTE_KEEPSAKE) !== 0 ? 1 : 0;
  } else {
    gives = note_gives(making.range, habit_air_clear(game, lv), note_place_seen(part, habit_row(making.kind, making.hab)));
    making.keep = making.range === RANGE_NEAR ? 1 : 0;
  }
  making.gives = gives & ~NOTE_KEEPSAKE;
  making.first = (night_rec(game.night, making.id, making.hab) & REC_NOTED) === 0 ? 1 : 0;
  night_rec_set(game.night, making.id, making.hab, making.gives | REC_NOTED);
}

// The Data of the note: 1 on her first note of the habit, else 1 for the day's first sighting of her (paid, or the hold full, once).
// The line says +1 Data only when it went in.
function note_data(game) {
  if (making.first === 1) {
    making.first = hold_mat_add(game, MAT_D, 1) > 0 ? 1 : 0;
    return;
  }
  if (night_noted_has(game.night, making.id, NOTED_SIGHT) === 1) return;
  night_noted_add(game.night, making.id, NOTED_SIGHT);
  making.sighting = hold_mat_add(game, MAT_D, 1) > 0 ? 1 : 0;
}

// The habit whose keepsake this note may leave: the one in play or asleep; of a plain sight the first she has not yet given, calm's then
// sleep's (the reference's list order, not the code order); -1 for none.
function note_keepsake_of(game) {
  const kept = (hab) => night_rec(game.night, making.id, hab) & REC_KEPT;
  if (making.hab !== HAB_NONE) return habit_sample(making.kind, making.hab) !== 0 && kept(making.hab) === 0 ? making.hab : -1;
  // a kind with habits of her own leaves nothing of a plain sight: the list is the Loika's
  if (habit_row(making.kind, HAB_CALM) !== HAB_CALM) return -1;
  if (kept(HAB_CALM) === 0) return HAB_CALM;
  return kept(HAB_SLEEP) === 0 ? HAB_SLEEP : -1;
}

// From near she leaves a keepsake, once: it goes into the satchel, or stays in the world when there is no room.
function note_keepsake(game, land) {
  const hab = making.keep === 1 ? note_keepsake_of(game) : -1;
  if (hab < 0) return;
  const item = habit_sample(making.kind, hab);
  if (hold_keepsake_add(game, making.id, item) === 0) {
    making.no_room = 1;
    return;
  }
  night_rec_set(game.night, making.id, hab, REC_KEPT);
  making.item = item;
  book_find(game, land, making.id, making.item);
}

// A far note of an Untuva's trundle or an Azkon's lumbering says where she goes: her page keeps the bush of her stop at this part of
// day (an Azkon's is the next of her round, round_azkon_stop; the map's Mibis layer marks it, rules/prints.mjs writes the Loika's haunts
// the same way). The nap of her round says where she ate, the bush of her afternoon stop; the nap after a fruit
// he put down ate at no bush of hers.
const note_goes = () => (making.kind === SP_UNTUVA || (making.kind === SP_AZKON && making.hab === HAB_LUMBER) ? 1 : 0);
function note_bush(game, lv, i) {
  const stop = making.kind === SP_AZKON ? round_azkon_stop(game, i) : day_part(game.spent) - PART_MORNING;
  if (note_goes() === 0 || (making.gives & GOT_PLACE) === 0 || stop < 0 || stop > 2) return;
  if (making.kind === SP_UNTUVA && making.hab === HAB_NAP && moment_nap_round(game, making.id) === 0) return;
  const slot = round_bush(lv, making.id, stop);
  if (slot < 0) return;
  her_keep_put(game.her, making.id, day_part(game.spent), lv.feat_y[slot] * 256 + lv.feat_x[slot], HINT_FRUIT);
  her_keep_place(game.her, making.id, game.cell);
}

// A far note of a Tuikis's dig says where she goes: her page keeps her stones (her spot) at this part of day, and the map marks them.
function note_stones(game, lv, i) {
  const k = level_dgap_of(lv, i);
  if (making.kind !== SP_TUIKIS || making.hab !== HAB_DIG || (making.gives & GOT_PLACE) === 0 || k < 0) return;
  her_keep_put(game.her, making.id, day_part(game.spent), lv.dgap_y[k] * 256 + lv.dgap_x[k], HINT_STONES);
  her_keep_place(game.her, making.id, game.cell);
}

// The note's parts, packed for its line (data/habit.mjs NOTE_B_*). The bit NOTE_B_MADE says a note was made, whatever else is 0.
function note_pack() {
  const stirred = making.range === RANGE_NEAR ? making.stirred : 0;
  return (1 << NOTE_B_MADE) | (making.hab << NOTE_B_HAB) | (making.asleep << NOTE_B_ASLEEP) | (making.range << NOTE_B_RANGE) |
    (making.gives << NOTE_B_GIVES) | (making.first << NOTE_B_FIRST) | (making.sighting << NOTE_B_SIGHTING) | (stirred << NOTE_B_STIRRED) |
    (making.item << NOTE_B_ITEM) | (making.no_room << NOTE_B_NO_ROOM);
}

// Keeping still in sight of a named Loika `i` is a note at any moment, by the range rule: a habit in play or a sleeper is noted as what she
// does, else she is simply there. One note for each range a day (a play: each range of the play). The note spends one light as a wait does.
// Returns the parts of the note's line, or 0 when this range was noted already: nothing is written and nothing is spent.
export function note_take(game, lv, places, i) {
  follow_set(game, game_here(game).cr_id[i]);   // the reference's noteHabit: noting her makes her the one the goal follows, repeated or not
  note_look(game, i);
  if (note_repeated(game, i) === 1) return 0;
  note_mark(game, i);
  // the walk's habits go home with it; a sleeper of a kind with habits of its own has none to name (its sleep is no row of its table)
  const named = making.asleep === 0 || habit_kind(making.kind) === 0;
  if (making.hab !== HAB_NONE && named) trip_habit_add(game.trip, habit_row(making.kind, making.hab));
  note_gain(game, lv);
  const land = places !== null ? places.realm.land[game.cell] : 0;
  if (making.range !== RANGE_NEAR) book_note(game, land, making.id, book_note_detail(making.hab, making.range, making.gives));
  else book_near(game, land, making.id);
  note_data(game);
  note_bush(game, lv, i);
  note_stones(game, lv, i);
  note_keepsake(game, land);
  const parts = note_pack();
  wait_light(game, lv, places);
  return parts;
}
