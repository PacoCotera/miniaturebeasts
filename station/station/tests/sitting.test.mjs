// The sitting (M6): the held right, the research moments that earn it, the welcome sitting at the first walk home, the ceremony, the crate and its timer,
// the portrait that stays; and what the dock records (habits, places). Every transition and every refusal. Nothing here draws.   node --test prototypes/station/tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf, frameIds, chapterLooks } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";
import * as S from "../src/state.mjs";
import "./fixtures/place-poses.mjs";
import * as L from "../src/library.mjs";
import * as T from "../src/sitting.mjs";
import { coatOf } from "../src/stands.mjs";
import { ownLooks } from "../src/looks.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), framesDir = path.resolve(here, "../../species/frames/language");
setFrames(withSeals(readdirSync(framesDir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(framesDir, f), "utf8")))));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", sittingWait: "hours" };
const H = 3600000, T0 = 1000000;
const sv = (mibis, turn = 4, trips = []) => ({ v: 8, seed: 7, wid: "w1", turn, bay: [], mibis, trips, with: null, tier: 1, shield: 3 });   // the Companion's save part, as a dock reads it
const world = (n = 2) => { const st = S.freshSt("w1", 3, T0); S.normalize(st); st.e = 0; st.d = 0; st.s = 0; S.seedAdults(st, "S01", 7, n, settings); return st; };
const walked = (st, m, habit = "calm", place = "wood") => { T.recordHabit(st, m, habit); T.recordWalk(st, m, place); return m; };
const money = (st) => [st.e, st.d, st.s];

test("the frames list the habits of the first three species; a later one has none yet", () => {
  assert.deepEqual(frameOf("S01").habits, ["shake-dry", "calm", "sleep-curled"]); assert.deepEqual(frameOf("S02").habits, ["sniff", "puff", "sleep-curled"]); assert.deepEqual(frameOf("S03").habits, ["dig", "glow", "sleep-curled"]);
  for (const id of frameIds()) assert.ok(Array.isArray(frameOf(id).habits), id);
});

test("habits seen and places walked are recorded once, from the frame's list; a mibi's places are where its pod came from and every place it walked to", () => {
  const st = world(1), m = st.mibis[0];
  assert.deepEqual(T.habitsOf(m), []); assert.deepEqual(T.placesOf(m), ["meadow"], "its pod's place, from birth");
  assert.ok(T.recordHabit(st, m, "calm").ok); assert.ok(T.recordHabit(st, m, "calm").again); assert.ok(T.recordWalk(st, m, "wood").ok); assert.ok(T.recordWalk(st, m, "wood").again); assert.ok(T.recordWalk(st, m, "meadow").again, "its own place is not a walk");
  assert.deepEqual(T.habitsOf(m), ["calm"]); assert.deepEqual(T.placesOf(m), ["meadow", "wood"]);
  assert.match(T.recordHabit(st, m, "dig").msg, /not a habit of Loika/, "a Tuikis habit is not a Loika's");
  assert.ok(!T.recordHabit(st, null, "calm").ok && !T.recordHabit(st, m, "").ok && !T.recordWalk(st, m, "").ok);
  const k = world(0); S.seedAdults(k, "S04", 3, 1, settings); assert.ok(!T.recordHabit(k, k.mibis[0], "dig").ok, "a species with no list yet records no habit");
});

test("the bench's watch: a resident in focus for a minute of its routine records the habit it was doing; under a minute, nothing", () => {
  const st = world(1), m = st.mibis[0];
  assert.ok(T.watchResident(st, m, "sleep-curled", 30000).short); assert.deepEqual(T.habitsOf(m), []);
  assert.ok(T.watchResident(st, m, "sleep-curled", T.WATCH_MS).ok); assert.deepEqual(T.habitsOf(m), ["sleep-curled"]); assert.ok(T.watchResident(st, m, "sleep-curled", 5 * T.WATCH_MS).again);
  m.released = true; assert.ok(!T.watchResident(st, m, "calm", T.WATCH_MS).ok);
});

test("the dock records what came home with the Companion: the habit the mibi did and each place it entered, once; the mibi is listed as home only when its outings went up", () => {
  const st = world(1), m = st.mibis[0], S1 = sv([{ id: m.id, outings: 1, habitsDone: ["calm"] }], 4, [{ v: 1, n: 1, partner: m.id, places: ["wood", "pond"], carried: [m.id] }]);   // the places come from the trip records, whole every time
  const r = T.dock(st, S1, settings, T0); assert.ok(r.ok && r.docked); assert.deepEqual(r.home, [m.id]); assert.deepEqual(T.habitsOf(m), ["calm"]); assert.deepEqual(m.walked, ["wood", "pond"]); assert.equal(m.outings, 1);
  T.dock(st, S1, settings, T0 + 1);   // lift
  const r2 = T.dock(st, S1, settings, T0 + 2); assert.deepEqual(r2.home, [], "the same outings: nobody came home"); assert.deepEqual(m.walked, ["wood", "pond"]);
  S1.mibis = [{ id: m.id, outings: 2, habitsDone: ["calm", "nope"] }]; S1.trips.push({ v: 1, n: 2, partner: m.id, places: ["wood", "rock"], carried: [m.id] }); T.dock(st, S1, settings, T0 + 3); const r3 = T.dock(st, S1, settings, T0 + 4);
  assert.deepEqual(r3.home, [m.id]); assert.deepEqual(m.walked, ["wood", "pond", "rock"]); assert.deepEqual(T.habitsOf(m), ["calm"], "an unknown habit is not recorded");
});

