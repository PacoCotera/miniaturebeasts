// The one game record of step 1b: where the pawn stands and faces, and the events the last press made.
// Each field has one writer, named beside it; nothing outside this file assigns to the record. Rules ask through the queries and change it through the setters.
import { EVENT_MAX, DIR_DOWN, EV_NONE } from '../data/walk.mjs';

export function game_new() {
  return {
    x: 0,                         // writer: game_set_pos
    y: 0,                         // writer: game_set_pos
    facing: DIR_DOWN,             // writer: game_set_facing
    presses: 0,                   // writer: game_count_press
    moves: 0,                     // writer: game_set_pos
    last_why: 0,                  // writer: game_set_why
    ev_kind: new Uint8Array(EVENT_MAX),   // writer: game_emit, game_events_clear
    ev_a: new Int16Array(EVENT_MAX),
    ev_b: new Int16Array(EVENT_MAX),
    ev_count: 0,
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

export function game_events_clear(g) {
  g.ev_count = 0;
  g.ev_kind.fill(EV_NONE);
}

// A full queue drops the new event: one press makes at most two.
export function game_emit(g, kind, a, b) {
  if (g.ev_count >= EVENT_MAX) return;
  g.ev_kind[g.ev_count] = kind;
  g.ev_a[g.ev_count] = a;
  g.ev_b[g.ev_count] = b;
  g.ev_count += 1;
}
