// What the check button is about a creature, decided here and nowhere else (the reference decides it in four places: hers :2865, the one in
// front :2881-2893, the idle hold :2936 and fruit in the hand :3135-3141).
// One answer, one CHECK_ code: `finds_action` returns it, the status
// record carries it to the words, and `finds_confirm` acts on the same code. The creature it is about is check_label_slot(): the amber
// corners stand on her tile, not always the one in front. The order is the reference's: the one in front (but the Loika he follows, her
// habit playing in view, or one whose tell shows and whose note is still to make, takes it from another in front); else one playing a
// habit or asleep on the screen when the front is ground; else one near when a print read already or a tuft is the button's other answer;
// else the nearest known one within ten when the button would only wait.
// Reads the game; writes nothing. Not here: the rows of a creature that keeps no routine and whose kind is known ("Watch, or Call",
// "Doesn't eat fruit", "Offer fruit · <kind>": the next species jobs), the idle word's "a creature near has noticed him" (it reads her
// alert state) and the storm line of the shake habit (the rewrite does not play it). At camp by day a Keep still reads "until <part>"
// (CHECK_KEEP_TO), with a creature or with nobody (slot -1); not while her habit plays (one beat then).
// Fruit in hand facing one who is not at ease is CHECK_OFFER_HOLD.
import {
  CHECK_NONE, CHECK_STILL, CHECK_READ_PRINTS, CHECK_KEEP, CHECK_KEEP_TO, CHECK_OFFER, CHECK_OFFER_HOLD, CHECK_HER_NAME, CHECK_UNKNOWN,
  CHECK_BRING_FRUIT, CHECK_FACE_POD,
} from '../data/codes.mjs';
import { SP_FLAGS, SPF_ROUTINE, SPF_EATS } from '../data/species.mjs';
import { EASE_GONE } from '../data/ease.mjs';
import { HAB_NONE, habit_kind } from '../data/habit.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { game_here } from '../state/game.mjs';
import { dock_known_has } from '../state/dock.mjs';
import { night_is_routine, night_fed_of } from '../state/night.mjs';
import { cheb } from './cheb.mjs';
import { keep_runs_to_part, night_or_dawn } from './keep.mjs';
import { idle_pod_hers } from './idle.mjs';
import { follow_bed_here } from './follow.mjs';
import { feed_takes } from './feed.mjs';
import { habit_asleep } from './habit.mjs';
import { note_range, note_habit_made } from './note.mjs';
import { creatures_rt_part } from './night.mjs';
import { seen_is_seen } from './seen.mjs';
import { sight_reaches, sight_on_screen } from './sight.mjs';
import { prints_loika_near, prints_read_beside } from './prints.mjs';
import { FRONT_NONE, FRONT_LOIKA, FRONT_TUFT } from './front.mjs';

// The nearest known one is looked for within this many tiles (the reference's indInSight).
const IDLE_RANGE = 10;

// The creature the last answer is about, as her place in the list, or -1.
let slot = -1;

export function check_label_slot() {
  return slot;
}

// Keep still on creature `i`: at camp the hold runs to the next part of day, and the label says so.
function keep(game, i) {
  slot = i;
  return keep_runs_to_part(game, i) === 1 ? CHECK_KEEP_TO : CHECK_KEEP;
}

function routine(place, i) {
  return (SP_FLAGS[place.cr_sp[i]] & SPF_ROUTINE) !== 0;
}

// A creature he keeps still on while she plays a habit: one that keeps a routine, or a kind with a habit of its own.
function habit_of_kind(place, i) {
  return routine(place, i) || habit_kind(place.cr_sp[i]) === 1 ? 1 : 0;
}

// She is in view and not hiding.
function visible(game, place, i) {
  return place.cr_hide[i] === 0 && sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 1;
}

// She is in view, not hiding and not bolted: one the check button can keep still with.
function at_ease_in_sight(game, place, i) {
  return visible(game, place, i) && place.cr_ease[i] < EASE_GONE;
}

function eats(place, i) {
  return (SP_FLAGS[place.cr_sp[i]] & SPF_EATS) !== 0;
}

// Is she playing a habit or curled asleep at her bed.
function playing_or_asleep(game, place, i) {
  return place.cr_hab[i] !== HAB_NONE || habit_asleep(game, i, creatures_rt_part(game.spent, 1), 0) === 1;
}