test("one slot, one frame: a sitting is held, and a second earned meanwhile is given and waits behind it; a moment pays once", () => {
  const st = world(1);
  const a = T.grantSitting(st, "moment", "guide:S01", T0); assert.ok(a.ok); assert.equal(st.sitting.source, "moment"); assert.equal(st.moments["guide:S01"], T0);
  assert.ok(T.grantSitting(st, "moment", "guide:S01", T0 + 1).again, "the same moment pays once");
  const b = T.grantSitting(st, "moment", "guide:S02", T0 + 2); assert.ok(b.ok && b.queued && !b.lost, "earned while one is held: given, and it waits"); assert.equal(st.sitting.key, "guide:S01", "the held one stays");
  assert.deepEqual(st.owed, [{ key: "guide:S02", at: T0 + 2, source: "moment" }]); assert.equal(st.moments["guide:S02"], T0 + 2, "its key is in the ledger when it is earned");
  st.sitting = null; assert.ok(T.grantSitting(st, "moment", "guide:S02", T0 + 3).again, "the ledger pays each key once, queued or not");
  assert.deepEqual(money(st), [0, 0, 0], "a sitting costs and pays no material");
  const d = world(1); assert.ok(T.devGrantSitting(d, T0).ok); assert.deepEqual(d.moments, {}, "the developer's sitting leaves the ledger alone"); assert.ok(!T.devGrantSitting(d, T0).ok);
});

test("the sittings a species has earned (the Library's shelf row): its paid sealed chapter, its paid guide and its own deep lines count (a line's founders of this species); another species' keys do not; at most 9 on the shelf", () => {
  const st = world(2); assert.equal(T.sittingsOf(st, "S01"), 0, "nothing paid");
  assert.ok(T.grantSitting(st, "moment", T.momentKey.sealed("S01", "face"), T0).ok); assert.ok(T.grantSitting(st, "moment", T.momentKey.guide("S01"), T0 + 1).ok);
  assert.deepEqual(Object.keys(st.moments), ["sealed:S01:face", "guide:S01"], "the ledger's keys, as the moments earned name them"); assert.equal(T.sittingsOf(st, "S01"), 2);
  const [a, b] = st.mibis; assert.equal(T.momentKey.line([b.id, a.id]), `line:${a.id}+${b.id}`, "a line's key: its founders in id order"); assert.equal(T.lineKey(st, a), "line:" + a.id, "a founder's own line");
  for (const k of [T.momentKey.line([a.id, b.id]), "sealed:S02:face", "guide:S02"]) assert.ok(T.grantSitting(st, "moment", k, T0 + 2).ok);
  assert.equal(T.sittingsOf(st, "S01"), 3, "the Loika's deep line is the Loika's"); assert.equal(T.sittingsOf(st, "S02"), 2, "the Untuva's sealed chapter and guide"); assert.equal(T.sittingsOf(st, "S03"), 0, "a species with none paid");
  const only = world(1); only.moments = { "line:1+2": T0, "guide:S02": T0, "sealed:S02:face": T0 }; assert.equal(T.sittingsOf(only, "S01"), 0, "a line whose founders are not all in the save names no species; another species' keys count 0");
  S.seedAdults(only, "S02", 3, 1, settings); only.moments[T.momentKey.line([only.mibis.at(-1).id])] = T0; assert.equal(T.sittingsOf(only, "S02"), 3); assert.equal(T.sittingsOf(only, "S01"), 0, "the Untuva's line is not the Loika's");
});

