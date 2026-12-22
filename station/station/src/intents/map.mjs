// The Map room's intents (map.json keys): the pad steps the cursor over the land (the face sends step:up | down | left | right on the
// pane), Call shows the whole land and back again, ← returns to the Probe bench where the door is. The room only looks: it sets no mark and
// no target (those are the walk's, on the Companion). The picture follows the room's state (map-pane.mjs map_pane_now); nothing here draws.
import { cursor_step, window_follow, window_middle, in_window } from "../map-room.mjs";
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H } from "../../../../src/data/mapfile.mjs";
import { MAPPANE_COLS, MAPPANE_ROWS, MAPPANE_W } from "../../../../src/render/mappane.mjs";

const MAPPANE_CELL = MAPPANE_W / MAPPANE_COLS;   // a place on the pane, in px (48)

// The room opens from the bench's door while the Companion is docked: a fresh look at this dock's land, the cursor not yet shown.
export function open(host) {
  host.ui.map = { cursor: -1, whole: false, col: -1, row: -1, asked: "", pane: null };
  host.goto("map");
}

// Call (frame.mjs call is what catches it): the whole land, and again the pane; the cursor stays on its place.
export function call(host) {
  host.ui.map.whole = !host.ui.map.whole;
  return true;
}

// The pad's step: the first press shows the cursor in the middle of the window, the next ones move it. A press before the pane has its
// window (the first picture is still on its way) does nothing.
function step(room, way) {
  if (room.col < 0) return;
  room.cursor = room.cursor < 0 ? window_middle(room) : cursor_step(room.cursor, way);
  const window = window_follow(room, room.cursor);
  room.col = window.col;
  room.row = window.row;
}

// A finger dragging on the pane (`scroll:<gesture>:<dy>:<dx>`, px down and right from where it began): the land follows the finger,
// whole places (a place is 48 px on the pane). The cursor stays on its place; if the window leaves it behind, the cursor is put
// away until the pad is pressed again.
function drag_window(room, verb) {
  if (room.col < 0 || room.whole) return;
  const [, gesture, dy, dx] = verb.split(':').map(Number);
  if (room.drag?.gesture !== gesture) room.drag = { gesture, col: room.col, row: room.row };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  room.col = clamp(room.drag.col - Math.round(dx / MAPPANE_CELL), 0, MAPFILE_CELLS_W - MAPPANE_COLS);
  room.row = clamp(room.drag.row - Math.round(dy / MAPPANE_CELL), 0, MAPFILE_CELLS_H - MAPPANE_ROWS);
  if (room.cursor >= 0 && !in_window(room, room.cursor)) room.cursor = -1;
}

// `target`: pane (the one target).
export function intent(host, target, verb) {
  const room = host.ui.map;
  if (verb === "back") {
    host.ui.bench.f = "door";
    host.goto("bench");
    return;
  }
  if (verb?.startsWith("step:")) step(room, verb.slice(5));
  else if (verb?.startsWith("scroll:")) drag_window(room, verb);
}
