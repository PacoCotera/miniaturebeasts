// The message box's notes, as the reference's fxMsg and composeMsg keep them: a press makes notes (its own, the day's), the box shows the
// loudest one, and the others wait for the next press, and the one after, then are dropped. A note that says the same as the one shown is
// dropped. A sign (data/signs.mjs: the fruit's line, a warned strike, the shelter, the fog) is said once ever, stands alone, and gives way
// to a louder plain note without being spent; a sign that does not show is dropped and comes again at its own next trigger. Writes only
// through state/. press_action calls notes_begin before the rule and notes_end after it.
// THE ONE RULE of which line the box shows when two are raised in one press: the news he must not miss (data/news.mjs) stands over every
// other line, and stands to the end of the press that raised it, slices of a rest included; the other lines wait for the next press.
// Within the news, and among the others, the louder note first and on a tie the one made first.
import { MSG_NONE, MSG_BEAT_SAY, MSG_CASSETTE_LIES } from '../data/codes.mjs';
import { BEAT_SAY_PLANT_SHIFT } from '../data/beat.mjs';
import { NOTE_PRI_PLAIN, NOTE_PRI_DAY, NOTE_HOLD_PRESSES } from '../data/day.mjs';
import {
  game_notes_reset, game_note_add, game_held_set, game_held_clear, game_set_msg,
} from '../state/game.mjs';
import { once_has, once_spend } from '../state/once.mjs';
import { once_met } from '../data/once-met.mjs';
import { SIGNS, sign_row } from '../data/signs.mjs';
import { NEWS_LIFT, news_is } from '../data/news.mjs';
import { first_walk } from './first-walk.mjs';

// What waited comes back first, a press older. (The held list is cleared only when a press acts: a check on nothing leaves it.)
export function notes_begin(game) {
  game_notes_reset(game);
  for (let i = 0; i < game.held_n; i++) {
    const age = game.held_age[i] + 1;
    if (age <= NOTE_HOLD_PRESSES) game_note_add(game, {
      kind: game.held_kind[i], first: game.held_a[i], second: game.held_b[i], pri: game.held_pri[i], age,
    });
  }
}

// Cassette `k` has come to lie: a note at the day's priority, made after the act's own, so it follows the act's line on the next step.
export function note_cassette_lies(game, k) {
  game_note_add(game, { kind: MSG_CASSETTE_LIES, first: k, second: 0, pri: NOTE_PRI_DAY, age: 0 });
}

// A note's priority in a comparison with another raised in this press (`lift` 1): the news is above every other line, whatever priority the
// other was made at or raised to (the one rule). Against a line that waited from an earlier press, or among those that waited, it is the
// priority alone, as a waiting line has always been.
function up(kind, pri, lift) {
  return pri + lift * news_is(kind) * NEWS_LIFT;
}

function note_louder(game, i, than) {
  const lift = game.note_age[i] === 0 && game.note_age[than] === 0 ? 1 : 0;
  return up(game.note_kind[i], game.note_pri[i], lift) > up(game.note_kind[than], game.note_pri[than], lift);
}

// Is note `i` louder than the sign (raised in this press).
function note_louder_sign(game, i, sign) {
  const lift = game.note_age[i] === 0 ? 1 : 0;
  return up(game.note_kind[i], game.note_pri[i], lift) > up(sign.kind, sign.pri, lift);
}

// The plain notes in the order of the loudest first, ties kept in the order they were made (the held ones first); signs are not among them.
// Returns how many.
function notes_order(game, order) {
  let count = 0;
  for (let i = 0; i < game.note_n; i++) {
    if (sign_row(game.note_kind[i]) >= 0) continue;
    let j = count - 1;
    while (j >= 0 && note_louder(game, i, order[j])) { order[j + 1] = order[j]; j -= 1; }
    order[j + 1] = i;
    count += 1;
  }
  return count;
}

// The priority of the loudest plain note the press made (0 when it made none): the box shows that one. Read after notes_end,
// while the notes of the press are still in the list.
export function notes_loudest(game) {
  let loudest = 0;
  for (let i = 0; i < game.note_n; i++) {
    if (sign_row(game.note_kind[i]) < 0 && game.note_pri[i] > loudest) loudest = game.note_pri[i];
  }
  return loudest;
}

function notes_same(game, i, kind, first, second) {
  return game.note_kind[i] === kind && game.note_a[i] === first && game.note_b[i] === second;
}

const order = new Uint8Array(16);

// Keeps note `note` waiting for the next press.
function note_hold(game, note) {
  game_held_set(game, {
    kind: game.note_kind[note], first: game.note_a[note], second: game.note_b[note], pri: game.note_pri[note], age: game.note_age[note],
  });
}