test("the research moments: a sealed chapter read, then the guide filled with the sealed chapter's looks, then a deep line; each found when true and paid once", () => {
  const id = ["S02", "S09", "S11", "S15", "S16"].find((s) => frameOf(s).chapters.some((c) => c.sealed)), fr = frameOf(id), sealed = fr.chapters.find((c) => c.sealed);
  const st = world(1); st.doorAt = T0; st.knownIds.push(id);
  assert.deepEqual(T.collectMoments(st, settings, T0), [], "nothing earned yet");
  for (const ch of fr.chapters) for (const t of ch.traits) if (ch !== sealed) S.guideAdd(st, id, t.id, L.possibleLooks(fr, t));
  assert.ok(!L.fieldGuide(st, id, settings).complete, "the guide is not complete while the sealed chapter's looks are unseen"); assert.deepEqual(T.collectMoments(st, settings, T0), []);
  st.readOnce[id] = [sealed.id]; assert.deepEqual(T.collectMoments(st, settings, T0).map((x) => [x.key, x.ok]), [["sealed:" + id + ":" + sealed.id, true]], "the sealed chapter's own moment");
  st.sitting = null; for (const t of sealed.traits) S.guideAdd(st, id, t.id, L.possibleLooks(fr, t));
  assert.deepEqual(T.collectMoments(st, settings, T0 + 1).map((x) => [x.key, x.ok]), [["guide:" + id, true]], "the guide's comes after"); assert.deepEqual(T.collectMoments(st, settings, T0 + 2), [], "paid once");
  assert.deepEqual(T.momentsEarned(st, settings).map((m) => m.kind), ["sealed", "guide"], "in that order");
  // a deep line: four crosses on the longest path of a mibi's recorded tree
  const s3 = world(1), chain = []; s3.doorAt = T0; for (let i = 0; i < T.DEEP_LINE + 1; i++) chain.push({ id: 100 + i, name: "m" + i, species: "S01", parents: i === 0 ? null : [{ id: 100 + i - 1 }, { id: 9 }], genome: {}, read: [] });
  s3.mibis.push(...chain); assert.equal(T.lineDepth(s3, chain[T.DEEP_LINE]), T.DEEP_LINE); assert.equal(T.lineDepth(s3, chain[T.DEEP_LINE - 1]), T.DEEP_LINE - 1);
  const r3 = T.collectMoments(s3, settings, T0); assert.deepEqual(r3.filter((x) => x.kind === "line").map((x) => x.mibi), [chain[T.DEEP_LINE].id]);
  chain[T.DEEP_LINE - 1].released = true; assert.equal(T.lineDepth(s3, chain[T.DEEP_LINE]), T.DEEP_LINE, "released ancestors count");
  assert.equal(T.lineDepth(s3, { id: 1, parents: [{ id: 1 }] }), 1, "a loop in a recorded tree ends");
});


test("the welcome sitting: at the first dock at which a mibi comes home from a walk; the bench alone never gives it; one per player; it waits for the slot and is never lost", () => {
  const st = world(1), m = st.mibis[0];
  T.recordHabit(st, m, "calm"); assert.ok(T.checkWelcome(st, T0, []).early, "a watched habit at the bench: no welcome"); assert.ok(!st.welcomeGiven);
  const r = T.dock(st, sv([{ id: m.id, outings: 1, habitsDone: ["calm"] }], 4, [{ v: 1, n: 1, partner: m.id, places: ["wood"], carried: [m.id] }]), settings, T0); assert.ok(r.welcome.ok && !r.welcome.queued); assert.equal(st.sitting.source, "welcome"); assert.ok(st.welcomeGiven);
  const sv2 = sv([{ id: m.id, outings: 2 }], 5); T.dock(st, sv2, settings, T0 + 1); assert.ok(T.dock(st, sv2, settings, T0 + 2).welcome.again, "one per player");
  // a walk home with no habit recorded still gives it: the dock is the trigger
  const w = world(1), wm = w.mibis[0]; assert.ok(T.dock(w, sv([{ id: wm.id, outings: 1 }]), settings, T0).welcome.ok);
  // a sitting held: the welcome waits, and comes when the slot is free
  const h = world(1), hm = h.mibis[0]; walked(h, hm); T.devGrantSitting(h, T0);
  const r2 = T.dock(h, sv([{ id: hm.id, outings: 1 }]), settings, T0); assert.ok(r2.welcome.ok && r2.welcome.queued && r2.welcome.position === 1 && h.welcomeGiven && h.owed.length === 1 && h.owed[0].source === "welcome", "earned while one is held: it joins the queue");
  assert.equal(T.beginSitting(h, hm, "calm", "wood", settings, T0 + 5).next, true, "the slot is free: the waiting welcome is held"); assert.ok(h.welcomeGiven && !h.owed.length); assert.equal(h.sitting.source, "welcome");
  assert.ok(T.checkWelcome(h, T0 + 6, [hm.id]).again, "once per player, queued or held");
  const rel = world(1); rel.mibis[0].released = true; assert.ok(T.checkWelcome(rel, T0, [rel.mibis[0].id]).early, "a released mibi does not count");
});

test("the welcome sitting: a walk home read while docked (the save changed, no Dock key) gives the welcome once; a held sitting makes it wait", () => {
  const st = world(1), m = st.mibis[0];
  assert.ok(T.dock(st, sv([{ id: m.id, outings: 0 }]), settings, T0).welcome.early);
  const back = sv([{ id: m.id, outings: 1, habitsDone: ["calm"] }], 4, [{ v: 1, n: 1, partner: m.id, places: ["wood"], carried: [m.id] }]);
  const r = T.mergeHome(st, back, T0 + 1); assert.deepEqual(r.home, [m.id]); assert.ok(r.welcome.ok); assert.equal(st.sitting.source, "welcome"); assert.ok(st.welcomeGiven);
  const r2 = T.mergeHome(st, back, T0 + 2); assert.deepEqual(r2.home, []); assert.equal(r2.welcome, null);
  const h = world(1); T.devGrantSitting(h); T.dock(h, sv([{ id: h.mibis[0].id }]), settings, T0); const w = T.mergeHome(h, sv([{ id: h.mibis[0].id, outings: 1 }]), T0 + 1).welcome; assert.ok(w.ok && w.queued && h.welcomeGiven && h.owed.length === 1);
});

