// The host's hold: `hold` is whole ms from an event's start, independent of its ms; the host holds until the latest start + hold on its own clock; what follows an event is scheduled with at and
// run by frame(), never waited for on `done`; during a hold every intent is dropped but a room key, of which the last is kept and dispatched when the hold ends, except in Home's rest, which ends on Idle and drops it.
//   node --test prototypes/station/tests/
import { openPage } from "../src/intents/pods.mjs";
import { test } from "node:test";
import { movingFixture } from "./fixtures/moving.mjs";
import "./fixtures/rooms.mjs";   // the rooms spec, as the page registers it
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf, podGenome } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import { knownPod } from "./fixtures/known-pod.mjs";
import { G, UI, SPECS } from "../src/game.mjs";
import { createHost, onFaceMessage, screenProps } from "../src/host.mjs";
import { INTENTS } from "../src/intents/index.mjs";
import { enterIdle, idleTick } from "../src/intents/frame.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
for (const k of ["frame", "pods", "home", "cargo", "vivarium", "habitat", "namer", "panel"]) SPECS[k] = JSON.parse(readFileSync(path.join(specs, k + ".json"), "utf8"));
const rig = ({ motion = true, onDock } = {}) => {
  G.st = S.freshSt("w1", 1, 1000); S.normalize(G.st); G.sv = { v: 8, seed: 7, wid: "w1", turn: 0, bay: [], mibis: [], carried: [], tier: 1, shield: 3, st: G.st }; UI.screen = "vivarium"; UI.viv.view = "room"; UI.viv.f = null; UI.idle = false; UI.resting = false; UI.home.f = "room";
  const sent = []; let t = 0; const h = createHost({ send: (m) => sent.push(m), nowMs: () => t, light: () => "day", motion: () => motion, ...(onDock ? { onDock } : {}) }); h.save = () => {};
  return { h, sent, at: (ms) => { t = ms; h.frame(); } };
};
const room = (verb) => ({ t: "intent", seq: 1, screen: "home", target: "room", verb });