// How early creature `i` comes among those in view who play or sleep: one who plays a habit before any who sleeps; among those who play,
// one whose note at his range is still to make, then one whose tell was shown (game.told), then the one he follows.
function playing_rank(game, place, i) {
  const plays = place.cr_hab[i] !== HAB_NONE;
  const told = plays && game.told.has(place.cr_id[i]);
  const to_note = plays && note_habit_made(game, i, note_range(cheb(place.cr_x[i], place.cr_y[i], game.x, game.y))) === 0;
  return (plays ? 8 : 0) + (to_note ? 4 : 0) + (told ? 2 : 0) + (place.cr_id[i] === game.her.follow ? 1 : 0);
}

// A creature that keeps a routine, in view and at ease, playing a habit or asleep, on a tile he sees and on the screen, or -1: the first
// by playing_rank, the nearest of equal ones. Whatever he holds, no cave.
export function her_playing(game, lv) {
  const place = game_here(game);
  if (lv.ground === GROUND_CAVE) return -1;
  let best = -1;
  let best_rank = -1;
  let best_distance = 0;
  for (let i = 0; i < place.cr_n; i++) {
    if (playing_in_view(game, lv, place, i) === 0) continue;
    const rank = playing_rank(game, place, i);
    const distance = cheb(place.cr_x[i], place.cr_y[i], game.x, game.y);
    if (rank > best_rank || (rank === best_rank && distance < best_distance)) { best = i; best_rank = rank; best_distance = distance; }
  }
  return best;
}

// Creature `i` keeps a routine, is in view and at ease, plays a habit or sleeps, on a tile he sees and on the screen.
function playing_in_view(game, lv, place, i) {
  if (habit_of_kind(place, i) === 0 || !at_ease_in_sight(game, place, i) || !playing_or_asleep(game, place, i)) return 0;
  return seen_is_seen(game, lv, place.cr_x[i], place.cr_y[i]) === 1 && sight_on_screen(game, place.cr_x[i], place.cr_y[i]) === 1 ? 1 : 0;
}

// The one who takes the check button from another in front of him, her place in the list, else -1: the best of those playing or asleep
// in view (her_playing), when her habit plays and she is the Loika he follows (her press makes her note), or her tell was shown and her
// note at his range is still to make (the band on screen names her: the press is about her).
function her_takes_front(game, lv) {
  const place = game_here(game);
  const i = her_playing(game, lv);
  if (i < 0 || place.cr_hab[i] === HAB_NONE) return -1;
  const to_note = note_habit_made(game, i, note_range(cheb(place.cr_x[i], place.cr_y[i], game.x, game.y))) === 0;
  return place.cr_id[i] === game.her.follow || (game.told.has(place.cr_id[i]) && to_note) ? i : -1;
}

// The nearest creature of a known kind that keeps a routine, in view and at ease, within IDLE_RANGE tiles (the first of equal ones), or -1.
function her_nearest(game, lv) {
  const place = game_here(game);
  let best = -1;
  let best_distance = IDLE_RANGE + 1;
  for (let i = 0; i < place.cr_n; i++) {
    if (!routine(place, i) || !at_ease_in_sight(game, place, i) || dock_known_has(game.dock, place.cr_sp[i]) === 0) continue;
    if (seen_is_seen(game, lv, place.cr_x[i], place.cr_y[i]) === 0) continue;
    const distance = cheb(place.cr_x[i], place.cr_y[i], game.x, game.y);
    if (distance < best_distance) { best = i; best_distance = distance; }
  }
  return best;
}

// Fruit in the hand, facing one who keeps a routine and eats, in view: Keep still when she plays a habit, is asleep or was fed today (there
// is nothing to offer); Offer fruit when she takes it now; else Offer fruit as the offer's hold, which keeps still until she is at ease,
// for any unfed one in front (the press makes her the line's: rules/follow.mjs follow_take).
function her_fruit(game, place, i) {
  if (playing_or_asleep(game, place, i) || night_fed_of(game.night, place.cr_id[i]) !== 0) return keep(game, i);
  if (feed_takes(game, i) === 1) { slot = i; return CHECK_OFFER; }
  slot = i;
  return CHECK_OFFER_HOLD;
}