test("the offer and its refusals: no sitting, a mibi with no expedition yet, a pose it has not done, a place it has not been, one sitting each", () => {
  const st = world(2), [b, a] = st.mibis; walked(st, a);   // a is the saddle Loika: her calm has a picture in her marking
  assert.match(T.beginSitting(st, a, "calm", "wood", settings, T0).msg, /no sitting held/); T.devGrantSitting(st, T0);
  assert.match(T.beginSitting(st, b, "calm", "meadow", settings, T0).msg, /no pose seen yet/, "no habit seen");
  assert.match(T.beginSitting(st, a, "sniff", "wood", settings, T0).msg, /pick a pose/); assert.match(T.beginSitting(st, a, "calm", "cave", settings, T0).msg, /pick a place/);
  assert.match(T.beginSitting(st, null, "calm", "wood", settings, T0).msg, /pick a mibi/);
  const o = T.offer(st, a); assert.deepEqual([o.held, o.poses, o.places, o.block], [true, ["calm"], ["meadow", "wood"], ""]); assert.match(T.offer(st, b).block, /no pose seen yet/);
  assert.ok(st.sitting, "a refusal keeps the sitting"); assert.deepEqual(money(st), [0, 0, 0]);
  assert.ok(T.beginSitting(st, a, "calm", "wood", settings, T0).ok);
  T.devGrantSitting(st, T0); assert.match(T.beginSitting(st, a, "calm", "wood", settings, T0).msg, /one sitting each, ever/); assert.ok(T.offer(st, a).portrayed);
});

test("begin: the frame leaves the slot, the crate goes to the bay, the mibi is marked, nothing is spent; a juvenile may sit; a second sitting may begin while a crate waits", () => {
  const st = world(2), m = walked(st, st.mibis[0]); m.born = st.turn;   // a juvenile
  assert.equal(S.mibiStage(st, m), "juvenile"); T.devGrantSitting(st, T0);
  const r = T.beginSitting(st, m, "calm", "wood", settings, T0); assert.ok(r.ok); assert.deepEqual(Object.keys(r), ["ok", "crate", "wait", "next"], "begin returns { ok, crate, wait, next }"); assert.equal(r.next, false, "nothing waited in the queue"); assert.equal(st.sitting, null); assert.equal(m.portrait.stage, S.mibiStage(st, m, settings), "the stage it sat at"); assert.equal(st.sittingCrates.length, 1);
  assert.deepEqual({ ...st.sittingCrates[0] }, { id: "sit1", mibiId: m.id, pose: "calm", place: "wood", start: T0, source: "dev", painted: false, opened: false });
  assert.deepEqual({ ...m.portrait }, { state: "painting", pose: "calm", place: "wood", crate: "sit1", start: T0, stage: "juvenile" }); assert.deepEqual(money(st), [0, 0, 0]);
  const n = walked(st, st.mibis[1], "shake-dry", "pond"); T.devGrantSitting(st, T0 + 1); assert.ok(T.beginSitting(st, n, "shake-dry", "pond", settings, T0 + 1).ok); assert.equal(st.sittingCrates.length, 2, "two crates wait");
});

test("the crate: the lamp fills with the start and the rule; in the first build the wait alone binds; ready at the later of the wait and the landing; the bay lamp goes amber", () => {
  const st = world(1), m = walked(st, st.mibis[0]); st.crateN = 1; T.devGrantSitting(st, T0); const c = T.beginSitting(st, m, "calm", "wood", settings, T0).crate, sv = { bay: [] };
  const at = (ms, s = settings) => T.crateState(c, s, T0 + ms);
  assert.equal(T.crateLamp(c, settings, T0), 0); assert.equal(T.crateLamp(c, settings, T0 + 1.5 * H), 0.5); assert.equal(at(H), "filling");
  assert.equal(T.openSittingCrate(st, c.id, settings, T0 + H).msg, "the crate is still filling");
  assert.equal(at(3 * H), "ready", "no portrait is painted in the first build: the wait alone binds"); assert.equal(T.crateLamp(c, settings, T0 + 3 * H), 1);
  // the rule is the developer's: a minute, or now, recomputed from the same start
  assert.equal(at(61000, { ...settings, sittingWait: "minute" }), "ready"); assert.equal(at(59000, { ...settings, sittingWait: "minute" }), "filling"); assert.equal(at(0, { ...settings, sittingWait: "now" }), "ready");
  assert.equal(T.sittingWaitMs(settings), 3 * H); assert.equal(T.sittingWaitMs({}), 3 * H, "three hours without a setting");
  // the first crate of a world (sit1) waits 15 minutes under the default setting; the developer's rules keep their meaning for it; the second is the setting's
  const st1 = world(1), m1 = walked(st1, st1.mibis[0]); T.devGrantSitting(st1, T0); const f = T.beginSitting(st1, m1, "calm", "wood", settings, T0); assert.equal(f.crate.id, "sit1"); assert.equal(f.wait, 15 * 60000);
  assert.equal(T.crateState(f.crate, settings, T0 + 14 * 60000), "filling"); assert.equal(T.crateState(f.crate, settings, T0 + 15 * 60000), "ready"); assert.equal(T.crateLamp(f.crate, settings, T0 + 7.5 * 60000), 0.5);
  assert.equal(T.crateState(f.crate, { ...settings, sittingWait: "minute" }, T0 + 59000), "filling"); assert.equal(T.crateState(f.crate, { ...settings, sittingWait: "now" }, T0), "ready");
  assert.equal(T.crateState(c, settings, T0 + 16 * 60000), "filling", "the later crate still waits the setting's three hours");
});