test("play sends hold as a whole number of ms, default 0, and refuses anything else", () => {
  const { h, sent } = rig();
  h.play({ kind: "plate", target: "msg", ms: 400 }); assert.equal(sent.at(-1).hold, 0); h.play({ kind: "seal", target: "p", ms: 2000, hold: 500 }); assert.equal(sent.at(-1).hold, 500);
  for (const bad of [true, -1, 1.5, "9"]) assert.throws(() => h.play({ kind: "seal", target: "p", ms: 2000, hold: bad }), /whole number of ms/);
});
test("the host holds until the latest start + hold on its own clock, independent of the event's ms", () => {
  const { h, at } = rig(); at(1000); h.play({ kind: "seal", target: "p", ms: 2000, hold: 500 }); assert.equal(h.holding(), true); at(1499); assert.equal(h.holding(), true); at(1500); assert.equal(h.holding(), false, "a hold shorter than ms frees input while the event plays");
  h.play({ kind: "plate", target: "msg", ms: 100, hold: 1000 }); at(1700); assert.equal(h.holding(), true, "a hold longer than ms holds past its end"); h.play({ kind: "seal", target: "p", ms: 50, hold: 100 }); at(1800); assert.equal(h.holding(), true, "the latest end wins"); at(2500); assert.equal(h.holding(), false);
});
test("at() runs what is scheduled from the frame loop, in order, and never on done", () => {
  const { h, at } = rig(), log = []; at(0); h.at(300, () => log.push("b")); h.at(100, () => log.push("a")); at(99); assert.deepEqual(log, []); at(350); assert.deepEqual(log, ["a", "b"]);
  onFaceMessage(h, { t: "done", kind: "hatch", target: "1" }); assert.deepEqual(log, ["a", "b"], "a done says nothing to the host");
});
test("during a hold every intent is dropped but the last room key, which is dispatched at the hold's end", () => {
  const { h, at } = rig(); at(0); h.play({ kind: "seal", target: "p", ms: 2000, hold: 2000 });
  onFaceMessage(h, { t: "intent", seq: 1, screen: "home", target: "cargo", verb: "confirm" }); assert.equal(UI.screen, "vivarium", "a ✓ in the hold is dropped");
  onFaceMessage(h, room("room:library")); onFaceMessage(h, room("room:research")); assert.equal(h.pendingRoom, "research", "the last room key is kept");
  at(1999); assert.equal(UI.screen, "vivarium"); at(2000); assert.equal(UI.screen, "pods", "dispatched once the hold is over"); assert.equal(h.pendingRoom, null);
});
test("Home's rest: the Home key at rest rests; a room key during the hold is dropped, the rest ends on Idle at 380 ms, the next key only wakes", () => {
  const { h, sent, at } = rig(); at(1000); UI.home.f = "room"; onFaceMessage(h, { t: "intent", seq: 1, screen: "home", target: "room", verb: "room:home" });
  assert.deepEqual([sent.at(-1).kind, sent.at(-1).target, sent.at(-1).ms, sent.at(-1).hold], ["rest", "home", 200, 380]); assert.equal(UI.resting, true);
  at(1100); onFaceMessage(h, room("room:research")); assert.equal(h.pendingRoom ?? null, null, "dropped, never kept");
  at(1200); assert.deepEqual([sent.at(-1).kind, sent.at(-1).from, sent.at(-1).to], ["dither", 0, 16], "the transition to Idle begins at 200");
  at(1379); assert.equal(UI.idle, false); at(1380); assert.equal(UI.idle, true); assert.equal(UI.resting, false); assert.equal(UI.screen, "vivarium"); assert.equal(UI.home.f, "room"); assert.equal(h.pendingRoom ?? null, null);
  at(1400); assert.equal(UI.screen, "vivarium", "nothing was dispatched after the hold");
  onFaceMessage(h, { t: "intent", seq: 2, screen: "idle", target: "idle", verb: "wake" }); assert.equal(UI.idle, false, "the next key only wakes"); assert.equal(UI.screen, "vivarium"); assert.deepEqual([sent.at(-1).kind, sent.at(-1).ms, sent.at(-1).hold], ["dither", 180, 180]);
});

