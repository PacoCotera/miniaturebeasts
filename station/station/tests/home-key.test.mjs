// The Home key pressed in the room (intents/home.mjs homeKey): a docked Companion opens its bench, whatever the pods do; else the Station
// rests. A growing or ready pod never takes the key.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../src/state.mjs";
import { homeKey, doNeed } from "../src/intents/home.mjs";

// A host stand-in: the room is on screen, `st` carries what the case sets.
function room({ docked = false, bud = null, crates = 0 } = {}) {
  const st = S.freshSt("w1", 1, 1000); S.normalize(st);
  st.dock = { docked }; st.bud = bud; st.bayHeld = Array.from({ length: crates }, (_, i) => ({ id: "c" + i }));
  const h = { st, sv: { v: 8, bay: [], carried: [], carryReqs: [] }, settings: S.DEFAULT_SETTINGS, ui: { screen: "vivarium", viv: { view: "room" }, idle: false, bench: {}, cargo: {} }, went: [], rested: 0 };
  h.goto = (screen) => { h.went.push(screen); h.ui.screen = screen; };
  h.now = () => 5000; h.motion = () => false; h.specs = { home: { events: { rest: { steps: [{}, {}] } } } };
  return h;
}
const growing = () => ({ species: "S01", start: Date.now(), minutes: 20, early: false });
const ready = () => ({ species: "S01", start: 0, minutes: 20, early: true });

test("docked: the bench opens whatever the pod does (none, growing, ready)", () => {
  for (const bud of [null, growing(), ready()]) {
    const h = room({ docked: true, bud }); assert.equal(homeKey(h), true); assert.deepEqual(h.went, ["bench"], JSON.stringify(bud));
  }
});
test("not docked: a growing or ready pod does not open the old Incubator; the Station rests", () => {
  for (const bud of [null, growing(), ready()]) {
    const h = room({ docked: false, bud }); homeKey(h); assert.deepEqual(h.went, [], "no screen opens"); assert.equal(h.ui.idle, true, "the Station rests");
  }
});
test("crates in the bay never take the key (the dock opens them as the arrival): the bench opens", () => {
  const h = room({ docked: true, crates: 1 }); homeKey(h); assert.deepEqual(h.went, ["bench"]);
});
test("away from the room: the room opens", () => {
  const h = room(); h.ui.screen = "pods"; homeKey(h); assert.deepEqual(h.went, ["home"]);
});
test("the room's ✓ on a ready pod opens the Nursery with the ring on its capsule, never the Incubator", () => {
  const h = room(); h.ui.pods = {}; const bud = ready(); h.st.bud = bud; h.st.caps.fill(null); h.st.caps[1] = bud;
  doNeed(h, { key: "budReady", act: "incubator" });
  assert.deepEqual(h.went, ["pods"]); assert.equal(h.ui.pods.ring.z, "caps"); assert.equal(h.ui.pods.ring.i, 1); assert.equal(h.ui.pods.view, "nursery");
});
