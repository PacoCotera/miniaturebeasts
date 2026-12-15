// The rules fixes (the game designer's brief): bred buds keep their unread chapters, sealed founders, ... Each section is a fix with its tests.   node --test prototypes/station/tests/
// PRE-LANGUAGE FIXTURE (release 21a): these rules are frame-independent, but their cases are the S01, S02 and S03 chapters of the form frames (versions 2 to 6, kept on disk beside the language frames), with their sealed chapters; the game itself loads the version 8 frames (frames-twenty.test.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf, podGenome, forecast as crossForecast } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import "./fixtures/place-poses.mjs";
S.useNameList("en-short-1");   // these tests show the archived English names (T-20261027-322): they pin that list; names.test.mjs proves the current one

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))).filter((f) => !f.species.draft));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided" };
const lcg = (seed) => { let x = seed >>> 0; return () => { x = (Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; return (x >>> 8) / 16777216; }; };
const MIN = 60000, T0 = 1000;
const rich = (st) => { st.e = 99; st.d = 99; st.s = 99; return st; };
const fresh = () => { const st = S.freshSt("w1", 3, T0); S.normalize(st); return rich(st); };
// a pod of the species, identified, with its read chapters
function podOf(st, id, read = [], gs = 5) { S.seedPodFromGenome(st, podGenome(frameOf(id), gs), settings, T0); const p = st.tray[st.tray.length - 1]; S.skipIdentify(st, p); p.read = [...read]; return p; }
const chapters = (id) => frameOf(id).chapters.map((c) => c.id);
const known = (st, id, s, now) => chapters(id).filter((c) => S.budChapterKnown(st, c, s, now));

// ---- 1. bred buds keep their unread chapters ----
test("B1 a founder clears its unread chapters at (k + 1) / (n + 1) of the wait; the first bud at 75, 150 and 225 s; at the hatch it is read in full", () => {
  const st = fresh(); st.firstMibi = false; const p = podOf(st, "S01", ["coat"]);
  assert.equal(S.grow(st, p, {}, settings, T0).ok, true); assert.equal(st.bud.minutes, 20);
  const [coat, face, movement, stamina] = chapters("S01"); assert.deepEqual([coat, face, movement, stamina].length, 4);
  for (const [ch, at] of [[face, 5], [movement, 10], [stamina, 15]]) { assert.equal(S.budChapterKnown(st, ch, settings, T0 + at * MIN - 1), false, ch + " 1 ms before"); assert.equal(S.budChapterKnown(st, ch, settings, T0 + at * MIN), true, ch + " at +" + at); }
  assert.equal(S.budChapterKnown(st, coat, settings, T0), true);
  const o = S.openBud(st, null, settings, T0 + 20 * MIN); assert.deepEqual(o.mibi.read, chapters("S01"), "a founder opens known in every chapter");
  const f = fresh(); const q = podOf(f, "S01", ["coat"]); assert.equal(f.firstMibi, true); S.grow(f, q, {}, settings, T0); assert.equal(f.bud.minutes, 5);
  for (const [ch, ms] of [[face, 75000], [movement, 150000], [stamina, 225000]]) { assert.equal(S.budChapterKnown(f, ch, settings, T0 + ms - 1), false); assert.equal(S.budChapterKnown(f, ch, settings, T0 + ms), true); }
});
function crossed(seedAdultsSeed = 226, rngSeed = 7) {   // the Loika at frame version 4 (T-20261016-200): seed 226 is a pair whose Coat is certain (both hold the same pure colour and pattern)
  const st = fresh(), r = S.seedAdults(st, "S01", seedAdultsSeed, 2, settings), [a, b] = r.mibis, p = S.pairPod(st, { with: null }, a, b, settings, T0, lcg(rngSeed)); assert.equal(p.ok, true, p.msg); const c = S.growPod(st, p.pod, settings, T0);
  assert.equal(c.ok, true, c.why); return st;
}
test("B2 a cross: the chapters the Station could be sure of are known from the start and the rest never, while it grows, at ready and after", () => {
  const st = crossed(), B = st.bud; assert.equal(B.kind, "cross"); assert.deepEqual(B.read, ["coat"], "the pair's firm chapters");
  const [coat, ...rest] = chapters("S01"); assert.equal(S.budChapterKnown(st, coat, settings, T0), true);
  for (const m of [0, 5, 10, 15, 20, 60]) { for (const ch of rest) assert.equal(S.budChapterKnown(st, ch, settings, T0 + m * MIN), false, `${ch} at +${m} min`); assert.deepEqual(known(st, "S01", settings, T0 + m * MIN), ["coat"], `+${m}`); }
  assert.equal(S.budReady(st, settings, T0 + 20 * MIN), true);
  const o = S.openBud(st, null, settings, T0 + 20 * MIN); assert.deepEqual(o.mibi.read, ["coat"]);
});
test("B3 a cross with Hatch now: it hatches at once, the unread chapters still unread, the same read Open gives", () => {
  const st = crossed(); const c = S.instantGrowCost(st, settings, T0 + MIN); assert.equal(c.s, 10, "19 minutes left: 10 Essence");
  const r = S.instantGrow(st, settings, T0 + MIN); assert.equal(r.ok, true); assert.equal(st.bud, null, "the chamber is empty");
  assert.deepEqual(r.mibi.read, ["coat"]);
});
test("B4 a cross with skipBud mid and ready: as B2", () => {
  for (const how of ["mid", "ready"]) { const st = crossed(); S.skipBud(st, settings, how); const now = Date.now() + 5; assert.deepEqual(known(st, "S01", settings, now), ["coat"], how); if (how === "ready") assert.deepEqual(S.openBud(st, null, settings, now).mibi.read, ["coat"]); }
});
test("B5 a cross with nothing known: nothing is ever known and the child is read in nothing", () => {
  const st = crossed(31); st.bud.read = []; for (const m of [0, 10, 20, 60]) assert.deepEqual(known(st, "S01", settings, T0 + m * MIN), [], `+${m}`);
  assert.deepEqual(S.openBud(st, null, settings, T0 + 20 * MIN).mibi.read, []);
});
test("B6 a founder with Hatch now: every chapter is known right after", () => {
  const st = fresh(); st.firstMibi = false; const p = podOf(st, "S01", ["coat"]); S.grow(st, p, {}, settings, T0); const r = S.instantGrow(st, settings, T0 + MIN); assert.equal(r.ok, true);
  assert.deepEqual(r.mibi.read, chapters("S01"));
});

// ---- 6. sealed founders ----
test("a founder of a species with a sealed chapter opens without it while it is shut, and with it when sealedOpen; the Incubator's chapters agree with the hatch", () => {
  const sealed = frameOf("S02").chapters.find((c) => c.sealed); assert.ok(sealed);
  for (const open of [false, true]) {
    const s = { ...settings, sealedOpen: open }, st = fresh(); st.firstMibi = false; const p = podOf(st, "S02", []); S.grow(st, p, {}, s, T0);
    const all = chapters("S02"), want = open ? all : all.filter((c) => c !== sealed.id);
    assert.deepEqual(known(st, "S02", s, T0 + 60 * MIN), want, "sealedOpen " + open + ": the chapters the bud shows known when ready");
    const o = S.openBud(st, null, s, T0 + 60 * MIN); assert.deepEqual(o.mibi.read, want, "the hatch agrees");
  }
});

// ---- 3. names never carry a digit ----
test("N1 the first two names are Dot and Moss; a fresh save has no names used", () => {
  const st = S.freshSt("w1", 1, T0); assert.deepEqual(st.namesUsed, []); assert.equal(S.drawName(st), "Dot"); assert.equal(S.drawName(st), "Moss"); assert.deepEqual(st.namesUsed, ["dot", "moss"]);
});
test("N2 no name carries a digit over 5,000 draws; N4 the pool's order: names, heads × tails, head + tail + tail, all unique", () => {
  const st = S.freshSt("w1", 1, T0), pool = { names: ["Dot", "Moss", "Bean"], heads: ["Ka", "Lo", "Mi", "Ne", "Pu", "Ro", "Su", "Te", "Va", "Wi", "Xe", "Yo"], tails: ["ri", "sa", "mo", "vu", "li", "po", "ke", "na", "do", "fi", "gu", "ha"] };
  const seen = new Set(); for (let i = 0; i < 5000; i++) { const n = S.drawName(st, pool); assert.ok(!/\d/.test(n), n); assert.ok([...n].length <= S.NAME_MAX, n); assert.ok(!seen.has(S.nameKey(n)), "unique " + n); seen.add(S.nameKey(n)); }
  const s2 = S.freshSt("w1", 1, T0), p2 = { names: ["A", "B"], heads: ["Ka", "Lo"], tails: ["ri", "sa"] };
  assert.deepEqual(Array.from({ length: 12 }, () => S.drawName(s2, p2)), ["A", "B", "Kari", "Lori", "Kasa", "Losa", "Kariri", "Loriri", "Kasari", "Losari", "Karisa", "Lorisa"]);
});
test("N3 a released name is never redrawn, and a migrated name blocks its look-alike", () => {
  const st = fresh(); S.seedAdults(st, "S01", 3, 2, settings); const [dot] = st.mibis; assert.equal(dot.name, "Dot"); dot.released = true; assert.ok(st.namesUsed.includes("dot"));
  assert.equal(S.drawName(st), "Bean", "Dot and Moss are used, the third name is next"); st.mibis.push({ ...dot, id: 99, name: "Fíg", released: false }); S.normalize(st); assert.ok(st.namesUsed.includes("fig"));
  assert.notEqual(S.drawName(st), "Fig", "FIG blocks Fig");
  const s2 = S.freshSt("w1", 1, T0); s2.mibis.push({ ...dot, id: 5, name: "DOT" }); S.normalize(s2); assert.equal(S.drawName(s2), "Moss", "a migrated DOT blocks Dot");
});
test("nameKey: lowercase, accents and the separators (space, hyphen, ’) gone, the apostrophe folded", () => {
  assert.equal(S.nameKey("Mo-Mo"), "momo"); assert.equal(S.nameKey("Mómo"), "momo"); assert.equal(S.nameKey("Mo Mo"), "momo"); assert.equal(S.nameKey("Œuf"), "oeuf"); assert.equal(S.nameKey("ŒUF"), "oeuf");
  assert.equal(S.nameKey("Mo'Mo"), "momo"); assert.equal(S.nameKey("Mo’Mo"), "momo");
  const st = S.freshSt("w1", 1, T0); st.namesUsed = ["momo"];
  assert.equal(S.drawName(st, { names: ["Mo Mo", "Nib"] }), "Nib", "a used key blocks the pool's look-alike");
});
test("the safety-net name tier gives capitalised names, never 'aa'", () => {
  const g = S.namePool({ names: [], heads: [], tails: [] }); const first = [g.next().value, g.next().value, g.next().value];
  assert.deepEqual(first, ["Aa", "Ba", "Ca"]); assert.ok(first.every((n) => /^[A-Z]/.test(n)));
});
test("N5 a save with digit names: renamed in id order, the references follow, and a second normalize changes nothing", () => {
  const st = fresh(); S.seedAdults(st, "S01", 3, 2, settings); const [a, b] = st.mibis;
  a.name = "Pebble 2"; b.name = "Moss 2"; a.code = "CODEAAAAA"; b.code = "CODEBBBBB";
  const child = { ...a, id: 7, name: "Wren", parents: [{ id: a.id, name: "Pebble 2" }, { id: b.id, name: "Moss 2" }], from: { n: 0, g: "meadow", how: "cross", podId: null, of: ["Pebble 2", "Moss 2"] } }; st.mibis.push(child);
  st.releases.push({ id: a.id, name: "Pebble 2", species: "S01" }); st.guideNotes.S01 = [{ name: "Pebble 2", code: "CODEAAAAA", turn: 1 }, { name: "Other", code: "ZZZ", turn: 1 }];
  delete st.namesUsed; st.log = [];   // an old save: no names used yet
  S.normalize(st); const names = st.mibis.map((m) => m.name); assert.ok(names.every((n) => !/\d/.test(n)), names.join());
  assert.equal(a.name, "Dot", "id order, first of the pool that is free (Dot and Moss are free: their holders were Pebble 2 and Moss 2)"); assert.equal(b.name, "Moss");
  assert.deepEqual(child.parents.map((q) => q.name), [a.name, b.name]); assert.deepEqual(child.from.of, [a.name, b.name]); assert.equal(st.releases[0].name, a.name); assert.equal(st.guideNotes.S01[0].name, a.name); assert.equal(st.guideNotes.S01[1].name, "Other");
  assert.equal(st.log.filter((l) => / · Renamed /.test(l)).length, 2);
  const once = JSON.stringify(st); S.normalize(st); assert.equal(JSON.stringify(st), once, "idempotent");
});
test("N6 the three callers draw as drawName does", () => {
  const st = fresh(); const names = []; for (let i = 0; i < 3; i++) { const p = podOf(st, "S01", chapters("S01")); st.firstMibi = false; S.grow(st, p, {}, settings, T0); names.push(S.openBud(st, null, settings, T0 + 60 * MIN).mibi.name); }
  S.seedAdults(st, "S01", 5, 2, settings); names.push(...st.mibis.map((m) => m.name)); S.seedSiblings(st, "S01", 9, settings); names.push(...st.mibis.slice(2).map((m) => m.name));   // the three hatched ones wait in their capsules
  const ref = S.freshSt("w1", 1, T0); assert.deepEqual(names, names.map(() => S.drawName(ref)), "the same sequence"); assert.equal(new Set(names.map(S.nameKey)).size, names.length);
});

// ---- 4. Data for a habit seen the first time ----
import { watchFrame, habitatShown } from "../src/trickle.mjs";
const sv0 = { with: null, wid: "w1", seed: 7 };
const watchFor = (st, m, ms, s = settings) => { let r, left = ms; while (left > 0) { const dt = Math.min(250, left); r = S.benchWatch(st, sv0, m, dt, s); left -= dt; } return r; };
const bench = () => { const st = fresh(); S.seedAdults(st, "S01", 3, 2, settings); st.d = 0; return st; };
test("T1 a minute records the first unseen habit and pays 1 Data: 59,999 ms nothing, 60,000 pays, the next minute pays for the next habit", () => {
  const st = bench(), [m] = st.mibis, fr = frameOf("S01"); m.habits = []; let r = watchFor(st, m, 59999); assert.equal(r.earned, 0); assert.equal(st.d, 0); assert.deepEqual(m.habits, []);
  r = S.benchWatch(st, sv0, m, 1, settings); assert.equal(r.earned, 1); assert.equal(st.d, 1); assert.deepEqual(m.habits, [fr.habits[0]], "the first unseen, in frame order"); assert.match(st.log.at(-1), new RegExp(`${m.name} is seen shaking herself dry$`)); assert.ok(!st.log.at(-1).includes("is seen:"), "no colon, no key");
  r = watchFor(st, m, 59000); assert.equal(r.earned, 0); assert.equal(st.d, 1); r = watchFor(st, m, 1000); assert.equal(r.earned, 1); assert.equal(st.d, 2); assert.deepEqual(m.habits, [fr.habits[0], fr.habits[2]], "calm is skipped: it is felt in the field");
});
test("T2 a first sighting at home pays once: a habit already seen pays nothing again; a refused habit pays nothing; the dock's recording pays nothing here", () => {
  const st = bench(); S.seedAdults(st, "S01", 4, 2, settings); st.d = 0; const [m] = st.mibis, fr = frameOf("S01"); m.habits = []; const h = fr.habits[0];
  assert.equal(S.seeAtHome(st, m, h).ok, true); assert.equal(st.d, 1); assert.equal(S.seeAtHome(st, m, h).ok, false); assert.equal(st.d, 1);
  assert.equal(S.seeAtHome(st, m, "no-such-habit").ok, false); assert.equal(st.d, 1); assert.equal(S.watchResident(st, m, h, 60000).ok, false); assert.equal(st.d, 1);
  const other = st.mibis[1]; other.habits = []; assert.equal(S.watchResident(st, other, h, 60000).ok, true); assert.equal(st.d, 2, "each mibi is paid for its own first sighting");
  const dock = st.mibis[2]; dock.habits = []; assert.equal(S.recordHabit(st, dock, h).ok, true); assert.equal(st.d, 2, "a habit the Companion saw on a walk is in the walk's yield");
});
test("T3 a released or with-you resident earns nothing; dt is clamped to 250 ms; a minute split over two visits earns; with every habit seen one is earned a day", () => {
  const st = bench(), [a, b] = st.mibis; a.habits = []; b.habits = []; watchFor(st, a, 30000); watchFor(st, b, 1000); assert.equal(st.d, 0); assert.equal(watchFor(st, a, 30000).earned, 1, "30 s and 30 s");
  const s2 = bench(), [c, d] = s2.mibis; d.released = true; assert.equal(watchFor(s2, d, 120000).earned, 0); const sv = { with: c.id }; let e = 0; for (let i = 0; i < 400; i++) e += S.benchWatch(s2, sv, c, 250, settings).earned; assert.equal(e, 0);
  const s3 = bench(), [f] = s3.mibis; f.habits = []; S.benchWatch(s3, sv0, f, 10000, settings); for (let i = 0; i < 238; i++) S.benchWatch(s3, sv0, f, 250, settings); assert.equal(s3.d, 0, "239 steps of 250 ms is under a minute"); assert.equal(S.benchWatch(s3, sv0, f, 250, settings).earned, 1);
  const fr = frameOf("S01"), s4 = bench(), [g] = s4.mibis; g.habits = [...fr.habits]; assert.equal(watchFor(s4, g, 60000).earned, 1, "every habit seen: the day's one watch still pays 1"); assert.equal(watchFor(s4, g, 60000).earned, 0); assert.equal(s4.d, 1);
  const s5 = bench(), [k] = s5.mibis; k.habits = []; for (let i = 0; i < 10; i++) watchFor(s5, k, 60000); assert.ok(!k.habits.includes("calm"), "calm is felt in the field, never watched"); assert.equal(s5.d, k.habits.length);
});
test("T4 an old save with the day ledger loads clean: the ledger and trickleCap go, nothing else moves", () => {
  const st = bench(); st.bench = { day: "2026-10-09", d: 2, watchMs: { 1: 5 }, watched: [1], compared: ["1-2"] }; st.d = 7; const before = JSON.parse(JSON.stringify({ ...st, bench: undefined }));
  const out = S.normalize(S.migrate(JSON.parse(JSON.stringify(st)))); assert.ok(!("bench" in out)); assert.deepEqual(JSON.parse(JSON.stringify(out)), JSON.parse(JSON.stringify(S.normalize(JSON.parse(JSON.stringify(before))))));
  assert.equal(out.d, 7); assert.ok(!("trickleCap" in S.DEFAULT_SETTINGS));
});
test("the frame hook watches only the shown resident, on Habitat, awake; Idle and other screens accumulate nothing", () => {
  const st = bench(), [a, b] = st.mibis, base = { st, sv: sv0, settings, habId: a.id, dt: 250 }; a.habits = [];
  assert.equal(habitatShown(st, sv0, null).id, a.id); assert.equal(habitatShown(st, sv0, b.id).id, b.id); assert.equal(habitatShown(st, { with: a.id }, null).id, b.id, "the first not with you");
  assert.equal(watchFrame({ ...base, screen: "home", idle: false }), null); assert.equal(watchFrame({ ...base, habId: null, screen: "habitat", idle: false }), null, "no mibi chosen up close: the fallback is never watched"); assert.equal(watchFrame({ ...base, habId: a.id, sv: { carried: [a.id] }, screen: "habitat", idle: false }), null, "a carried mibi is never watched"); assert.equal(watchFrame({ ...base, screen: "habitat", idle: true }), null); assert.equal(st.d, 0);
  for (let i = 0; i < 240; i++) watchFrame({ ...base, screen: "habitat", idle: false }); assert.equal(st.d, 1); assert.equal(a.habits.length, 1);
});

// ---- 5. who may cross: adults and elders, never a juvenile ----
test("each stage at the cross: a juvenile is barred, an adult and an elder may cross, and partners list the adults and elders", () => {
  const st = fresh(); S.seedAdults(st, "S01", 5, 2, settings); const [a, b] = st.mibis;
  assert.equal(S.mibiStage(st, a, settings), "adult");
  assert.equal(S.pairBlock(st, null, a, b, settings), "", "two adults cross");
  b.born = st.turn; assert.equal(S.mibiStage(st, b, settings), "juvenile"); assert.equal(S.pairBlock(st, null, a, b, settings), "not adult", "a juvenile does not");
  assert.deepEqual(S.crossPartners(st, null, a, settings), [], "and is not a partner");
  b.born = st.turn - S.JUVENILE_TURNS - 16; b.elder = { turn: st.turn, through: null, throughName: null }; assert.equal(S.mibiStage(st, b, settings), "elder"); assert.equal(S.pairBlock(st, null, a, b, settings), "", "an elder crosses");
  assert.deepEqual(S.crossPartners(st, null, a, settings), [b]);
});

// ---- 7. twelve mibis a vivarium ----
test("the rooms clamp to the ceiling of ten (1 at least), whatever the setting or the save holds", () => {
  const st = fresh();
  for (const [rooms, want] of [[1, 1], [2, 2], [4, 4], [10, 10], [20, 10], [99, 10]]) assert.equal(S.roomCount(st, { ...settings, rooms }), want, "rooms " + rooms);
  assert.equal(S.roomCount(st, { ...settings, rooms: null }), 1, "no setting and no save: one room"); st.rooms = 30; assert.equal(S.roomCount(st, { ...settings, rooms: 0 }), 10, "a save that holds more than ten"); st.rooms = 3; assert.equal(S.roomCount(st, settings), 3, "the save\'s rooms");
});
test("the forms: gains read '❀ +1', spends '⚡ −1 ❀ −2' with a true minus on the figure", () => {
  assert.equal(S.gainText(2), "❀ +2"); assert.equal(S.spendText(1, 0, 2), "⚡ −1 ❀ −2"); assert.equal(S.spendText(0, 3, 0), "◆ −3"); assert.equal(S.spendText(0, 0, 0), "free");
});

// ---- 8. elder age follows the juvenile span ----
test("no number of turns makes an elder, whatever the adultTurns setting (2 and 4)", () => {
  const st = fresh(); const m = { born: 0 };
  for (const j of [2, 4]) {
    const s = { ...settings, adultTurns: j };
    for (const [age, want] of [[j - 1, "juvenile"], [j, "adult"], [j + 16, "adult"], [j + 400, "adult"]]) { st.turn = age; assert.equal(S.mibiStage(st, m, s), want, "j " + j + " age " + age); }
  }
});

// ---- 9. the copywriter's need() strings ----
test("need(): the words are frame.json strings.needs; counts spelled out, dropped above the picture", () => {
  const st = fresh(); st.firstMibi = false;
  const sv = { v: 8, seed: 7, wid: "w1", turn: 0, bay: [], mibis: [], with: null, tier: 1, shield: 3 };
  const fake = (n) => Array.from({ length: n }, (_, i) => ({ id: "x" + i, idd: 0, read: [], g: "meadow" }));
  for (const [n, want] of [[1, "A new pod"], [2, "Two new pods"], [6, "Six new pods"], [7, "New pods"]]) { st.tray = fake(n); assert.equal(S.need(st, sv, settings).text, want, "fresh " + n); assert.equal(S.need(st, sv, settings).label, n === 1 ? "Look at the pod" : "Look at the pods"); }
  st.tray = []; for (const n of [1, 3, 7]) { st.waiting = fake(n); assert.equal(S.need(st, sv, settings).text, "The Pods rack is full", "waiting " + n + ": no count"); assert.equal(S.need(st, sv, settings).label, "Look at the pods"); }
  st.waiting = [];
  st.docked = true; st.dock = { docked: true, at: 0 };
  const crates = (n) => { st.bayHeld = Array.from({ length: n }, (_, i) => ({ id: "c" + i, n: i + 1, turn: 1, at: 0, e: 0, d: 0, s: 0, pods: [] })); };
  for (const [n, want] of [[1, "A crate waits in the Bay"], [2, "Two crates wait in the Bay"], [3, "Three crates wait in the Bay"], [4, "Crates wait in the Bay"]]) { crates(n); const r = S.need(st, sv, settings); assert.equal(r.text, want, "crates " + n); assert.equal(r.label, "Open the Bay"); }
});
test("need(): a ready portrait is counted apart from the walk crates: alone, the Bay's notice; with walk crates, both in one; away, alone; a ready bud first of the two", () => {
  const st = fresh(); st.firstMibi = false; st.docked = true; st.dock = { docked: true, at: 0 };
  const sv = { v: 8, seed: 7, wid: "w1", turn: 0, bay: [], mibis: [], with: null, tier: 1, shield: 3 };
  const crates = (n) => { st.bayHeld = Array.from({ length: n }, (_, i) => ({ id: "c" + i, n: i + 1, turn: 1, at: 0, e: 0, d: 0, s: 0, pods: [] })); };
  const frame = JSON.parse(readFileSync(path.resolve(here, "../../ui/specs/station/frame.json"), "utf8")), W = frame.strings.needs.crates.withPortrait, P = frame.strings.needs.portrait;
  crates(0); { const r = S.need(st, sv, settings, {}, 1); assert.deepEqual([r.text, r.act, r.label], ["A portrait waits in the Bay", "bay", "Open the Bay"], "a portrait alone"); assert.equal(r.text, P.notice, "the spec's words"); assert.equal(S.need(st, sv, settings, {}, 2).text, "A portrait waits in the Bay", "counted apart: two ready portraits read as one"); }
  assert.equal(S.need(st, sv, settings, {}, 0).text, "", "none: nothing needs the player"); assert.equal(S.need(st, sv, settings).text, "");
  for (const [n, want] of [[1, "Bay: a crate and a portrait"], [2, "Bay: two crates and a portrait"], [3, "Bay: three crates and a portrait"], [4, "Bay: crates and a portrait"]]) { crates(n); const r = S.need(st, sv, settings, {}, 1); assert.deepEqual([r.text, r.act, r.label], [want, "bay", "Open the Bay"], "crates " + n + " and a portrait: the Bay is the room"); }
  { crates(1); assert.equal(S.need(st, sv, settings, {}, 1).text, W.noticeOne); crates(2); assert.equal(S.need(st, sv, settings, {}, 1).text, W.notice.replace("{count}", "two")); crates(4); assert.equal(S.need(st, sv, settings, {}, 1).text, W.notice.replace("{count} ", ""), "above three the count is dropped"); }
  for (const n of [1, 2, 3, 4]) { crates(n); assert.equal(S.need(st, sv, settings, {}, 0).text, S.need(st, sv, settings).text, "no portrait: the crates notice as built"); assert.equal(S.need(st, sv, settings).label, "Open the Bay", "crates alone: the same label"); }
  crates(0); st.dock = { docked: false, at: 0 }; assert.equal(S.need(st, sv, settings, {}, 1).text, "A portrait waits in the Bay", "away: a portrait still waits"); crates(2); assert.equal(S.need(st, sv, settings, {}, 1).text, "Bay: two crates and a portrait", "away the crates that crossed at the dock still wait at the Bay");
  st.dock = { docked: true, at: 0 }; crates(0); st.bud = { kind: "founder", species: "S01", start: Date.now() - 1e8, minutes: 5 }; assert.equal(S.need(st, sv, settings, {}, 1).text, "A mibi waits to come out", "a ready bud before a portrait"); st.bud = null;
  const fake = (n) => Array.from({ length: n }, (_, i) => ({ id: "x" + i, idd: 0, read: [], g: "meadow" })); st.tray = fake(2); assert.equal(S.need(st, sv, settings, {}, 1).text, "A portrait waits in the Bay", "a portrait before the pods"); st.tray = [];
  for (const w of [W.notice, W.noticeOne, P.notice]) assert.ok(!/\d/.test(w) && w.split(" ").length <= 8, w);
});
test("need(): a pod that cannot yet grow or be read says what is short, with no dot", () => {
  const st = fresh(); st.firstMibi = false; const sv = { v: 8, seed: 7, wid: "w1", turn: 0, bay: [], mibis: [], with: null, tier: 1, shield: 3 };
  const p = podOf(st, "S01", ["coat"]); st.e = 0; st.s = 0;
  const c = S.growCost(st, {}, settings);
  const short = S.need(st, sv, settings).text; assert.match(short, /^An? Loika pod needs more (⚡ ❀|⚡|❀)$/, "the icons that are short, no figure"); assert.ok(!/·|\d/.test(short));
  st.e = 99; st.s = 99; assert.match(S.need(st, sv, settings).text, /^An? Loika pod, ready to incubate$/); void c; void p;
});

// ---- 10. sitting order ----
import * as T from "../src/sitting.mjs";
test("poses are offered in the frame's habit order, however they were seen", () => {
  const st = fresh(); S.seedAdults(st, "S01", 5, 2, settings); const m = st.mibis[0], hs = frameOf("S01").habits;
  assert.ok(hs.length >= 2); m.habits = [];
  for (const h of hs.slice().reverse()) S.recordHabit(st, m, h);
  assert.deepEqual(S.habitsOf(m), hs.slice().reverse(), "seen in reverse"); assert.deepEqual(T.offer(st, m).poses, hs, "offered in frame order");
});
test("a bred mibi's places are only the ones it walked to; a founder keeps its pod's place first", () => {
  const st = fresh(); S.seedAdults(st, "S01", 5, 2, settings); const [a, b] = st.mibis;
  const child = { ...a, id: 99, from: { n: 0, g: a.from.g, how: "cross", podId: null, of: [a.name, b.name] }, walked: [] };
  assert.deepEqual(S.placesOf(child), [], "no walks, no places"); child.walked = ["pond"]; assert.deepEqual(S.placesOf(child), ["pond"]);
  const f = { from: { g: "meadow", how: "ground" }, walked: ["pond", "meadow", "wood"] }; assert.deepEqual(S.placesOf(f), ["meadow", "pond", "wood"]);
});

// ---- 11. who may sit ----
test("a juvenile may sit, and its portrait keeps the stage it sat at after it grows", () => {
  const st = fresh(); S.seedAdults(st, "S01", 5, 2, settings); const m = st.mibis[0];
  m.born = st.turn; assert.equal(S.mibiStage(st, m, settings), "juvenile");
  S.recordHabit(st, m, S.frameFor(m).habits[0]); S.recordWalk(st, m, "wood"); T.devGrantSitting(st, T0);
  assert.equal(T.portraitBlock(st, m), "", "no stage check");
  const r = T.beginSitting(st, m, S.habitsOf(m)[0], "wood", settings, T0); assert.ok(r.ok, r.msg); assert.equal(m.portrait.stage, "juvenile");
  st.turn += 5; assert.equal(S.mibiStage(st, m, settings), "adult"); assert.equal(m.portrait.stage, "juvenile", "the portrait shows that stage forever");
});
test("a carried mibi sits for nobody, docked or away (R4b: every action on it is held); at home, undocked, it sits; a sitting begun at home goes on after undocking", () => {
  const st = fresh(); S.seedAdults(st, "S01", 5, 2, settings); const [a, b] = st.mibis;
  for (const m of [a, b]) { S.recordHabit(st, m, S.frameFor(m).habits[0]); S.recordWalk(st, m, "wood"); }
  const sv = { v: 8, seed: 7, wid: "w1", turn: 0, bay: [], mibis: [], with: a.id, tier: 1, shield: 3 };
  T.devGrantSitting(st, T0);
  st.dock = { docked: false, at: T0 };
  assert.equal(T.portraitBlock(st, a, sv), T.CARRIED_BLOCK, "carried and undocked is refused");
  assert.match(T.beginSitting(st, a, S.habitsOf(a)[0], "wood", settings, T0, sv).msg, /with the Companion/); assert.match(T.offer(st, a, sv).block, /with the Companion/);
  assert.equal(T.portraitBlock(st, b, sv), "", "at home and undocked passes");
  st.dock = { docked: true, at: T0 }; assert.equal(T.portraitBlock(st, a, sv), T.CARRIED_BLOCK, "carried and docked is refused too");
  const r = T.beginSitting(st, b, S.habitsOf(b)[0], "wood", settings, T0, sv); assert.ok(r.ok, r.msg);
  st.dock = { docked: false, at: T0 + 1 }; assert.equal(b.portrait.state, "painting", "a sitting begun at home continues after the Companion lifts");
});

// ---- review fixes ----
test("seedSiblings: each sibling's read is the list Pair them gives a child at kinship 0", () => {
  const st = fresh(); st.settings = undefined; const r = S.seedSiblings(st, "S01", 4242, { ...settings, rooms: 2 }); assert.ok(r.ok, r.msg);
  const [a, b] = r.parents, fr = frameOf("S01");
  for (const m of r.mibis) { assert.deepEqual(m.read, S.childKnownChapters(fr, crossForecast(fr, a.genome, b.genome, { kinship: 0 }))); assert.ok(m.read.length < fr.chapters.length, "not every chapter is firm"); }
});
test("a sitting is refused for want of a pose, and separately for want of a walk", () => {
  const st = fresh(); S.seedAdults(st, "S01", 5, 2, settings); const m = st.mibis[0]; T.devGrantSitting(st, T0);
  m.habits = []; m.walked = []; m.from = { ...m.from, g: null };
  assert.match(T.portraitBlock(st, m), /no pose seen yet/); S.recordHabit(st, m, S.frameFor(m).habits[0]);
  assert.match(T.portraitBlock(st, m), /no expedition yet/);
});

// W1, W2: calm is felt in the field, never watched; every habit of a frame has its words in habitat.json
test("W2 a lone Loika watched on three days records shake-dry, then sleep-curled, then nothing; calm comes only from a dock whose habitsDone holds it", () => {
  const st = fresh(); S.seedAdults(st, "S01", 3, 1, settings); st.d = 0; const [m] = st.mibis, day = (n) => new Date(2026, 9, 9 + n, 12, 0).getTime();
  const once = (n) => { S.benchWatch(st, sv0, m, 250, settings, day(n)); watchFor(st, m, 60000, settings, day(n)); return [...(m.habits || [])]; };
  assert.deepEqual(once(0), ["shake-dry"]); assert.deepEqual(once(1), ["shake-dry", "sleep-curled"]); assert.deepEqual(once(2), ["shake-dry", "sleep-curled"], "nothing left to watch");
  m.outings = 0; S.mergeCare(st, { mibis: [{ id: m.id, outings: 1, habitsDone: [] }], trips: [] }); assert.deepEqual(m.habits, ["shake-dry", "sleep-curled"], "a walk that did no habit records no calm");
  m.outings = 0; S.mergeCare(st, { mibis: [{ id: m.id, outings: 1, habitsDone: ["calm"] }], trips: [] }); assert.deepEqual(m.habits, ["shake-dry", "sleep-curled", "calm"], "calm from the dock");
});
test("W1 every habit of every frame has its words in habitat.json strings.watchHabits", () => {
  const words = JSON.parse(readFileSync(path.join(here, "../../ui/specs/station/habitat.json"), "utf8")).strings.watchHabits;
  for (const f of readdirSync(fdir).filter((x) => x.startsWith("species-"))) for (const hb of JSON.parse(readFileSync(path.join(fdir, f), "utf8")).habits || []) assert.ok(words[hb], `${f}: the habit ${hb} has no words in strings.watchHabits`);
});

// ---- 7. Incubate and Hatch now (T-20261016-219; results/incubate-and-hatch-now-game-text.md §1, §4) ----
const hatchLog = (st, m, spend) => `T${st.turn + 1} · Opened now · ${m.name} · ${frameOf(m.species).species.name} · juvenile · in its capsule · ${spend}`;
const twin = (cross = false) => { const st = cross ? crossed() : fresh(); if (!cross) { st.firstMibi = false; S.seedAdults(st, "S01", 5, 1, settings); S.grow(st, podOf(st, "S01", ["coat"]), {}, settings, T0); } return st; };
for (const cross of [false, true]) {
  test(`T-219 case ${cross ? 2 : 1}: Hatch now on ${cross ? "a bred" : "a founder's"} bud pays once, ends the wait and opens it into her capsule, as Open does, with one log line`, () => {
    const a = twin(cross), b = twin(cross), now = T0 + MIN, cost = S.instantGrowCost(a, settings, now), e0 = [a.e, a.d, a.s], log0 = a.log.length, n0 = a.mibis.length;
    assert.ok(cost.s > 0); const r = S.instantGrow(a, settings, now);
    assert.equal(r.ok, true); assert.deepEqual([a.e - e0[0], a.d - e0[1], a.s - e0[2]], [0, 0, -cost.s], "the price is paid once"); assert.equal(a.bud, null, "the chamber is empty");
    const m = r.mibi; assert.equal(a.mibis.length, n0, "she joins st.mibis only when placed"); assert.equal(S.inCapsule(a, m), true); assert.deepEqual([m.room, m.born, S.mibiStage(a, m)], [null, a.turn, "juvenile"], "no place yet, born this turn, a juvenile");
    // Open on the twin, once it has finished on its own: the same chapters known, the same field guide
    const o = S.openBud(b, null, settings, T0 + 60 * MIN); assert.equal(o.ok, true);
    assert.deepEqual(m.read, o.mibi.read, "known as Open makes it known"); if (cross) assert.deepEqual(m.read, ["coat"], "the cross child's unread chapters stay unread"); else assert.deepEqual(m.read, chapters("S01"));
    assert.deepEqual(a.guide, b.guide, "the field guide gains what Open adds");
    assert.equal(a.log.length, log0 + 1, "one line, no separate Opened line"); assert.equal(a.log.at(-1), hatchLog(a, m, S.spendText(cost.e, cost.d, cost.s)));
    assert.ok(!a.log.slice(log0).some((l) => /· Opened ·|Grew/.test(l)));
  });
}
test("T-219 case 3: Open after a natural finish is as before: no price, its own log line; Hatch now is not offered on a ready bud", () => {
  const st = twin(), s0 = [st.e, st.d, st.s], now = T0 + 20 * MIN;
  assert.equal(S.budReady(st, settings, now), true); assert.deepEqual(S.instantGrowCost(st, settings, now), { e: 0, d: 0, s: 0 });
  const log0 = st.log.length, bud = st.bud, no = S.instantGrow(st, settings, now); assert.deepEqual(no, { ok: false }); assert.equal(st.bud, bud); assert.equal(st.log.length, log0, "Hatch now does nothing on a ready bud");
  const o = S.openBud(st, null, settings, now); assert.equal(o.ok, true); assert.deepEqual([st.e, st.d, st.s], s0, "no price"); assert.equal(st.log.length, log0 + 1);
  assert.equal(st.log.at(-1), `T${st.turn + 1} · Opened · ${o.mibi.name} · Loika · juvenile · in its capsule`);
});
test("T-219 case 4: refusals keep the rules, with the new words: nothing is spent and nothing hatches", () => {
  const st = twin(), s0 = [st.e, st.d, st.s]; st.s = 0; const log0 = st.log.length, n0 = st.mibis.length, bud = st.bud;
  const no = S.instantGrow(st, settings, T0 + MIN); assert.equal(no.ok, false); assert.match(no.msg, /^Open now · /); assert.deepEqual([st.s, st.mibis.length, st.bud, st.log.length], [0, n0, bud, log0]); void s0;
  // Incubate with a bud in the chamber
  const p2 = podOf(st, "S01", ["coat"]); st.s = 99; st.caps.fill({ kind: "founder", species: "S01", start: T0, minutes: 5, read: [] }, 1); const busy = S.grow(st, p2, {}, settings, T0); assert.deepEqual([busy.ok, busy.msg], [false, "Incubate · the incubator is busy"]);
  // a full Vivarium stops neither Incubate nor Open: she waits in her capsule
  const f = fresh(); f.firstMibi = false; S.seedAdults(f, "S01", 5, S.roomCount(f, settings) * S.ROOM, settings); assert.equal(S.vivFull(f, settings), true);
  const p3 = podOf(f, "S01", ["coat"]), nb = S.grow(f, p3, {}, settings, T0); assert.equal(nb.ok, true);
  const op = S.openBud(f, null, settings, T0 + 20 * MIN); assert.equal(op.ok, true); assert.equal(S.inCapsule(f, op.mibi), true); assert.equal(f.bud, null);
});
test("T-219 case 5: with every place full Hatch now still hatches, pays once and the young waits in her capsule", () => {
  const st = twin(); S.seedAdults(st, "S01", 9, S.roomCount(st, settings) * S.ROOM, settings); assert.equal(S.vivFull(st, settings), true); assert.notEqual(st.bud, null);
  const n0 = st.mibis.length, cost = S.instantGrowCost(st, settings, T0 + MIN), s0 = st.s, r = S.instantGrow(st, settings, T0 + MIN);
  assert.equal(r.ok, true); assert.equal(st.s, s0 - cost.s); assert.equal(st.mibis.length, n0); assert.equal(S.inCapsule(st, r.mibi), true); assert.equal(st.bud, null);
});
test("T-219 case 6: with the free preset Hatch now hatches with no price, and the log line ends with no spend", () => {
  const free = { ...settings, instantGrowPreset: "free" }, st = twin(), s0 = [st.e, st.d, st.s], r = S.instantGrow(st, free, T0 + MIN);
  assert.equal(r.ok, true); assert.deepEqual([st.e, st.d, st.s], s0); assert.equal(st.bud, null); assert.equal(st.log.at(-1), hatchLog(st, r.mibi, S.spendText(0, 0, 0))); assert.ok(st.log.at(-1).endsWith(" · free"));
});
test("S1b prices: a watch pays 1 Data once a real day, not once a world turn; a dock or a reload does not pay again", (ctx) => {
  const st = bench(), [m] = st.mibis, fr = frameOf("S01"); m.habits = fr.habits.filter((hab) => !["calm", "tiptoe", "stone-sense", "slab-lift", "break-through", "bank-dig", "high-look", "ride-current", "pod-carry", "dew-find", "find-hug", "fog-lift", "fog-wait", "catch-strike", "beacon-sit", "wind-stream", "wave-hello", "hop-down"].includes(hab)); st.turn = 4;
  let at = 0; ctx.mock.method(Date, "now", () => at);
  const when = (offset, hour = 12) => { at = new Date(2026, 11, 15 + offset, hour, 0).getTime(); }, w = (save, mibi) => watchFor(save, mibi, 60000);
  when(0, 8); assert.equal(w(st, m).earned, 1, "day 1: the first watch pays"); assert.equal(st.d, 1);
  st.turn = 5; when(0, 20); assert.equal(w(st, m).earned, 0, "a dock (a new world turn) the same day pays nothing"); assert.equal(st.d, 1);
  assert.equal(S.watchPays(st, m), false, "paid today: the Station may rest");
  const saved = JSON.parse(JSON.stringify(st)); assert.equal(saved.watchDay, "2026-12-15", "the day is in the save");
  assert.equal(w(saved, saved.mibis[0]).earned, 0, "a reload the same day pays nothing"); assert.equal(saved.d, 1);
  when(1); assert.equal(S.watchPays(st, m), true); assert.equal(w(st, m).earned, 1, "day 2 pays again"); assert.equal(st.d, 2);
  m.habits.pop(); assert.equal(w(st, m).earned, 1, "a habit not seen before pays its 1 even after the day's one"); assert.equal(st.d, 3);
  assert.equal(w(st, m).earned, 0, "and that was the day's one"); assert.equal(st.d, 3);
  const old = bench(), [o] = old.mibis; o.habits = m.habits.slice(); assert.equal(old.watchDay, "", "a new save starts with none");
  delete old.watchDay;
  assert.equal(w(old, o).earned, 1, "an older save with no field pays on its first watch");
});