test("the idle timer's enter (frame.json idle.enter): the dither closes over the stage for 180 ms with input held and Idle shows at its end; with reduced motion Idle is on this frame and nothing is held", () => {
  const { h, sent, at } = rig(); at(1000); enterIdle(h);
  assert.deepEqual(sent.find((m) => m.kind === "dither"), { t: "event", kind: "dither", target: "stage", ms: 180, from: 0, to: 16, hold: 180 }); assert.equal(UI.idle, false); assert.equal(h.holding(), true); assert.equal(UI.entering, true);
  at(1179); assert.equal(UI.idle, false); at(1180); assert.equal(UI.idle, true); assert.equal(UI.entering, false); assert.equal(h.holding(), false);
  UI.idle = false; const r = rig({ motion: false }); r.at(1000); enterIdle(r.h); assert.equal(UI.idle, true, "a cut"); assert.deepEqual(r.sent.map((m) => [m.kind, m.hold]), [["dither", 0]]); assert.equal(r.h.holding(), false);
  UI.idle = false; const k = rig(); k.at(0); enterIdle(k.h); onFaceMessage(k.h, { t: "intent", seq: 1, screen: "home", target: "room", verb: "room:research" }); assert.equal(k.h.pendingRoom, null, "a room key in the enter's hold is dropped, as in the rest"); k.at(180); assert.equal(UI.idle, true); assert.equal(UI.resting, false); assert.equal(k.h.pendingRoom, null); assert.equal(UI.screen, "vivarium");
});
test("the wake: the first press on Idle sends the dither back with hold 180, and 0 with reduced motion; it does nothing else", () => {
  for (const [motion, hold] of [[true, 180], [false, 0]]) {
    const { h, sent, at } = rig({ motion }); UI.idle = true; at(0); onFaceMessage(h, { t: "intent", seq: 1, screen: "home", target: "idle", verb: "wake" });
    assert.equal(UI.idle, false); assert.equal(UI.screen, "vivarium"); assert.deepEqual(sent.find((m) => m.kind === "dither"), { t: "event", kind: "dither", target: "stage", ms: 180, hold }); assert.equal(h.holding(), motion);
  }
});
test("the Dock key from Idle docks and the Bay shows over Home with the ring on the room; lifted from Idle it lifts and the screen under Idle shows", () => {
  const { h } = rig(); G.sv.mibis = []; UI.screen = "pods"; UI.home.f = "pods"; UI.idle = true; G.st.dock = { docked: false, at: 0 };
  INTENTS.frame.dock(h, true); assert.equal(G.st.dock.docked, true);   // no crates came: the screen under Idle stays
  UI.cargo.state = "bay"; UI.cargo.arrival = null; UI.panel = null; UI.screen = "pods"; UI.idle = true; INTENTS.frame.dock(h, true); assert.equal(G.st.dock.docked, false); assert.equal(UI.screen, "pods", "lifted: the screen under Idle");
});
test("an arrival is tracked by the host (the idle timer waits for the end of Home's crates sliding in, which hold nothing)", () => {
  const { h, at } = rig(); at(0); assert.equal(h.arriving(), false); h.play({ kind: "arrival", target: "cargo", ms: 750 }); assert.equal(h.holding(), false); assert.equal(h.arriving(), true); at(749); assert.equal(h.arriving(), true); at(750); assert.equal(h.arriving(), false);
});
test("the Dock during a hold: kept and acting when the hold ends, before a kept room key; two presses cancel; during Home's rest it wakes onto Home with the dock applied", () => {
  const mk = () => { const r = rig(); G.sv.mibis = []; G.st.dock = { docked: false, at: 0 }; G.sv.bay = [{ id: "c1", n: 1, turn: 2, at: 0, e: 3, d: 3, s: 4, pods: [], met: [], explored: 0, of: 0, lines: [] }]; UI.screen = "pods"; UI.idle = false; return r; };
  { const { h, at } = mk(); at(0); h.play({ kind: "seal", target: "p", ms: 1000, hold: 1000 }); h.pendingDock = !h.pendingDock; assert.equal(G.st.dock.docked, false); at(999); assert.equal(G.st.dock.docked, false); at(1000); assert.equal(G.st.dock.docked, true, "the Dock acts at the hold's end"); }
  { const { h, at } = mk(); at(0); h.play({ kind: "seal", target: "p", ms: 1000, hold: 1000 }); h.pendingDock = !h.pendingDock; h.pendingDock = !h.pendingDock; at(1000); assert.equal(G.st.dock.docked, false, "two presses cancel"); }
  { const { h, at } = mk(); at(0); h.play({ kind: "seal", target: "p", ms: 1000, hold: 1000 }); h.pendingDock = true; onFaceMessage(h, { t: "intent", seq: 1, screen: "pods", target: "room", verb: "room:library" }); at(1000); assert.equal(G.st.dock.docked, true); assert.equal(UI.screen, "library", "the Dock acts at the hold's end (a crate with no pod shows nothing), then the kept room key opens its section"); }
  { const r = rig({ onDock: (h) => { const was = UI.idle; UI.idle = false; INTENTS.frame.dock(h, was); } }); G.sv.mibis = []; G.st.dock = { docked: false, at: 0 }; G.sv.bay = [{ id: "c1", n: 1, turn: 2, at: 0, e: 3, d: 3, s: 4, pods: [], met: [], explored: 0, of: 0, lines: [] }]; const { h, at } = r; UI.screen = "pods"; UI.home.f = "room"; at(0); UI.idle = true; h.play({ kind: "rest", target: "home", ms: 200, hold: 380 }); h.pendingDock = true; at(380); assert.equal(G.st.dock.docked, true, "the Dock kept through Home's rest acts at its end"); assert.equal(UI.screen, "crate", "a crate with supplies and no pod opens the crate screen (homecoming-2b)"); assert.equal(S.bayCrates(G.st).length, 0, "its crate is opened at the dock"); }
});
test("the idle timer counts 60 s from the last press, not during a hold or an arrival, and 60 s from the end of each", () => {
  const { h, at } = rig(); const tick = (ms) => { at(ms); idleTick(h, ms, 60000); };
  UI.lastInput = 0; tick(59000); assert.equal(UI.idle, false); tick(60001); assert.equal(UI.entering || UI.idle, true, "fires 60 s after the last press");
  at(60300); assert.equal(UI.idle, true); UI.idle = false; at(70000); UI.lastInput = 70000;
  at(300000); UI.lastInput = 300000; h.play({ kind: "arrival", target: "cargo", ms: 750 }); tick(300749); tick(360700); assert.equal(UI.entering || UI.idle, false, "the arrival's end restarts the count: 60 s from 300750"); tick(360751); assert.equal(UI.entering || UI.idle, true);
});