// The row of the sign that can show now: a sign among the notes (or the press's own line, the fruit's) not spent, and not on the first walk
// unless it is one that shows there. The highest priority, the earlier row on a tie (the reference's SIGN_RANK). -1 when none. A news sign
// (the lightning warning) already standing in the box from an earlier step of this press is still the one to show: a slice of the rest is
// that press going on, and its spent flag is no reason to let a quieter line take the box.
function sign_pick(game, own_kind) {
  let best = -1;
  const walking = first_walk(game) === 1;
  for (let row = 0; row < SIGNS.length; row++) {
    const sign = SIGNS[row];
    if (sign_made(game, sign.kind, own_kind) === 0) continue;
    if (sign_spent(game, sign) === 1 && !(own_kind === sign.kind && news_is(sign.kind) === 1)) continue;
    if (walking && sign.walk === 0) continue;
    if (best < 0 || sign.pri > SIGNS[best].pri) best = row;
  }
  return best;
}

// Did this press make the sign: it is the press's own line, or one of the notes.
function sign_made(game, kind, own_kind) {
  if (own_kind === kind) return 1;
  for (let i = 0; i < game.note_n; i++) if (game.note_kind[i] === kind) return 1;
  return 0;
}

// Is the sign spent, by its own flag or by the one that also counts it as seen.
function sign_spent(game, sign) {
  return once_has(game.once, sign.once) === 1 || (sign.also !== 0 && once_has(game.once, sign.also) === 1) ? 1 : 0;
}

// How many of the press's notes are louder than a plain line: a note above NOTE_PRI_PLAIN, and a sign not yet spent (a spent sign shows
// nothing). Weather lines, a wild one's line and the press's own plain line are not louder.
export function notes_louder_waiting(game) {
  const walking = first_walk(game) === 1;
  let count = 0;
  for (let i = 0; i < game.note_n; i++) {
    const row = sign_row(game.note_kind[i]);
    if (row < 0) {
      if (game.note_pri[i] > NOTE_PRI_PLAIN) count += 1;
    } else if (sign_spent(game, SIGNS[row]) === 0 && !(walking && SIGNS[row].walk === 0)) count += 1;
  }
  return count;
}

// A sign shows alone: its flag is spent as settleOnce does (:841-842), then the Probe tile it opens, and every plain note waits.
function notes_show_sign(game, row, plain_n, own_a, own_b) {
  const sign = SIGNS[row];
  game_set_msg(game, sign.kind, sign.kind === game.msg_kind ? own_a : 0, sign.kind === game.msg_kind ? own_b : 0);
  once_spend(game.once, sign.once);
  if (sign.tile >= 0) once_spend(game.once, once_met(sign.tile));   // a sign with no Probe tile spends only its own flag
  for (let k = 0; k < plain_n; k++) note_hold(game, order[k]);
}

// The loudest plain note shows; the others wait, except any that says what the shown one does.
function notes_show_first(game, plain_n) {
  game_set_msg(game, MSG_NONE, 0, 0);
  if (plain_n === 0) return;
  const shown = order[0];
  game_set_msg(game, game.note_kind[shown], game.note_a[shown], game.note_b[shown]);
  for (let k = 1; k < plain_n; k++) {
    const i = order[k];
    if (!notes_same(game, shown, game.note_kind[i], game.note_a[i], game.note_b[i])) note_hold(game, i);
  }
}

// The press made its own note (the rule left it in the message fields) and the day its notes: choose the one the
// box shows and keep what waits.
export function notes_end(game) {
  const own_kind = game.msg_kind;
  const own_a = game.msg_a;
  const own_b = game.msg_b;
  game_held_clear(game);   // what waited is in the list now; what still waits after this press is set again below
  if (own_kind !== MSG_NONE && sign_row(own_kind) < 0) game_note_add(game, {
    kind: own_kind, first: own_a, second: own_b, pri: NOTE_PRI_PLAIN, age: 0,
  });
  const plain_n = notes_order(game, order);
  const row = sign_pick(game, own_kind);
  if (row >= 0 && (plain_n === 0 || !note_louder_sign(game, order[0], SIGNS[row]))) notes_show_sign(game, row, plain_n, own_a, own_b);
  else notes_show_first(game, plain_n);
  beat_say(game, own_kind, plain_n, row);
}

// The line of a beat his action started (the reference's settleOnce :836): said only when the box is free at the end of the action, and
// lost when it is not (a line left waiting would show in the next action's place). The clock's beats leave none. The box is free when
// the action made no message of its own (own_kind), no note waits (plain_n) and no sign shows (row).
function beat_say(game, own_kind, plain_n, row) {
  const beat = game.beat;
  const how = beat.say_kind | (beat.say_plant << BEAT_SAY_PLANT_SHIFT);
  const free = own_kind === MSG_NONE && plain_n === 0 && row < 0;
  if (free && beat.say_id >= 0) game_set_msg(game, MSG_BEAT_SAY, beat.say_id, how);
  beat.say_id = -1;
}
