// The pod rules (the owner's rulings of 2026-10-28 20:26 to 23:16), in Node: no rack and no waiting, letting a pod go and releasing a mibi pay nothing,
// freshness (12 world turns that move only with expeditions) and the goal on a pod.
//   node --test prototypes/station/tests/pods-rules.test.mjs
// PRE-LANGUAGE FIXTURE (release 21a): these rules are frame-independent, but their cases are the S01, S02 and S03 chapters of the form frames (versions 2 to 6, kept on disk beside the language frames), with their sealed chapters; the game itself loads the version 8 frames (frames-twenty.test.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf, podGenome } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url));
const framesDir = path.resolve(here, "../../species/frames");
setFrames(readdirSync(framesDir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(framesDir, f), "utf8"))).filter((f) => !f.species.draft));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided" };
const crate = (n, pods, extra = {}) => ({ id: "x" + n, n, turn: n, at: 0, e: 3, d: 3, s: 4, pods, met: [], explored: 5, of: 20, lines: [], ...extra });
const pod = (i, gs, sp = 0) => ({ id: "p" + i, sp, g: "pond", how: "calm", gs, k: null });
const world = (crates, turn = 1) => { const sv = { v: 8, seed: 7, wid: "w7", turn, bay: crates, mibis: [], with: null, tier: 1, shield: 3 }; const st = S.freshSt("w7", turn, 1000); S.normalize(st); return { sv, st }; };
// A trip: the Companion comes home at `turn` (the world turn moves only with expeditions) with the crates given.
const trip = (st, sv, turn, crates = []) => { S.dockKey(st, sv, settings, 1000); sv.turn = turn; sv.bay = crates; const d = S.dockKey(st, sv, settings, 1000); S.openBay(st, sv, settings, 1000); return d; };
const home = (n, turn = 1) => { const { sv, st } = world([crate(turn, Array.from({ length: n }, (_, i) => pod(i, 40 + i)))], turn); S.dockKey(st, sv, settings, 1000); S.openBay(st, sv, settings, 1000); return { sv, st }; };

test("no rack: every pod brought home is kept, in the order it came; nothing waits, however many come", () => {
  const { st } = home(20);
  assert.equal(st.tray.length, 20); assert.deepEqual(st.waiting, []); assert.deepEqual(st.tray.map((p) => p.id), Array.from({ length: 20 }, (_, i) => "x1:p" + i));
  assert.equal("RACK" in S, false, "no rack constant"); assert.equal("rackSize" in S, false); assert.equal("rack" in S.DEFAULT_SETTINGS, false, "no developer rack");
  for (let i = 0; i < 12; i++) S.seedPodFromGenome(st, podGenome(frameOf("S01"), 900 + i), settings, 1000);
  assert.equal(st.tray.length, 32, "a developer pod comes home too"); assert.deepEqual(st.waiting, []);
});

test("an older save's waiting pods join the inventory on load, after the ones at home; nothing is lost", () => {
  const { st } = home(6); st.waiting = [{ id: "w1", species: "S01", sp: 0, g: "meadow", how: "calm", gs: 3, idd: 0, read: [] }, { id: "w2", species: "S01", sp: 0, g: "meadow", how: "calm", gs: 4, idd: 0, read: [] }];
  S.normalize(st); assert.deepEqual(st.waiting, []); assert.deepEqual(st.tray.slice(-2).map((p) => p.id), ["w1", "w2"]);
  assert.ok(st.tray.every((p) => Number.isInteger(p.dryAt)), "each with a life"); assert.equal(st.tray.at(-1).dryAt, st.turn + S.POD_LIFE, "a pod from before freshness keeps a full life from now");
});