test("the Dock key from Idle with crates aboard crosses and opens them: no Bay, no show to hold, the screen is Home", () => {
  const { h, sent, at } = rig(); at(0); G.sv.mibis = []; UI.screen = "pods"; UI.idle = true; G.st.dock = { docked: false, at: 0 };
  G.sv.bay = [{ id: "c1", n: 1, turn: 2, at: 0, e: 3, d: 3, s: 4, pods: [], met: [], explored: 0, of: 0, lines: [] }];
  assert.ok(S.aboardCrates(G.st, G.sv).length > 0, "the rig has a crate aboard: the dock crosses it into the Bay");
  INTENTS.frame.dock(h, true); assert.equal(UI.screen, "crate", "a crate with supplies and no pod opens the crate screen"); assert.equal(S.bayCrates(G.st).length, 0, "the crate crossed and was opened");
  assert.deepEqual(sent.filter((m) => m.kind === "arrival"), [], "no show"); assert.equal(h.holding(), false, "nothing holds a key");
});

// ---- the meet and the namer on the host (habitat.json events.meet, namer.json): the meet persists until the first press, the first ✓ in it opens the namer with the ring on Done, the namer is the only graph while it is open,
// Done closes it with the ring on the resident (the name after a rename) and the named flash, ← walks back through the field, and a namer message after it closed is dropped ----
const namerRig = ({ motion = true, light = "day" } = {}) => {
  const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 1 };
  G.st = S.freshSt("w1", 3, 1000); S.normalize(G.st); G.st.firstMibi = false; G.settings = settings; S.seedAdults(G.st, "S01", 5, 3, settings); for (const m of G.st.mibis) m.paint = { state: "landed" };
  G.sv = { v: 8, seed: 7, wid: "w1", turn: 3, bay: [], mibis: [], carried: [], tier: 1, shield: 3, carryReqs: [], st: G.st };
  const m = G.st.mibis[0]; UI.screen = "habitat"; UI.idle = false; UI.resting = false; UI.hab = { id: m.id, f: "resident", wildArm: 0, namer: null, prev: null }; UI.meet = m.id;
  const sent = []; let t = 0; const h = createHost({ send: (x) => sent.push(x), nowMs: () => t, light: () => light, motion: () => motion }); h.save = () => {};
  return { h, sent, m, at: (ms) => { t = ms; h.frame(); } };
};
const on = (h, screen, target, verb) => onFaceMessage(h, { t: "intent", seq: 1, screen, target, verb });
const typeKeys = (h, ...cs) => { for (const c of cs) on(h, "namer", "key." + SPECS.namer.keys.pages.letters.indexOf(c.toLowerCase()), "confirm"); };

