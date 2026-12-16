// The Home room key and the rest (home.json events.rest): the pad is the face's, and the room is the Vivarium's.
import * as S from "../state.mjs";
import { openRest } from "./land-rest.mjs";

// The Home key (station step 4, Home as doors is gone): from anywhere it opens the room with the ring on one who lives in it. In the room
// it opens, with the Companion docked, its Probe bench, else the Station rests.
// A pod growing or ready never takes the key: a ready pod is hatched by the player's ✓ on its capsule in the Nursery, and nothing opens a pod early.
export function homeKey(h) {
  const ui = h.ui;
  if (!(ui.screen === "vivarium" && ui.viv.view === "room" && !ui.idle)) { h.goto("home"); return true; }
  if (S.docked(h.st)) { ui.bench.f = null; h.goto("bench"); return true; }
  rest(h); return true;
}
// The Home room key pressed at rest: the Station rests (events.rest: the ring is already gone, then the 180 ms dither to Idle, which holds 380); with reduced motion it is a cut and Idle shows on the frame of the key.
export function rest(h) {
  const ui = h.ui, ev = h.specs.home.events.rest, step = ev.steps[1];
  ui.landRest = openRest(h);   // the choice in Settings: the Station rests on your land or on a room
  h.pendingRoom = null;   // a room key kept during an earlier wake never fires at the end of this rest
  if (h.motion ? h.motion() : true) {
    ui.resting = true; h.play({ kind: "rest", target: ev.target, ms: ev.ms, hold: ev.hold });
    h.at(step.at, () => h.play({ kind: "dither", target: "stage", ms: step.ms, from: 0, to: 16 }));
    h.at(ev.hold, () => { ui.resting = false; ui.idle = true; h.pendingRoom = null; });   // Idle: where the first press only wakes; a room key pressed in the hold was dropped (events.rest.keys)
  } else ui.idle = true;
}