test("a painted portrait is a second wait: with the wait over and the painting not landed the lamp holds just short of full and says nothing; waiting for a signal only when the Caddy is unreachable", () => {
  const st = world(1), m = walked(st, st.mibis[0]); st.crateN = 1; T.devGrantSitting(st, T0); const c = T.beginSitting(st, m, "calm", "wood", settings, T0).crate;
  const painting = { ...settings, paintPortraits: true };
  assert.equal(T.crateState(c, painting, T0 + 3 * H), "painting"); assert.equal(T.crateLamp(c, painting, T0 + 3 * H), T.LAMP_SHORT); assert.ok(T.LAMP_SHORT < 1 && T.LAMP_SHORT > 0.9);
  assert.equal(T.crateLamp(c, painting, T0 + 100 * H), T.LAMP_SHORT, "a late painting only makes the crate later"); assert.match(T.openSittingCrate(st, c.id, painting, T0 + 4 * H).msg, /still filling/);
  assert.ok(T.crateLamp(c, painting, T0 + 1 * H) < T.LAMP_SHORT, "the lamp fills as before");
  assert.equal(T.crateState(c, { ...painting, caddyReachable: false }, T0 + 3 * H), "waiting for a signal", "the Caddy is unreachable"); assert.equal(T.crateState(c, { ...settings, painter: "off" }, T0 + 3 * H), "waiting for a signal", "the developer's painter is off");
  assert.equal(T.crateState(c, { ...settings, caddyReachable: false }, T0 + 1 * H), "filling", "it says nothing while it is still filling");
  assert.ok(T.landPortrait(st, c.id).ok); assert.ok(T.landPortrait(st, c.id).again); assert.ok(!T.landPortrait(st, "nope").ok);
  assert.equal(T.crateState(c, painting, T0 + 1 * H), "filling", "landed early, still not before its time"); assert.equal(T.crateState(c, painting, T0 + 3 * H), "ready"); assert.equal(T.crateLamp(c, painting, T0 + 3 * H), 1);
});

test("open the crate: the portrait is delivered, the crate leaves the bay, the mibi may not sit again, and a walk crate and a sitting crate share the lamp", () => {
  const st = world(1), m = walked(st, st.mibis[0]); T.devGrantSitting(st, T0); const c = T.beginSitting(st, m, "calm", "wood", settings, T0).crate;
  st.dock = { docked: true, at: T0 }; const sv = { bay: [{ id: "x1", n: 1, turn: 3, pods: [] }] }; st.bayHeld = sv.bay.slice();   // crossed at the dock
  const r = T.openSittingCrate(st, c.id, settings, T0 + 4 * H); assert.ok(r.ok); assert.equal(r.ribbon, m.name + "'s portrait"); assert.equal(m.portrait.state, "delivered"); assert.equal(m.portrait.at, T0 + 4 * H);
  assert.deepEqual(st.sittingCrates, []);
  assert.match(T.openSittingCrate(st, c.id, settings, T0 + 4 * H).msg, /no such crate/);
  T.devGrantSitting(st, T0); assert.match(T.beginSitting(st, m, "calm", "wood", settings, T0).msg, /one sitting each/);
});

test("a portrayed mibi may be returned to the wild; its portrait stays in the book and it keeps its place as the face", () => {
  const st = world(2), m = walked(st, st.mibis[0]);   // two: the last mibi at home stays (the put-away rules)
  T.devGrantSitting(st, T0); const c = T.beginSitting(st, m, "calm", "wood", settings, T0).crate; T.openSittingCrate(st, c.id, settings, T0 + 4 * H);
  assert.ok(L.makeFace(st, m).ok); const s0 = st.s, r = S.returnMibi(st, { with: null }, m, settings);
  assert.ok(r.ok); assert.equal(st.s, s0, "a release pays nothing"); assert.ok(m.released); assert.equal(m.portrait.state, "delivered", "released, the portrait stays"); assert.equal(L.faceOf(st, "S01"), m.id);
});

test("an older save loads: the sitting's fields default; a mibi has no habits, no walks and no portrait yet", () => {
  const st = { ...S.freshSt("w1", 3, T0) }; delete st.sittingCrates; delete st.face; delete st.moments; st.mibis = [{ id: 1, name: "Old", sp: 0, species: "S01", from: { g: "meadow" } }];
  S.normalize(st); assert.deepEqual([st.sittingCrates, st.face, st.moments], [[], { room: 0 }, {}]); assert.deepEqual([st.mibis[0].habits, st.mibis[0].walked, st.mibis[0].portrait], [[], [], null]);
});