test("the meet lasts until the first press; its ✓ opens the namer over it, the ring on Done, the field holding the name selected", () => {
  const { h, m, at } = namerRig(); at(0);
  onFaceMessage(h, { t: "focus", screen: "habitat", target: "resident" }); assert.equal(UI.meet, null, "a focus message is a press");
  UI.meet = m.id; on(h, "habitat", "resident", "confirm");
  assert.equal(UI.meet, null, "✓ ends the meet"); assert.deepEqual([UI.hab.namer.mode, UI.hab.namer.f, UI.hab.namer.fs, UI.hab.namer.text], ["meet", "act.done", "selected", m.name]);
});
test("while the namer is open habitat's intents and focus are dropped and its own focus is kept; a room key closes it and opens that room", () => {
  const { h, m, at } = namerRig(); at(0); on(h, "habitat", "resident", "confirm");
  on(h, "habitat", "name", "confirm"); onFaceMessage(h, { t: "focus", screen: "habitat", target: "door" }); assert.equal(UI.hab.f, "resident", "habitat's focus is dropped"); assert.equal(UI.hab.namer.mode, "meet");
  onFaceMessage(h, { t: "focus", screen: "namer", target: "key.3" }); assert.equal(UI.hab.namer.f, "key.3");
  on(h, "namer", "key.3", "room:home"); assert.deepEqual([UI.screen, UI.hab.namer], ["vivarium", null], "nothing written"); assert.equal(S.mibiById(G.st, m.id).name, m.name);
});
test("Done: the new name is written, the namer closes with the ring on the resident, the named flash is sent for the tag (hold 0 with reduced motion), and a namer message after it closed is dropped", () => {
  for (const motion of [true, false]) {
    const { h, sent, m, at } = namerRig({ motion }); at(0); on(h, "habitat", "resident", "confirm");
    on(h, "namer", "mod.page", "back"); assert.equal(UI.hab.namer.fs, "empty", "← clears the selection");
    typeKeys(h, "M", "o", "s"); assert.equal(UI.hab.namer.text, "Mos"); typeKeys(h, "k"); const sFlash = sent.filter((x) => x.t === "event" && x.kind === "flash");
    on(h, "namer", "act.done", "confirm");
    const nm = UI.hab.namer; assert.equal(nm, null, "closed"); assert.equal(UI.hab.f, "resident"); assert.equal(S.mibiById(G.st, m.id).name, "Mosk");
    const flash = sent.filter((x) => x.t === "event" && x.kind === "flash"); assert.equal(flash.length - sFlash.length, 1, "the flash event is sent"); assert.deepEqual([flash.at(-1).target, flash.at(-1).ms, flash.at(-1).hold], ["nameTag", SPECS.namer.events.named.ms, motion ? SPECS.namer.events.named.hold : 0], "reduced motion sends hold 0 (the face draws no flash)");
    const before = S.mibiById(G.st, m.id).name; on(h, "namer", "key.0", "confirm"); assert.equal(S.mibiById(G.st, m.id).name, before, "dropped");
  }
});
test("Keep (Done on the name as it stands) writes nothing and plays no flash; Rename on her page closes on Rename; ← on an empty field closes writing nothing", () => {
  const { h, sent, m, at } = namerRig(); at(0); UI.meet = null; openPage(h, m, null); on(h, "pods", "btn.rename", "confirm"); assert.equal(UI.pods.namer.mode, "rename");
  on(h, "namer", "act.done", "confirm"); assert.deepEqual([UI.pods.namer, UI.pods.ring], [null, "btn.rename"]); assert.equal(sent.some((x) => x.kind === "flash"), false); assert.equal(S.mibiById(G.st, m.id).name, m.name);
  on(h, "pods", "btn.rename", "confirm"); on(h, "namer", "mod.page", "back"); assert.equal(UI.pods.namer.fs, "empty"); on(h, "namer", "mod.page", "back"); assert.equal(UI.pods.namer, null, "an empty field closes"); assert.equal(S.mibiById(G.st, m.id).name, m.name);
});
test("the hatch lands in the meet with the moment played once and no hold; a later way in, the meet over, plays none", () => {
  const { h, sent, m, at } = namerRig(); UI.screen = "incubator"; at(0); UI.meet = m.id; h.goto("habitat");
  const mo = sent.filter((x) => x.t === "event" && x.kind === "moment"); assert.deepEqual(mo.map((x) => [x.target, x.ms, x.hold, x.cut]), [["resident", SPECS.habitat.events.moment.ms, 0, true]], "one moment, no hold");
  UI.meet = null; UI.screen = "vivarium"; h.goto("habitat"); assert.equal(sent.filter((x) => x.t === "event" && x.kind === "moment").length, 1, "none when the meet is over");
});

