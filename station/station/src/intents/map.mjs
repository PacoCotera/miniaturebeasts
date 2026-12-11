// The Map room's intents (map.json keys): the pad steps the cursor over the land (the face sends step:up | down | left | right on the
// pane), Call shows the whole land and back again, ← returns to the Probe bench where the door is. ✓ on the place under the cursor opens
// the row of what he can put there (the target, then the four shapes): ◀ ▶ pick, ✓ sets it, ← puts the row away. A set mark or target
// is written through the Station's two plan acts (platform/station-old-plan.mjs) into the shared file, kept when he leaves the room, for
// the Companion to take at lift. The picture follows the room's state and the plan (map-pane.mjs map_pane_now); nothing here draws.
import { cursor_step, window_follow, window_middle, row_items, row_shape, mark_in, in_window } from "../map-room.mjs";
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H } from "../../../../src/data/mapfile.mjs";
import { MAPPANE_COLS, MAPPANE_ROWS, MAPPANE_W } from "../../../../src/render/mappane.mjs";

const MAPPANE_CELL = MAPPANE_W / MAPPANE_COLS;   // a place on the pane, in px (48)
import { map_pane_marks } from "../map-pane.mjs";
import { target_place } from "../../../../src/state/map-target.mjs";
import { station_plan_mark, station_plan_target } from "../../../../src/platform/station-old-plan.mjs";

// The room opens from the bench's door while the Companion is docked: a fresh look at this dock's land, the cursor not yet shown.
export function open(host) {
  host.ui.map = { cursor: -1, whole: false, col: -1, row: -1, asked: "", pane: null, pick: null };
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
  if (room.col < 0 || room.whole || room.pick !== null) return;
  const [, gesture, dy, dx] = verb.split(':').map(Number);
  if (room.drag?.gesture !== gesture) room.drag = { gesture, col: room.col, row: room.row };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  room.col = clamp(room.drag.col - Math.round(dx / MAPPANE_CELL), 0, MAPFILE_CELLS_W - MAPPANE_COLS);
  room.row = clamp(room.drag.row - Math.round(dy / MAPPANE_CELL), 0, MAPFILE_CELLS_H - MAPPANE_ROWS);
  if (room.cursor >= 0 && !in_window(room, room.cursor)) room.cursor = -1;
}

// ✓ on the pane: the row opens on the place under the cursor, the target (or its clearing) first. Before the cursor is shown, or before
// the pane is drawn (the plan's marks are read from it), there is no place to set anything on.
function open_row(host) {
  const room = host.ui.map;
  if (room.cursor < 0 || room.pane === null) return;
  const target = target_place(room.pane.input.made.game);
  room.pick = { cell: room.cursor, item: row_items(room.cursor, target)[0] };
}

// A row item set on the place the row opened on, then the row is put away.
function set_item(host, pick) {
  const made = host.ui.map.pane.input.made;
  if (pick.item === "target" || pick.item === "clear") {
    station_plan_target(host.sv, pick.item === "clear" ? -1 : pick.cell);
  } else {
    const marks = map_pane_marks(made, host.sv);
    station_plan_mark(host.sv, marks, mark_in(marks, pick.cell, row_shape(pick.item)));
  }
  host.save();
  host.ui.map.pick = null;
}

// The ring moved to an item of the row (the face says its id): the room keeps it.
export function focus(host, target) {
  const pick = host.ui.map.pick;
  if (pick !== null && target !== "pane") pick.item = target;
}

// `target`: pane, or an item of the row while it is open (target | clear | mark.0 to mark.3).
export function intent(host, target, verb) {
  const room = host.ui.map;
  if (verb === "back") {
    if (room.pick !== null) room.pick = null;
    else { host.ui.bench.f = "door"; host.goto("bench"); }
    return;
  }
  if (verb === "confirm") { if (room.pick !== null) set_item(host, room.pick); else open_row(host); return; }
  if (verb?.startsWith("step:") && room.pick === null) step(room, verb.slice(5));
  else if (verb?.startsWith("scroll:")) drag_window(room, verb);
}
