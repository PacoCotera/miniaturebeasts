// room-hatch-line-1: ✓ on the empty room's one plate (the room's line speaks of the pod) opens the Nursery with the ring on the capsule the line speaks of,
// in each state the line can be in: a pod to grow (its shelf row), a pod growing, a pod ready to hatch, a young who waits.
import "./fixtures/rooms.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";
import { oneStation } from "./fixtures/one-pod.mjs";
import * as S from "../src/state.mjs";
import { goalWords } from "../src/views/goal-words.mjs";
import { G, UI, SPECS } from "../src/game.mjs";
import { createHost, onFaceMessage, goalNow } from "../src/host.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language"), sdir = path.resolve(here, "../../ui/specs/station");
setFrames(withSeals(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8")))));
const J = (f) => JSON.parse(readFileSync(path.join(sdir, f), "utf8")), frame = J("frame.json");
const sv = () => ({ v: 10, wid: "w1", turn: 0, carried: [], carryReqs: [] });

// a fresh game (no mibi: the room is empty) in the state the line speaks of; the second pod grows in capsule 1 when `second`
function game(state) {
  const st = oneStation("w1", 0, Date.now()); S.normalize(st);
  if (state !== "toGrow") assert.ok(S.growPod(st, st.tray[0], S.DEFAULT_SETTINGS, Date.now()).ok);
  if (state === "ready" || state === "young") S.skipBud(st, S.DEFAULT_SETTINGS);
  if (state === "young") assert.ok(S.openBud(st, { v: 10, carried: [], carryReqs: [] }, S.DEFAULT_SETTINGS, Date.now()).ok);
  return st;
}
function confirmOnRoom(st) {
  G.st = st; G.sv = { ...sv(), st };
  for (const f of readdirSync(sdir).filter((n) => n.endsWith(".json") && !n.endsWith(".props.json"))) SPECS[f.slice(0, -5)] = J(f);
  const h = createHost({ send: () => {}, nowMs: () => 0, light: () => "day", motion: () => false }); h.save = () => {};
  UI.screen = "vivarium"; UI.idle = false; UI.viv.view = "room"; UI.viv.f = "plate.nursery"; UI.pods.ring = undefined;
  onFaceMessage(h, { t: "intent", seq: 1, screen: "vivarium", target: "plate.nursery", verb: "confirm" });
}
const line = (st) => goalWords(S.goalKey(st, sv(), S.DEFAULT_SETTINGS), true, frame).text;

test("a pod to grow: the line says so and ✓ opens the Nursery on that pod's row", () => {
  const st = game("toGrow"); assert.match(line(st), /^Grow/); confirmOnRoom(st);
  assert.equal(UI.screen, "pods"); assert.deepEqual(UI.pods.ring, { z: "shelf", i: 0 });
});
test("a pod growing: ✓ opens the Nursery on its capsule", () => {
  const st = game("growing"); assert.match(line(st), /growing/); confirmOnRoom(st);
  assert.equal(UI.screen, "pods"); assert.deepEqual(UI.pods.ring, { z: "caps", i: S.capsuleBuds(st)[0] });
});
test("a pod ready to hatch: ✓ opens the Nursery on its capsule", () => {
  const st = game("ready"); assert.match(line(st), /ready to hatch/); confirmOnRoom(st);
  S.withCapsule(st, S.readyCapsule(st, S.DEFAULT_SETTINGS, Date.now()), () => { st.bud.kind = "cross"; st.bud.parents = [{ name: "Solovino" }, { name: "Hércules" }]; });
  assert.equal(goalNow().plain, "A mibi is ready to hatch", "a cross pod: the foot has the short line to fall back on, never a cut name");
  assert.equal(UI.screen, "pods"); assert.deepEqual(UI.pods.ring, { z: "caps", i: S.readyCapsule(st, S.DEFAULT_SETTINGS, Date.now()) });
});
test("a young who waits: ✓ opens the Nursery on her capsule", () => {
  const st = game("young"); assert.match(line(st), /waits$/); confirmOnRoom(st);
  assert.equal(UI.screen, "pods"); assert.deepEqual(UI.pods.ring, { z: "caps", i: S.waitingYoung(st).capsule });
});