// The rows after the holds: a named one of a kind not known says her name, else the creature is unknown; one of a known kind with nothing
// in the hand says to bring fruit.
function her_rest(game, place, i, known) {
  slot = i;
  if (!known) return night_is_routine(game.night, place.cr_id[i]) === 1 ? CHECK_HER_NAME : CHECK_UNKNOWN;
  return game.carry === 0 && eats(place, i) ? CHECK_BRING_FRUIT : CHECK_NONE;
}

// The creature in front, at place `i` of the list: Keep still with hands free when she is in view and at ease (of a kind that is not known
// too, but one that keeps no routine and is not known only has that or "Unknown creature");
// fruit in the hand for one who eats; else her rest.
function her_front(game, place, i) {
  const routined = routine(place, i);
  const known = dock_known_has(game.dock, place.cr_sp[i]) === 1;
  if ((routined || !known) && game.carry === 0 && at_ease_in_sight(game, place, i)) return keep(game, i);
  if (!routined && !known) return CHECK_UNKNOWN;
  return her_fed(game, place, i, known);
}

// With fruit in the hand, a routine kind in view that eats is offered it; else her rest.
function her_fed(game, place, i, known) {
  const offered = game.carry !== 0 && routine(place, i) && visible(game, place, i) && eats(place, i);
  return offered ? her_fruit(game, place, i) : her_rest(game, place, i, known);
}

// The Loika in front, at place `i` of the list: the one he follows, or one whose tell shows with her note still to make (only when the one
// in front would keep still), takes
// the button from her when her habit plays in view.
function her_in_front(game, lv, i) {
  const place = game_here(game);
  const mine = her_takes_front(game, lv);
  if (mine < 0 || mine === i) return her_front(game, place, i);
  if (place.cr_id[mine] === game.her.follow) return keep(game, mine);
  // a told one takes only a press the one in front would keep still for: fruit, her name and prints stay with the one in front
  const front = her_front(game, place, i);
  return front === CHECK_KEEP || front === CHECK_KEEP_TO ? keep(game, mine) : front;
}

// With a new print to read: while her bed line shows and she is in view and at ease, her place in the list: Keep still comes before the
// print, which is read once she is out of view or her line is gone. Else -1.
function her_at_bed(game, lv, other) {
  const place = game_here(game);
  const her = other === CHECK_READ_PRINTS ? follow_bed_here(game, lv) : -1;
  for (let i = 0; her >= 0 && i < place.cr_n; i++) if (place.cr_id[i] === her && at_ease_in_sight(game, place, i)) return i;
  return -1;
}

// What the button is about a creature. front: what front_find found; other: what the button would be without her (prints read beside him,
// a tuft, the idle words, a piece's word, ...), which stays unless a creature takes the button.
export function check_label(game, lv, front, other) {
  slot = -1;
  if (front.kind === FRONT_LOIKA) return her_in_front(game, lv, front.slot);
  // at night or dawn her pod to face comes before any creature in view that plays a habit or sleeps
  if (other === CHECK_FACE_POD && night_or_dawn(game) && idle_pod_hers() === 1) return other;
  return label_beside(game, lv, front, other);
}

// No creature in front: a print read at her bed, one playing or asleep in view, one near, else the button's other answer.
function label_beside(game, lv, front, other) {
  const bed = her_at_bed(game, lv, other);
  if (bed >= 0) return keep(game, bed);
  const playing = front.kind === FRONT_NONE ? her_playing(game, lv) : -1;
  if (playing >= 0) return keep(game, playing);
  if (game.carry === 0) {
    const near = her_near(game, lv, front, other);
    if (near >= 0) return keep(game, near);
  }
  // nobody to hold on: the plain Keep still is a rest to the next part too where a hold at camp would be (the menu's Wait row)
  return other === CHECK_STILL && game.rest.idle === 1 && keep_runs_to_part(game, -1) === 1 ? CHECK_KEEP_TO : other;
}

// With hands free and no creature in front: the one whose prints are read beside him or by a tuft in front, else, when the button would
// only wait, the nearest known one. Her place in the list, or -1.
function her_near(game, lv, front, other) {
  if (front.kind === FRONT_TUFT || (front.kind === FRONT_NONE && prints_read_beside(game, lv) === 1)) {
    const near = prints_loika_near(game);
    if (near >= 0) return near;
  }
  return other === CHECK_STILL ? her_nearest(game, lv) : -1;
}
