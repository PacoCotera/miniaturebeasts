// The watch view's reading of a play: who ✓ opens it on, whether she is still playing, and what the view says of her (range, tiles, what a
// note gives now, the stay that is left, the beat). Reads only: the note, the stay and the heard step are the field's own rules, and the
// view's keys go through them (main-watch.mjs).
import { ACT_UP, ACT_RIGHT, ACT_DOWN, ACT_LEFT, CHECK_KEEP, CHECK_KEEP_TO } from '../data/codes.mjs';
import { HAB_NONE, HAB_SAMPLE, RANGE_NEAR, RANGE_FAR, NOTE_B_ITEM, habit_row, habit_kind } from '../data/habit.mjs';
import { SAMPLE_NONE, SAMPLE_TAKEN, SAMPLE_COME, WATCH_POSES } from '../data/watch.mjs';
import { SP_FLAGS, SPF_ROUTINE } from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { walk_dir_of, walk_goes } from './walk.mjs';
import { night_is_routine, night_is_named } from '../state/night.mjs';
import { cheb } from './cheb.mjs';
import { finds_action } from './finds.mjs';
import { check_label_slot } from './check-her.mjs';
import { ease_stay_left, ease_hidden } from './ease.mjs';
import { note_range, note_gives_now, note_pending, note_habit_made } from './note.mjs';
import { sight_reaches } from './sight.mjs';

export const WATCH_NONE = -1;
const LEAP_MAX = 6;   // more steps than any range is across

// What the view says of her, one fixed record as the other rules keep theirs: filled by watch_read.
const READING = { hab: 0, id: 0, tiles: 0, range: 0, gives: 0, noted: 0, stay: 0, beat: 0, near: 0, far: 0 };

// Has the watch pictures for creature `i`'s habit: a named Loika at her routine, or a named one of a kind with habits of its own whose
// habit row WATCH_POSES holds (the Untuva's trundle and nap). The pictures are read by the habit's row, not its code.
function watch_has(game, place, i) {
  const id = place.cr_id[i];
  if (night_is_routine(game.night, id) === 1) return true;
  const sp = place.cr_sp[i];
  return habit_kind(sp) === 1 && night_is_named(game.night, id) === 1 && habit_row(sp, place.cr_hab[i]) < WATCH_POSES.length;
}

// The named wild one ✓ is about while she plays a habit, as her place in the list, or WATCH_NONE: the same answer the check button gives
// for keeping still, so the view opens on whoever ✓ would have noted.
export function watch_who(game, lv, world) {
  const action = finds_action(game, lv, world);
  if (action !== CHECK_KEEP && action !== CHECK_KEEP_TO) return WATCH_NONE;
  const place = game_here(game);
  const i = check_label_slot();
  if (i < 0) return WATCH_NONE;
  const open = place.cr_hab[i] !== HAB_NONE && watch_has(game, place, i) && note_pending(game, i) === 1;
  return open ? i : WATCH_NONE;
}

// Where creature `id` stands in the list while her habit still plays and she is in sight, else WATCH_NONE.
export function watch_slot(game, id) {
  const place = game_here(game);
  for (let i = 0; i < place.cr_n; i++) {
    if (place.cr_id[i] !== id) continue;
    const plays = place.cr_hab[i] !== HAB_NONE && place.cr_gone[i] === 0 && place.cr_hide[i] === 0;
    return plays && sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 1 ? i : WATCH_NONE;
  }
  return WATCH_NONE;
}

// The press that takes one step toward her (nearer) or away from her along the longer of the two distances, from a tile dx, dy from her.
function step_act(dx, dy, nearer) {
  const toward = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? ACT_RIGHT : ACT_LEFT) : (dy > 0 ? ACT_DOWN : ACT_UP);
  if (nearer) return toward;
  return toward === ACT_RIGHT ? ACT_LEFT : toward === ACT_LEFT ? ACT_RIGHT : toward === ACT_DOWN ? ACT_UP : ACT_DOWN;
}

// The press that takes one step toward her (nearer) or away from her.
export function watch_step(game, i, nearer) {
  const place = game_here(game);
  return step_act(place.cr_x[i] - game.x, place.cr_y[i] - game.y, nearer);
}

// How many one-tile steps take him into the next range toward her (nearer) or away from her, walked on the level as it is now: 0 when
// there is no such range (nearer than near, farther than far) or a step on the way does not take him (the press then does nothing).
export function watch_leap(game, lv, i, nearer) {
  const place = game_here(game);
  const cx = place.cr_x[i];
  const cy = place.cr_y[i];
  const goal = note_range(cheb(cx, cy, game.x, game.y)) + (nearer ? 1 : -1);
  if (goal < RANGE_FAR || goal > RANGE_NEAR) return 0;
  let x = game.x;
  let y = game.y;
  for (let steps = 1; steps <= LEAP_MAX; steps++) {
    const dir = walk_dir_of(step_act(cx - x, cy - y, nearer));
    if (walk_goes(game, lv, x, y, dir) === 0) return 0;
    x += DIR_DX[dir];
    y += DIR_DY[dir];
    if (note_range(cheb(cx, cy, x, y)) === goal) return steps;
  }
  return 0;
}

// What the view says of her now: her habit, the range and the tiles, what a note would give, the light left of the stay (-1 beyond 2
// tiles, hidden, or for a kind without a routine) and the beat she is on (below 0 while she still holds her tell). Returns the one
// record, valid until the next read.
export function watch_read(game, lv, i) {
  const place = game_here(game);
  const out = READING;
  out.hab = habit_row(place.cr_sp[i], place.cr_hab[i]);   // the habit's row: the view reads its pictures and words by it
  out.id = place.cr_id[i];
  out.tiles = cheb(place.cr_x[i], place.cr_y[i], game.x, game.y);
  out.range = note_range(out.tiles);
  out.gives = note_gives_now(game, lv, out.range, out.hab);
  out.noted = note_habit_made(game, i, out.range);
  // hidden, no stay runs; a kind that keeps no routine has no count to run (creatures.mjs), so no stay is said either
  const counts = (SP_FLAGS[place.cr_sp[i]] & SPF_ROUTINE) !== 0 && ease_hidden(game.x, game.y) !== 1;
  out.stay = counts ? ease_stay_left(game, i, game.x, game.y) : -1;
  out.beat = place.cr_hab_n[i] - place.cr_hab_tell[i];
  out.near = watch_leap(game, lv, i, true);   // the steps a press nearer / farther takes: 0 when it does nothing
  out.far = watch_leap(game, lv, i, false);
  return out;
}

// What the note's card says of the sample, from the note's own record: taken when the note left one (its item part), to come for when the
// habit gives one and the note was not from near, else nothing. A near note that left none (already kept, or no room) adds no line.
export function watch_sample(hab, range, parts) {
  if (((parts >> NOTE_B_ITEM) & 7) !== 0) return SAMPLE_TAKEN;
  return hab !== HAB_NONE && HAB_SAMPLE[hab] !== 0 && range !== RANGE_NEAR ? SAMPLE_COME : SAMPLE_NONE;
}