test("a deep line pays once: siblings at depth four, and every later child of the line, earn one moment between them", () => {
  const st = world(1), mk = (id, parents) => ({ id, name: "m" + id, species: "S01", parents, genome: {}, read: [] }); st.doorAt = T0;
  st.mibis.push(mk(201, null), mk(202, null));   // the two founders of the line
  let prev = [{ id: 201 }, { id: 202 }]; const gens = [];
  for (let g = 1; g <= T.DEEP_LINE - 1; g++) { const m = mk(210 + g, prev); st.mibis.push(m); gens.push(m); prev = [{ id: m.id }, { id: 202 }]; }
  const sib1 = mk(230, prev), sib2 = mk(231, prev); st.mibis.push(sib1, sib2);
  assert.equal(T.lineDepth(st, sib1), T.DEEP_LINE); assert.equal(T.lineKey(st, sib1), T.lineKey(st, sib2), "siblings share the line");
  assert.equal(T.momentsEarned(st, settings).filter((m) => m.kind === "line").length, 1, "one moment between the siblings");
  assert.equal(T.collectMoments(st, settings, T0).filter((r) => r.kind === "line" && r.ok).length, 1); st.sitting = null;
  const later = mk(240, [{ id: 230 }, { id: 202 }]); st.mibis.push(later); assert.equal(T.lineDepth(st, later), T.DEEP_LINE + 1);
  assert.deepEqual(T.collectMoments(st, settings, T0 + 1), [], "a later, deeper child of the same line earns nothing more");
  const other = mk(250, null), other2 = mk(251, null); st.mibis.push(other, other2); let p2 = [{ id: 250 }, { id: 251 }];
  for (let g = 0; g < T.DEEP_LINE; g++) { const m = mk(260 + g, p2); st.mibis.push(m); p2 = [{ id: m.id }, { id: 251 }]; }
  assert.equal(T.collectMoments(st, settings, T0 + 2).filter((r) => r.kind === "line" && r.ok).length, 1, "another line, its own moment");
});

test("an act that earns two moments at once with one held: both are given, queued in earned order (the sealed chapter, then the guide)", () => {
  const id = "S02", fr = frameOf(id), sealed = fr.chapters.find((c) => c.sealed), st = S.freshSt("w1", 3, T0); S.normalize(st); st.doorAt = T0;
  const x = S.seedAdults(st, id, 11, 1, settings).mibis[0]; st.moments = {}; T.devGrantSitting(st, T0);
  for (const ch of fr.chapters) for (const t of ch.traits) S.guideAdd(st, id, t.id, L.possibleLooks(fr, t));
  for (const [t, ls] of chapterLooks(fr, sealed, x.genome)) st.guide[id][t] = st.guide[id][t].filter((l) => !ls.includes(l));
  assert.ok(!L.fieldGuide(st, id, settings).complete, "the guide lacks what the sealed chapter shows");
  st.readOnce[id] = [sealed.id]; for (const [t, ls] of chapterLooks(fr, sealed, x.genome)) S.guideAdd(st, id, t, ls);
  const r = T.collectMoments(st, settings, T0 + 1).filter((m) => m.key.endsWith(sealed.id) || m.key === "guide:" + id);
  assert.deepEqual(r.map((m) => [m.kind, m.ok, !!m.queued]), [["sealed", true, true], ["guide", true, true]], "none lost");
  assert.deepEqual(st.owed.map((o) => o.key), ["sealed:" + id + ":" + sealed.id, "guide:" + id], "the sealed chapter first, then the guide");
});

test("a painted portrait is never 'waiting for a signal', and a released mibi cannot sit", () => {
  const st = world(1), m = walked(st, st.mibis[0]); T.devGrantSitting(st, T0); const c = T.beginSitting(st, m, "calm", "wood", { ...settings, paintPortraits: true }, T0).crate;
  const offline = { ...settings, paintPortraits: true, caddyReachable: false };
  assert.equal(T.crateState(c, offline, T0 + 3 * H), "waiting for a signal", "not painted, Caddy unreachable");
  T.landPortrait(st, c.id); assert.equal(T.crateState(c, offline, T0 + 3 * H), "ready", "painted: the Caddy no longer matters"); assert.equal(T.crateLamp(c, offline, T0 + 3 * H), 1);
  const g = world(1), r = walked(g, g.mibis[0]); r.released = true; T.devGrantSitting(g, T0); assert.equal(T.portraitBlock(g, r), "back in the wild"); assert.ok(!T.beginSitting(g, r, "calm", "wood", settings, T0).ok);
});