test("letting a shed pod go keeps its line in the record; a wild pod keeps only its seed", () => {
  const { st } = home(2); const [a, b] = st.tray; a.shed = 5; a.of = "Fig"; a.genome = { ...a.genome, origin: { kind: "shed", parents: ["d", "d"], parentIds: [9, 9] } };
  S.returnPod(st, a); S.returnPod(st, b);
  const [ra, rb] = st.returned.slice(-2); assert.deepEqual([ra.shed, ra.of, ra.genome.origin.parentIds], [5, "Fig", [9, 9]]); assert.deepEqual(a.genome.origin.parentIds, [9, 9]);
  assert.ok(!("shed" in rb) && !("genome" in rb), "a wild pod comes back as itself from its seed");
});
test("letting a pod go pays nothing and keeps its reads on the species; the Companion's record stays", () => {
  const { st } = home(2); st.d = 20; const [a] = st.tray; S.identify(st, a, settings); S.read(st, a, "coat", settings);
  const looks = JSON.stringify(st.guide.S01), s0 = st.s, e0 = st.e, d0 = st.d, r = S.returnPod(st, a);
  assert.equal(r.ok, true); assert.deepEqual([st.s, st.e, st.d], [s0, e0, d0], "nothing paid"); assert.equal(st.tray.length, 1);
  assert.equal(JSON.stringify(st.guide.S01), looks, "every read stays in the field guide"); assert.equal(st.returned.at(-1).id, a.id);
  assert.equal("wild" in S.PRICE || "wildMibi" in S.PRICE, false, "no price for letting go or releasing");
});

test("releasing a mibi pays no Essence; the shed pod of its line stays its only gift", () => {
  const { st } = home(0); st.firstMibi = false; S.seedAdults(st, "S01", 5, 2, settings); const m = st.mibis[0], s0 = st.s;
  const r = S.returnMibi(st, { with: null }, m, settings); assert.equal(r.ok, true); assert.equal(st.s, s0, "no Essence"); assert.equal(st.sheds.at(-1).id, m.id, "the shed pod of its line is due"); assert.doesNotMatch(r.msg, /❀|Essence/);
});

test("the goal on a pod: a goal look read on it, or a glint on a goal chapter; none without a goal", () => {
  const { st } = home(2); st.d = 20; const [a, b] = st.tray; S.identify(st, a, settings); S.identify(st, b, settings);
  assert.equal(S.podGoal(st, a), false, "no goal set");
  const fr = frameOf("S01"), coat = fr.chapters.find((x) => x.id === "coat"), t = coat.traits[0];
  st.wish.S01 = { [t.id]: "a look no pod carries" }; assert.equal(S.podGoal(st, a), false, "unread and no glint: nothing known");
  S.read(st, a, "coat", settings); assert.equal(S.podGoal(st, a), false, "read, and it does not show the goal look");
  st.wish.S01 = { [t.id]: S.guideLooks(st, "S01", t.id)[0] }; assert.equal(S.podGoal(st, a), true, "read, and the goal look is there");
  const glints = S.glint(st, b, "coat"); assert.equal(S.podGoal(st, b), glints, "an unread pod carries the goal only where it glints on the goal's chapter");
});

test("freshness: a pod keeps 12 world turns from the turn it came home; the clock moves only with expeditions, never with time at home", () => {
  const { sv, st } = home(1, 3), p = st.tray[0];
  assert.equal(p.dryAt, 3 + S.POD_LIFE); assert.equal(S.turnsLeft(st, p), 12);
  S.dockKey(st, sv, settings, 1000); S.dockKey(st, sv, settings, 1e12); assert.equal(S.turnsLeft(st, p), 12, "a dock with no trip, a year later: nothing moved");
  trip(st, sv, 10); assert.equal(S.turnsLeft(st, p), 5, "seven turns out");
  trip(st, sv, 11); assert.equal(S.turnsLeft(st, p), 4);
  trip(st, sv, 14); assert.equal(S.turnsLeft(st, p), 1); assert.deepEqual(S.dryingNext(st), [p], "one turn left: Home's notice");
});



test("a save that still holds the reading room's bench loads without it: the pod dries on its own clock, a store goes back to the pocket", () => {
  const { st } = home(2); const [a, b] = st.tray; S.skipIdentify(st, a); st.turn = 4;
  st.readingPod = a.id; a.keep = 3; a.store = { d: 6, ms: 100 }; b.store = { d: 3, ms: 0 }; st.readHome = [{ pod: a.id, species: "S01", chapters: [] }]; const d0 = st.d;
  S.normalize(st);
  assert.equal(st.readingPod, undefined); assert.equal(st.readHome, undefined); assert.equal(a.store, undefined); assert.equal(b.store, undefined);
  assert.equal(st.d, d0 + 9); assert.equal(a.keep, undefined); assert.equal(a.dryAt, 7);
});
