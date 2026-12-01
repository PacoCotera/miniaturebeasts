// The one game record: where the explorer stands and faces, what he has seen of the place, what he carries, what each bush holds, and what the last press made (events and one message).
// Each field has one writer, named beside it; nothing outside this file assigns to the record. Rules ask through the queries and change it through the setters.
import { EVENT_MAX, DIR_DOWN, EV_NONE, PLACE_MAX_H, FEAT_MAX, MSG_NONE } from '../data/walk.mjs';
import { NOTE_MAX } from '../data/day.mjs';

export function game_new() {
  return {
    x: 0,                         // writer: game_set_pos, game_step_to
    y: 0,                         // writer: game_set_pos, game_step_to
    facing: DIR_DOWN,             // writer: game_set_facing
    presses: 0,                   // writer: game_count_press
    moves: 0,                     // writer: game_step_to
    last_why: 0,                  // writer: game_set_why
    seen: new Uint32Array(PLACE_MAX_H),   // writer: game_seen_lift. One bit a tile, row y bit x: lifted by a walk or a Call. A tile with no bit is under the veil.
    walked: 0,                    // writer: game_set_walked. 1 once most of the place's walkable ground is seen ("explored").
    carry: 0,                     // writer: game_set_carry. 1 while a fruit is in the hand.
    bare: new Uint8Array(FEAT_MAX),   // writer: game_set_bare. 1 where the bush of that place in the list has no fruit left.
    calls: 0,                     // writer: game_count_call
    msg_kind: MSG_NONE,           // writer: game_set_msg, game_msg_clear. What the message box says; the words are data/words.mjs's.
    msg_a: 0,
    msg_b: 0,
    ev_kind: new Uint8Array(EVENT_MAX),   // writer: game_emit, game_events_clear
    ev_a: new Int16Array(EVENT_MAX),
    ev_b: new Int16Array(EVENT_MAX),
    ev_count: 0,
    // ---- step 2: the day ----
    spent: 0,                     // writer: game_light_spend, game_day_turn. The light spent since dawn, 0 to 599.
    days: 0,                      // writer: game_day_turn. The nights that have passed.
    // The message box takes one note a press, the loudest; the others wait for the next press (two presses at most). note_*: the notes of this press (those that waited, then the day's); held_*: the ones that wait.
    note_kind: new Uint8Array(NOTE_MAX),    // writer: game_note_add, game_notes_reset
    note_a: new Int16Array(NOTE_MAX),
    note_b: new Int16Array(NOTE_MAX),
    note_pri: new Uint8Array(NOTE_MAX),
    note_age: new Uint8Array(NOTE_MAX),
    note_n: 0,
    held_kind: new Uint8Array(NOTE_MAX),    // writer: game_held_set, game_held_clear
    held_a: new Int16Array(NOTE_MAX),
    held_b: new Int16Array(NOTE_MAX),
    held_pri: new Uint8Array(NOTE_MAX),
    held_age: new Uint8Array(NOTE_MAX),
    held_n: 0,
    told_fruit: 0,                // writer: game_set_told_fruit. 1 once the first pick has said "+1 fruit": the line is said once.
  };
}

export function game_set_pos(g, x, y) {
  g.x = x;
  g.y = y;
}

export function game_step_to(g, x, y) {
  g.x = x;
  g.y = y;
  g.moves += 1;
}

export function game_set_facing(g, dir) {
  g.facing = dir;
}

export function game_set_why(g, why) {
  g.last_why = why;
}

export function game_count_press(g) {
  g.presses += 1;
}

export function game_count_call(g) {
  g.calls += 1;
}

// Lifts the veil on one tile; returns 1 when the tile was still under it.
export function game_seen_lift(g, x, y) {
  const bit = 1 << x;
  if ((g.seen[y] & bit) !== 0) return 0;
  g.seen[y] = (g.seen[y] | bit) >>> 0;
  return 1;
}

export function game_set_walked(g, walked) {
  g.walked = walked;
}

export function game_set_carry(g, carry) {
  g.carry = carry;
}

export function game_set_bare(g, slot, bare) {
  g.bare[slot] = bare;
}

export function game_set_msg(g, kind, a, b) {
  g.msg_kind = kind;
  g.msg_a = a;
  g.msg_b = b;
}

export function game_msg_clear(g) {
  game_set_msg(g, MSG_NONE, 0, 0);
}

export function game_events_clear(g) {
  g.ev_count = 0;
  g.ev_kind.fill(EV_NONE);
}

// A full queue drops the new event: one press makes at most four.
export function game_emit(g, kind, a, b) {
  if (g.ev_count >= EVENT_MAX) return;
  g.ev_kind[g.ev_count] = kind;
  g.ev_a[g.ev_count] = a;
  g.ev_b[g.ev_count] = b;
  g.ev_count += 1;
}

// ---- step 2: the day ----
export function game_light_spend(g, n) {
  g.spent += n;
}

// The night passes: a new day starts at dawn, with the light back at none spent.
export function game_day_turn(g) {
  g.spent = 0;
  g.days += 1;
}

// A note joins this press's notes (a full list drops the new one: a press makes a handful at most).
export function game_note_add(g, kind, a, b, pri, age) {
  if (g.note_n >= NOTE_MAX) return;
  g.note_kind[g.note_n] = kind;
  g.note_a[g.note_n] = a;
  g.note_b[g.note_n] = b;
  g.note_pri[g.note_n] = pri;
  g.note_age[g.note_n] = age;
  g.note_n += 1;
}

export function game_notes_reset(g) {
  g.note_n = 0;
}

// A note waits for the next press.
export function game_held_set(g, kind, a, b, pri, age) {
  if (g.held_n >= NOTE_MAX) return;
  g.held_kind[g.held_n] = kind;
  g.held_a[g.held_n] = a;
  g.held_b[g.held_n] = b;
  g.held_pri[g.held_n] = pri;
  g.held_age[g.held_n] = age;
  g.held_n += 1;
}

export function game_held_clear(g) {
  g.held_n = 0;
}

export function game_set_told_fruit(g, told) {
  g.told_fruit = told;
}

// Queries: read-only.
export function game_seen_at(g, x, y) {
  return (g.seen[y] >>> x) & 1;
}