// X21 behind a shut door: until the sitting's door opens no moment is paid and none is lost; when it opens, every moment earned is owed and given one at a time.
const sealedSpecies = () => { const id = ["S02", "S09", "S11", "S15", "S16"].find((s) => frameOf(s).chapters.some((c) => c.sealed)); return { id, fr: frameOf(id), sealed: frameOf(id).chapters.find((c) => c.sealed) }; };
const earnBoth = (st) => { const { id, fr, sealed } = sealedSpecies(); st.knownIds.push(id); st.readOnce[id] = [sealed.id]; for (const ch of fr.chapters) for (const t of ch.traits) S.guideAdd(st, id, t.id, L.possibleLooks(fr, t)); return ["sealed:" + id + ":" + sealed.id, "guide:" + id]; };
test("X21 behind a shut door: nothing paid, nothing lost; the door opens: owed in earned order, given one at a time after the welcome", () => {
  const st = world(2), [a, b] = st.mibis; walked(st, a); walked(st, b);
  assert.equal(st.doorAt, null, "a fresh save: the door is shut"); assert.deepEqual(st.owed, []);
  assert.ok(T.checkWelcome(st, T0, [a.id]).ok); assert.equal(st.sitting.source, "welcome");
  const keys = earnBoth(st);
  assert.deepEqual(T.collectMoments(st, settings, T0), [], "behind the shut door nothing is paid");
  assert.ok(!Object.keys(st.moments).some((k) => /^(sealed|guide):/.test(k)), "and nothing enters the ledger");
  T.openSittingDoor(st, settings, T0 + 1);
  assert.deepEqual(st.owed.map((o) => o.key), T.momentsEarned(st, settings).map((m) => m.key)); assert.deepEqual(st.owed.map((o) => o.key), keys, "sealed, then guide");
  for (const k of keys) assert.equal(st.moments[k], T0 + 1); assert.equal(st.sitting.source, "welcome", "the welcome stays held");
  const once = JSON.stringify(st); assert.ok(T.openSittingDoor(st, settings, T0 + 2).again); assert.equal(JSON.stringify(st), once, "a second open changes nothing");
  const r1 = T.beginSitting(st, a, "calm", "wood", settings, T0 + 3); assert.ok(r1.ok && r1.next); assert.equal(st.sitting.key, keys[0]); assert.equal(st.owed.length, 1);
  const r2 = T.beginSitting(st, b, "calm", "wood", settings, T0 + 4); assert.ok(r2.ok && r2.next); assert.equal(st.sitting.key, keys[1]); assert.deepEqual(st.owed, []);
  assert.deepEqual(T.collectMoments(st, settings, T0 + 5), [], "paid once");
});

test("X21 a waiting welcome takes its place in the one queue by when it came due; after the door a moment earned while one is held waits", () => {
  const h = world(1), m = h.mibis[0]; walked(h, m); earnBoth(h); T.devGrantSitting(h, T0);
  assert.equal(T.openSittingDoor(h, settings, T0).ok, false, "a sitting is held: nothing given yet"); assert.equal(h.owed.length, 2);
  assert.ok(T.checkWelcome(h, T0 + 1, [m.id]).queued && h.welcomeGiven);
  assert.deepEqual(h.owed.map((o) => o.source), ["moment", "moment", "welcome"], "it came due after the moments were earned: it waits behind them");
  const r = T.beginSitting(h, m, "calm", "wood", settings, T0 + 2); assert.equal(r.next, true); assert.equal(h.sitting.source, "moment"); assert.equal(h.owed.length, 2);
  const e = world(1), em = e.mibis[0]; walked(e, em); T.devGrantSitting(e, T0); assert.ok(T.checkWelcome(e, T0 + 1, [em.id]).queued); earnBoth(e);
  T.openSittingDoor(e, settings, T0 + 2); assert.deepEqual(e.owed.map((o) => o.source), ["welcome", "moment", "moment"], "the welcome came due first: it comes first");
  assert.equal(T.beginSitting(e, em, "calm", "wood", settings, T0 + 3).next, true); assert.equal(e.sitting.source, "welcome");
  const s = world(1); T.openSittingDoor(s, settings, T0); assert.deepEqual(s.owed, []); T.devGrantSitting(s, T0);
  const chain = []; for (let i = 0; i < T.DEEP_LINE + 1; i++) chain.push({ id: 100 + i, name: "m" + i, species: "S01", parents: i === 0 ? null : [{ id: 100 + i - 1 }, { id: 9 }], genome: {}, read: [] });
  s.mibis.push(...chain);
  const line = T.collectMoments(s, settings, T0 + 1).find((x) => x.kind === "line"); assert.ok(line && line.ok && line.queued, "a new deep line while one is held waits"); assert.equal(s.owed.length, 1); assert.equal(s.owed[0].key, line.key);
});

test("sittings are never lost: two earned while one is held, three begins bring all three in the order earned, each key paid once", () => {
  const st = world(3), [a, b, c] = st.mibis; for (const m of [a, b, c]) walked(st, m);
  assert.ok(T.grantSitting(st, "moment", "m:1", T0).ok);
  const x = T.grantSitting(st, "moment", "m:2", T0 + 1), y = T.grantSitting(st, "moment", "m:3", T0 + 2); assert.ok(x.ok && y.ok && x.queued && y.queued); assert.deepEqual([x.position, y.position], [1, 2]);
  assert.deepEqual(Object.keys(st.moments).sort(), ["m:1", "m:2", "m:3"]); assert.ok(T.grantSitting(st, "moment", "m:2", T0 + 3).again && T.grantSitting(st, "moment", "m:3", T0 + 3).again);
  const got = [];
  for (const [i, m] of [a, b, c].entries()) { got.push(st.sitting.key); const r = T.beginSitting(st, m, "calm", "wood", settings, T0 + 10 + i); assert.ok(r.ok); }
  assert.deepEqual(got, ["m:1", "m:2", "m:3"], "in the order earned"); assert.equal(st.sitting, null); assert.deepEqual(st.owed, []);
  assert.deepEqual(st.sittingCrates.map((k) => k.source), ["moment", "moment", "moment"]);
  assert.ok(T.grantSitting(st, "moment", "m:1", T0 + 20).again, "nothing pays twice");
});