// ---- (the game designer's R2 and R5, UI/UX "Hatch cutting key"): the hatch with a moving set holds to the stand (to the first hop's stand on a save's first hatch), then the first key only lands the meet ----
import { setMoving } from "../src/moving.mjs";
SPECS.incubator = JSON.parse(readFileSync(path.join(specs, "incubator.json"), "utf8"));
setMoving(movingFixture());   // the moving sets of S01 and S05 as a fixture: the game ships none (release 21a)
const hatchRig = ({ first = false } = {}) => {
  const k = rig(); G.settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 1, motionSets: true }; G.st.firstMibi = first; G.st.e = 99; G.st.d = 99; G.st.s = 99;
  S.seedPodFromGenome(G.st, podGenome(frameOf("S01"), 3), G.settings, Date.now()); const p = G.st.tray[0]; knownPod(S, G.st, p); assert.ok(S.grow(G.st, p, G.settings, Date.now()).ok); S.skipBud(G.st, G.settings, "ready");
  UI.screen = "incubator"; UI.inc = {}; UI.hab.namer = null; UI.meet = null; k.at(0); INTENTS.incubator.intent(k.h, "room", "confirm");
  return k;
};
const inc = (verb) => ({ t: "intent", seq: 1, screen: "incubator", target: "room", verb });
// the hatch with a moving set (Station M1 section 2.5, R2, R5) is not built on the capsule (T-20261016-222: its close atlas is 304 x 312, the mibi in the capsule 146 tall); a juvenile with a set hatches by the capsule's steps
test("a hatch with no moving set keeps 2600 / 2780 and no cut", () => {
  const k = rig(); G.settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 1, motionSets: false }; G.st.firstMibi = false; G.st.e = 99; G.st.d = 99; G.st.s = 99;
  S.seedPodFromGenome(G.st, podGenome(frameOf("S01"), 3), G.settings, Date.now()); const p = G.st.tray[0]; knownPod(S, G.st, p); assert.ok(S.grow(G.st, p, G.settings, Date.now()).ok); S.skipBud(G.st, G.settings, "ready");
  UI.screen = "incubator"; UI.inc = {}; k.at(0); INTENTS.incubator.intent(k.h, "room", "confirm"); const ev = k.sent.find((m) => m.kind === "hatch"); assert.deepEqual([ev.ms, ev.hold, ev.cut], [2600, 2780, undefined]);
});

test("fix 7: the swap's from names the id of the light shown: the resident's grade at night, the master's own id at day", () => {
  for (const [light, suffix] of [["night", ":night"], ["day", ""]]) {
    const { h, m, at } = namerRig({ light }); at(0); UI.meet = null; screenProps(""); const tile = "tile." + G.st.mibis.find((x) => x.id !== m.id).id;
    onFaceMessage(h, { t: "focus", screen: "habitat", target: tile });
    assert.ok(UI.hab.prev && UI.hab.prev.endsWith(`:${SPECS.habitat.regions.resident.rect[2]}x${SPECS.habitat.regions.resident.rect[3]}${suffix}`), `${light}: ${UI.hab.prev}`);
  }
});

