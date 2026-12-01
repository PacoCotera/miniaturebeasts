// The one game record: where the explorer stands and faces, what he has seen of the place, what he carries, what each bush holds, and what the last press made (events and one message).
// Each field has one writer, named beside it; nothing outside this file assigns to the record. Rules ask through the queries and change it through the setters.
import { EVENT_MAX, DIR_DOWN, EV_NONE, PLACE_MAX_H, FEAT_MAX, MSG_NONE } from '../data/walk.mjs';
import { MAP_CELLS, PLACES_MAX, PHASE_START } from '../data/expedition.mjs';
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
    // ---- step 3: set out, the map, crossing into the next place. The fields above are the place the explorer is in; these say which place that is and keep the others'.
    phase: PHASE_START,           // writer: game_set_phase
    cell: -1,                     // writer: game_set_cell. The realm cell he is in (the reference's ex.pos).
    slot: -1,                     // writer: game_set_cell. The slot of that cell's place in the world record.
    start_cell: -1,               // writer: game_set_out. The cell he set out from (the reference's ex.start).
    cursor: -1,                   // writer: game_set_cursor. The start map's cursor.
    crossings: 0,                 // writer: game_count_crossing
    last_dir: -1,                 // writer: game_set_last_dir. The way he last stepped from cell to cell (the reference's ex.lastDir); -1 before any.
    rev: new Uint8Array(MAP_CELLS),    // writer: game_map_reveal. 1 where the map shows the cell (the reference's seen.rev).
    been: new Uint8Array(MAP_CELLS),   // writer: game_map_been. 1 where he has been (seen.been).
    entered: new Uint8Array(PLACES_MAX),   // writer: game_set_entered. 1 once he has been in the slot's place (the first time is named in the message box).
    cell_seen: new Uint32Array(MAP_CELLS * PLACE_MAX_H),   // writer: game_seen_lift, game_cell_lift. The veil rows of every cell of the realm; seen is the one of the place he is in.
    slot_walked: new Uint8Array(PLACES_MAX),
    slot_bare: new Uint8Array(PLACES_MAX * FEAT_MAX),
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

// ---- step 3: set out, the map, crossing into the next place ----
export function game_set_phase(g, phase) {
  g.phase = phase;
}

// The realm cell he is in and the slot of its place (-1 for a cell the game does not hold).
export function game_set_cell(g, cell, slot) {
  g.cell = cell;
  g.slot = slot;
}

export function game_set_out(g, cell) {
  g.start_cell = cell;
}

export function game_set_cursor(g, cell) {
  g.cursor = cell;
}

export function game_count_crossing(g) {
  g.crossings += 1;
}

export function game_set_last_dir(g, dir) {
  g.last_dir = dir;
}

// The map shows a cell: returns 1 when it was not shown yet.
export function game_map_reveal(g, cell) {
  if (g.rev[cell]) return 0;
  g.rev[cell] = 1;
  return 1;
}

export function game_map_been(g, cell) {
  g.been[cell] = 1;
}

export function game_set_entered(g, slot) {
  g.entered[slot] = 1;
}

// The explored flag and the bushes' state of the place he is in go under its slot, those of the slot he goes to come up, and `seen` becomes the veil rows of the realm cell that slot stands in (the rows
// of every cell are kept, so a Call can lift land next door). A slot never entered is a place with nothing lifted.
export function game_slot_swap(g, from, to, cell) {
  if (from >= 0) {
    g.slot_walked[from] = g.walked;
    g.slot_bare.set(g.bare, from * FEAT_MAX);
  }
  g.seen = g.cell_seen.subarray(cell * PLACE_MAX_H, (cell + 1) * PLACE_MAX_H);
  g.walked = g.slot_walked[to];
  g.bare.set(g.slot_bare.subarray(to * FEAT_MAX, (to + 1) * FEAT_MAX));
}

// A Call that reaches into the cell next door lifts the tile (x, y) of its place; returns 1 when the tile was still under the veil.
export function game_cell_lift(g, cell, x, y) {
  const at = cell * PLACE_MAX_H + y;
  const bit = 1 << x;
  if ((g.cell_seen[at] & bit) !== 0) return 0;
  g.cell_seen[at] = (g.cell_seen[at] | bit) >>> 0;
  return 1;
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