test("the queue comes forward oldest first by when each was earned, the welcome by when it came due, each with its own source", () => {
  const st = world(3), [a, b, c] = st.mibis; for (const m of [a, b, c]) walked(st, m);
  T.devGrantSitting(st, T0);
  T.grantSitting(st, "moment", "m:late", T0 + 30); assert.ok(T.checkWelcome(st, T0 + 20, [a.id]).queued); T.grantSitting(st, "moment", "m:early", T0 + 10);
  assert.deepEqual(st.owed.map((o) => o.key || o.source), ["m:early", "welcome", "m:late"], "by the time earned");
  const order = []; for (const [i, m] of [a, b, c, a].entries()) { const r = T.beginSitting(st, m, "calm", "wood", settings, T0 + 40 + i); if (r.ok) order.push(st.sitting && (st.sitting.key || st.sitting.source)); }
  assert.deepEqual(order, ["m:early", "welcome", "m:late"], "each comes into the slot at once, the last begin leaves it empty");
});

test("the queue is kept in the save: it survives a save and load and an older save's waiting welcome joins it first; nothing expires or is trimmed", () => {
  const st = world(1); T.devGrantSitting(st, T0); T.grantSitting(st, "moment", "m:1", T0 + 1); T.grantSitting(st, "moment", "m:2", T0 + 2);
  for (let i = 0; i < 40; i++) T.grantSitting(st, "moment", "n:" + i, T0 + 3 + i);
  const back = JSON.parse(JSON.stringify(st)); S.normalize(back); assert.deepEqual(back.owed, st.owed); assert.equal(back.owed.length, 42, "never trimmed");
  assert.deepEqual(back.owed[0], { key: "m:1", at: T0 + 1, source: "moment" }, "the save's shape: { key, at, source }");
  const far = T0 + 400 * 24 * H; assert.equal(back.owed.length, 42, "never expires"); assert.ok(T.grantSitting(back, "moment", "m:1", far).again);
  const old = world(1); old.owed = [{ key: "g:1", at: T0 }]; old.welcomePending = true; old.sitting = { source: "dev", key: null, at: T0 }; S.normalize(old);
  assert.deepEqual(old.owed.map((o) => o.source), ["welcome", "moment"], "an older save: the waiting welcome comes first, as it did"); assert.ok(old.welcomeGiven && !("welcomePending" in old));
  const t = T.beginSitting(old, old.mibis[0], "calm", "wood", settings, T0 + 1); assert.equal(t.ok, false, "a mibi with no pose or place cannot sit; nothing moved"); assert.equal(old.owed.length, 2);
});

test("the offer: every pose she has seen, in the marked picture where one is placed and the plain picture where none is", () => {
  const st = world(2), [spotted, saddle] = st.mibis;
  for (const m of [spotted, saddle]) { walked(st, m); T.recordHabit(st, m, "shake-dry"); }
  assert.deepEqual(T.offer(st, saddle).poses, ["shake-dry", "calm"], "the saddle has marked shake and calm pictures");
  assert.deepEqual(T.offer(st, spotted).poses, ["shake-dry", "calm"], "no marked pose picture for the spotted: the plain ones carry both");
  const k = world(0); S.seedAdults(k, "S03", 3, 4, settings);
  for (const m of k.mibis) { T.recordHabit(k, m, "dig"); T.recordHabit(k, m, "glow"); T.recordWalk(k, m, "wood"); }
  const lay = (m) => (coatOf("S03", ownLooks(frameOf("S03"), m)) ?? "").split("+")[1] ?? "plain";
  for (const m of k.mibis) assert.equal(T.offer(k, m).poses.join(), "dig,glow", "a Tuikis keeps her habit poses in every marking: " + lay(m));
});
test("the stand is offered only when no pose she has seen has a picture; a marked mibi sits in a pose she has seen", () => {
  const st = world(2), [spotted, saddle] = st.mibis; walked(st, spotted); T.devGrantSitting(st, T0);
  assert.deepEqual(T.offer(st, spotted).poses, ["calm"], "the plain calm picture where no marked one is placed");
  walked(st, saddle);
  const no = T.beginSitting(st, saddle, "stand", "wood", settings, T0);
  assert.match(no.msg, /pick a pose/, "every Loika here has a picture of a pose she has seen, so no stand");
  assert.equal(T.beginSitting(st, spotted, "calm", "wood", settings, T0).ok, true); assert.equal(spotted.portrait.pose, "calm");
});

test("the dock line for the first expedition home is said when the welcome sitting is earned, and never at the next dock", () => {
  const cargo = JSON.parse(readFileSync(new URL("../../ui/specs/station/cargo.json", import.meta.url), "utf8"));
  const st = world(1), mibi = st.mibis[0], docked = sv([{ id: mibi.id, outings: 1 }]);
  const first = T.dock(st, docked, settings, T0), line = T.firstHomeWords(st, first.welcome, first.home || [], cargo);
  assert.equal(line, S.cap(mibi.name) + " earned her first sitting");
  const next = T.dock(st, docked, settings, T0 + 1);
  assert.equal(T.firstHomeWords(st, next.welcome, next.home || [], cargo), null, "the second homecoming says nothing");
});