// ---- A skippable hold (ceremony cut 4): ✓ Skip ends the hatch's hold at its end state; in Cargo the face says ✓, ← and a room key on "room" (build spec 8.4) and the host applies the crate's end state ----
const skipOf = (screen, target) => ({ t: "intent", seq: 9, screen, target, verb: "skip" });
const heldKey = (verb) => ({ t: "intent", seq: 9, screen: "cargo", target: "room", verb });
const cargoRig = () => {
  const r = rig(); const crate = (id, n, turn) => ({ id, n, turn, at: 0, e: 3, d: 2, s: 4, pods: [], met: [], explored: 0, of: 0, lines: [] });
  G.sv.bay = [crate("c1", 1, 2), crate("c2", 2, 3)]; G.st.dock = { docked: true, at: 0 }; S.crossCrates(G.st, G.sv); UI.screen = "cargo"; UI.cargo.state = "bay"; UI.cargo.run = null; UI.skip = null; r.h.pendingDock = false; r.at(0);
  onFaceMessage(r.h, { t: "intent", seq: 1, screen: "cargo", target: "room", verb: "confirm" }); return r;
};
const cargoEnd = () => ({ state: UI.cargo.state, shown: UI.cargo.shown, e: G.st.e, d: G.st.d, s: G.st.s, turn: G.st.turn, accepted: [...G.st.accepted], screen: UI.screen });
test("no other hold takes ✓ Skip: a seal's hold or growNow's ignores it and keeps holding", () => {
  const { h, at } = rig(); at(0); h.play({ kind: "seal", target: "p", ms: 2000, hold: 2000 }); assert.equal(UI.skip, null);
  onFaceMessage(h, skipOf("pods", "p")); assert.equal(h.holding(), true, "the seal's hold stands"); at(2000); assert.equal(h.holding(), false);
  h.play({ kind: "growNow", target: "room", ms: 400, hold: 400 }); h.play({ kind: "arrival", target: "crate", ms: 300, hold: 320, skip: true }); onFaceMessage(h, skipOf("cargo", "crate"));
  assert.equal(h.holding(), true, "a skip ends its own hold, not growNow's"); at(2400); assert.equal(h.holding(), false);
  assert.throws(() => h.play({ kind: "hatch", target: "room", ms: 100, hold: 100, skip: "yes" }), /skip is true or false/);
  for (const [file, key] of [["incubator", "hatch"]]) assert.equal(SPECS[file].events[key].skip, true, `${file}.json events.${key} carries skip`);
  assert.equal(SPECS.incubator.events.hatch.moving, undefined, "no moving hatch on the capsule"); assert.equal(SPECS.incubator.events.growNow.skip, undefined, "growNow is not skippable");
});
const hatchEnd = () => ({ screen: UI.screen, meet: UI.meet, f: UI.hab.f, id: UI.hab.id, namer: UI.hab.namer, card: UI.hab.hatchcard?.id ?? null, hatch: UI.inc.hatch ?? null, mibis: G.st.mibis.length });
for (const moving of [false]) test(`✓ Skip in the hatch (${moving ? "with a moving set: hold 2720 of 6400" : "no moving set: hold 2780, 2600 long"}), at 1 ms, mid-way and on the hold's last frame, lands where waiting it out lands: the hatch card`, () => {
  const end = moving ? 6400 : 2780, last = moving ? 2719 : 2779;
  const mkH = () => { if (moving) return hatchRig(); const k = rig(); G.settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 1, motionSets: false }; G.st.firstMibi = false; G.st.e = 99; G.st.d = 99; G.st.s = 99;
    S.seedPodFromGenome(G.st, podGenome(frameOf("S01"), 3), G.settings, Date.now()); const p = G.st.tray[0]; knownPod(S, G.st, p); assert.ok(S.grow(G.st, p, G.settings, Date.now()).ok); S.skipBud(G.st, G.settings, "ready");
    UI.screen = "incubator"; UI.inc = {}; UI.hab.namer = null; UI.meet = null; k.at(0); INTENTS.incubator.intent(k.h, "room", "confirm"); return k; };
  const w = mkH(); assert.deepEqual(UI.skip, { kind: "hatch", target: "room" }); assert.match(screenProps().msg.frame.line.ok, new RegExp("^" + SPECS.incubator.strings.meet.replace("{Name}", ".+") + "$"), "the line shows ✓ Meet {Name} in the hatch's hold (PR 358)"); assert.equal(w.sent.find((m) => m.kind === "hatch").skip, true); w.at(end); const waited = hatchEnd(); assert.equal(waited.screen, "habitat"); assert.ok(waited.card != null && waited.meet == null);
  for (const t of [1, 1300, last]) {
    const { h, at } = mkH(); at(t); onFaceMessage(h, { t: "done", kind: "hatch", target: "room" }); onFaceMessage(h, skipOf("incubator", "room"));
    assert.equal(h.holding(), false, `the hold ends at ${t}`); const got = hatchEnd(); assert.deepEqual({ ...got, id: got.id != null }, { ...waited, id: waited.id != null }, `a skip at ${t} lands the meet as waiting does`);
    at(end + 16); assert.equal(UI.screen, "habitat"); assert.equal(UI.hab.namer, null, "nothing runs twice and no namer opens");
  }
});

