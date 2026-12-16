// The Station's Call key (the controls scheme): things answer. A view state only: it never changes the screen, never spends, never writes the save; ← while answering only puts the answer away; ✓ or a colour key puts it away and
// then acts once; it fades 8 s after the last press and with any screen change; on Idle it only wakes. The tags the frame carries are the keys' carries (carryPlan) or their rooms' names, in the order the keys stand.
//   node --test prototypes/station/tests/call.test.mjs
import { test } from "node:test";
import "./fixtures/rooms.mjs";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf, podGenome } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import { knownPod } from "./fixtures/known-pod.mjs";
import { createFocus } from "../../ui/focus.mjs";
import { dispatch } from "../src/intents/index.mjs";
import { call, idleTick, ANSWER_MS } from "../src/intents/frame.mjs";
import { openNursery } from "../src/intents/nursery.mjs";
import { answerOf, carryPlan } from "../src/carry.mjs";
import { UI, G, goScreen } from "../src/game.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))).filter((f) => !f.species.draft));
const J = (n) => JSON.parse(readFileSync(path.join(specs, n + ".json"), "utf8"));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 2 }, T0 = 1_000_000;
const newUI = () => ({ screen: "home", home: { f: "room" }, viv: { f: null }, cargo: { state: "bay", crate: 0, at: 0, run: null, shown: null }, pods: { view: "inventory", cur: null, ci: 0, cmp: null, sort: "use", chips: [], word: null, first: 0, recent: [], focus: createFocus({}, null) }, create: null, carry: null, answer: false, answerAt: 0, inc: {}, cross: null, lib: { l1: null, pending: null, l2: {}, l3: {} }, hab: { id: null, f: "resident", namer: null, prev: null }, bench: { f: null }, meet: null, idle: false });
function host(st, ui = newUI()) {
  const h = { st, sv: { v: 8, seed: 7, wid: "w1", turn: 0, bay: [], mibis: [], with: null, tier: 1, shield: 3 }, settings, ui, specs: { pods: J("pods"), frame: J("frame"), home: J("home"), cargo: J("cargo"), panel: J("panel"), library: J("library") }, said: [], went: [], played: [], saved: 0, t: T0, now: () => h.t, arriving: () => false, holding: () => false };
  Object.assign(h, { say: (t) => h.said.push(t), goto: (s) => { h.went.push(s); ui.screen = s; }, play: (e) => h.played.push(e), at: () => {}, save: () => { h.saved++; }, motion: () => false });
  return h;
}
const world = () => { const st = S.freshSt("w1", 3, T0); S.normalize(st); st.e = 99; st.d = 99; st.s = 99; st.firstMibi = false; return st; };
function pod(st, id, gs = 5) { S.seedPodFromGenome(st, podGenome(frameOf(id), gs), settings, T0); const p = st.tray[st.tray.length - 1]; knownPod(S, st, p); return p; }
const inPods = () => { const st = world(); pod(st, "S01", 3); pod(st, "S02", 4); S.seedAdults(st, "S01", 5, 2, settings); const h = host(st); h.ui.screen = "pods"; openNursery(h, { from: "home" }); h.went.length = 0; return h; };

test("Call toggles the answer and nothing else: the screen, the save, the materials and the ring stay; the pad leaves it on", () => {
  const h = inPods(), before = [h.st.e, h.st.d, h.st.s, h.ui.pods.focus.cur, h.ui.screen];
  assert.equal(call(h, 100), true); assert.equal(h.ui.answer, true); assert.equal(h.ui.answerAt, 100);
  assert.deepEqual([h.st.e, h.st.d, h.st.s, h.ui.pods.focus.cur, h.ui.screen], before); assert.equal(h.saved, 0, "never writes the save"); assert.deepEqual(h.went, []); assert.deepEqual(h.said, []);
  dispatch(h, { screen: "pods", target: "rail.0", verb: "step:right" }); assert.equal(h.ui.answer, true, "a pad step leaves it on");
  call(h, 200); assert.equal(h.ui.answer, false, "Call again puts it away");
});
test("the answer fades 8 s after the last press and with a screen change; on Idle Call only wakes", () => {
  const h = inPods(); call(h, 1000); idleTick(h, 1000 + ANSWER_MS - 1, 60000); assert.equal(h.ui.answer, true); idleTick(h, 1000 + ANSWER_MS + 1, 60000); assert.equal(h.ui.answer, false);
  UI.answer = true; UI.screen = "home"; goScreen("pods"); assert.equal(UI.answer, false, "any screen change puts it away"); void G;
  const i = inPods(); i.ui.idle = true; assert.equal(call(i, 0), false); assert.equal(i.ui.answer, false, "Idle: not toggled (core.mjs wakes the screen and nothing else)");
});
