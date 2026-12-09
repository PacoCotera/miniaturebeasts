// The Map room's intents (map.json keys): the pad steps the cursor over the land (the face sends step:up | down | left | right on the
// pane),
// Call shows the whole land and back again, ← returns to the Probe bench where the door is. ✓ does nothing yet: marks and the target
// come with
// the next job. The picture follows the room's state (map-pane.mjs map_pane_now); nothing here draws.
import { cursor_step, window_follow, window_middle } from "../map-room.mjs";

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
// window
// (the first picture is still on its way) does nothing.
function step(room, way) {
  if (room.col < 0) return;
  room.cursor = room.cursor < 0 ? window_middle(room) : cursor_step(room.cursor, way);
  const window = window_follow(room, room.cursor);
  room.col = window.col;
  room.row = window.row;
}

// `target`: pane.
export function intent(host, target, verb) {
  if (verb === "back") { host.ui.bench.f = "door"; host.goto("bench"); return; }
  if (verb?.startsWith("step:")) step(host.ui.map, verb.slice(5));
}