// ---- her page does what the older page did (ui-older-page-out-2): the ring walks her picture, the chapters and the two buttons; ✓ is Greet, Portray, Rename ----
test("her page: ▼ from the last chapter reaches Portrait, ◀ ▶ swap the two buttons, ▲ from the first chapter reaches her picture; ✓ on her picture is Greet (heart and line for 2500 ms, then gone), held while she is carried", () => {
  const { h, m, at } = namerRig(); at(0); UI.meet = null; openPage(h, m, null); assert.equal(UI.pods.ring, "pic", "Look opens her page with the ring on her picture");
  const n = frameOf(S.speciesOf(m)).chapters.length; on(h, "pods", "pic", "step:down"); assert.equal(UI.pods.ring, "rail"); assert.equal(UI.pods.lane, 0);
  for (let i = 0; i < n - 1; i++) on(h, "pods", "rail." + i, "step:down"); assert.equal(UI.pods.ring, "rail");
  on(h, "pods", "rail." + (n - 1), "step:down"); assert.equal(UI.pods.ring, "btn.portrait");
  on(h, "pods", "btn.portrait", "step:right"); assert.equal(UI.pods.ring, "btn.rename"); on(h, "pods", "btn.rename", "step:left"); assert.equal(UI.pods.ring, "btn.portrait");
  on(h, "pods", "btn.portrait", "step:up"); assert.equal(UI.pods.lane, n - 1); for (let i = n - 1; i > 0; i--) on(h, "pods", "rail." + i, "step:up"); on(h, "pods", "rail.0", "step:up"); assert.equal(UI.pods.ring, "pic");
  const said = []; h.say = (x) => said.push(x);
  on(h, "pods", "pic", "confirm"); assert.ok(UI.hab.greet, "Greet: the heart and the line stand"); at(2499); assert.ok(UI.hab.greet); at(2500); assert.equal(UI.hab.greet, null, "gone after greetShowMs");
  G.sv.carried = [m.id]; G.sv.carryReqs = []; on(h, "pods", "pic", "confirm"); assert.equal(UI.hab.greet, null, "held while she is carried"); assert.equal(said.length, 1, "the traveller's plate says why");
});
test("her page: a Greet that counted says how far her page has come, the same line at the last one", () => {
  const { h, m, at } = namerRig(); at(0); UI.meet = null; m.page = { looked: [], sights: {}, carried: {} }; openPage(h, m, null);
  for (let greeted = 1; greeted <= S.PAGE_SIGHTS; greeted++) {
    const start = greeted * 10000; at(start); on(h, "pods", "pic", "confirm"); at(start + 2500);
    const line = `Her page is a little clearer \u00b7 ${greeted} of ${S.PAGE_SIGHTS}`;
    assert.equal(UI.hab.greet.note, line, "Greet " + greeted); at(start + 5000);
  }
});
test("her page: ✓ on Portrait with no sitting held says why and stays; ← from her page returns to the Vivarium, the ring on her", () => {
  const { h, m, at } = namerRig(); at(0); UI.meet = null; openPage(h, m, null, "vivarium"); const said = []; h.say = (x) => said.push(x);
  on(h, "pods", "btn.portrait", "confirm"); assert.equal(UI.screen, "pods"); assert.ok(said.length === 1, "the held plate");
  on(h, "pods", "pic", "back"); assert.deepEqual([UI.screen, UI.viv.last], ["vivarium", m.id]);
});
