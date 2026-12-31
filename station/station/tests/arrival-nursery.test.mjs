// The dock's arrival in the Nursery (station step 6, the accepted picture 8): the crates open at the dock, the pods go to the shelf, the
// Nursery opens on "Home again" over the rows that came home; ✓ To the shelf ends it with the
// ring on the first new row. A dock with no pods opens no screen. The crate and the Bay are no longer where the dock goes.
//   node --test station/station/tests/arrival-nursery.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, PAIR_TIME } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import * as N from "../src/nursery.mjs";
import { podsProps, podsBuild } from "../src/views/pods-props.mjs";
import { cardOf, arrivingPods } from "../src/arrival-card.mjs";
import { statusWords, aboardWords } from "../src/views/goal-words.mjs";
import { startShow as showCrate } from "../src/intents/arrival.mjs";
import { loadMasters } from "../src/masters.mjs";
import { leave as leaveCrate, intent as crateIntent } from "../src/intents/crate.mjs";
import { crateBuild } from "../src/views/crate-props.mjs";
import { startCrate, toReceipt, landmarkRow } from "../src/crate.mjs";
import { setLandMark } from "../src/land-files.mjs";
import { nurseryIntent } from "../src/intents/nursery.mjs";
import { createFocus } from "../../ui/focus.mjs";
import { wordText } from "../src/look-words.mjs";
S.useNameList("en-short-1");

// The dock now opens the crate screen first (homecoming-2b); ← is today's Home again page, which is what these tests look at.
const startShow = (h, r, from) => { showCrate(h, r, from); if (h.ui.crate) leaveCrate(h, false, true); };
const here = path.dirname(fileURLToPath(import.meta.url));
const metrics = JSON.parse(readFileSync(path.resolve(here, "../../../tools/station-face/metrics.json"), "utf8"));
const ui = (file) => JSON.parse(readFileSync(path.resolve(here, "../../ui/specs/station", file), "utf8"));
const spec = ui("pods.json"), frame = ui("frame.json"), Sg = spec.strings.nursery;
const framesDir = path.resolve(here, "../../species/frames");
const frames = readdirSync(framesDir).filter((file) => file.startsWith("species-")).map((file) => JSON.parse(readFileSync(path.resolve(framesDir, file), "utf8")));
setFrames(frames.filter((frame) => !frame.species?.sealed));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided" }, T0 = Date.UTC(2026, 10, 22, 12);

// The dock as the game runs it: crates made by the game's own seedCrate (a pod each, from a place of its own, 3 Energy, 3 Data, 4
// Essence), the dock crosses them, then the host's call into the arrival.
// `change` edits the crates before the dock (their pods, their samples).
function dock({ pods = [1], mibis = 0, adultSeed = 5, change = () => {}, trips = [] } = {}) {
  const st = S.freshSt("w1", 0, T0); S.normalize(st, T0);
  if (mibis) S.seedAdults(st, "S01", adultSeed, mibis, settings);
  pods.forEach((count, i) => change(S.seedCrate(st, "S01", count, 4242 + i, T0).crate));
  const sv = { seed: 7, wid: "w1", turn: 1, bay: [], mibis: [], with: null, tier: 1, shield: 3, trips };
  const r = S.dockKey(st, sv, settings, T0), said = [], going = [];
  const specs = { pods: spec, cargo: { strings: { empty: "Nothing came back" } }, habitat: { strings: { watchHabits: {}, watchPlate: "" } } };
  const h = {
    st, sv, settings, specs, said, going, ui: { pods: {}, screen: "home", inc: {}, hab: {}, home: {}, viv: {}, cargo: {} },
    now: () => T0, save() {}, say: (line) => said.push(line), play() {}, at() {}, motion: () => false, holding: () => false,
    goto: (screen) => { going.push(screen); h.ui.screen = screen; },
  };
  return { host: h, result: r };
}
const texts = (h) => {
  const pods = { view: "nursery", focus: createFocus({}, null), ...h.ui.pods };
  return podsProps({ st: h.st, settings, ui: pods, focus: null, now: T0 }, spec, frame).props.regions.page.scale.texts.map((line) => line.text);
};
const lineOf = (h) => podsProps({ st: h.st, settings, ui: { view: "nursery", focus: createFocus({}, null), ...h.ui.pods }, focus: null, now: T0 }, spec, frame).line;   // the foot line: ✓'s word, the blue key's cue, the way back
const crateWords = (h) => { const c = h.ui.crate; return c && { num: c.crate.num, things: c.crate.things.length, queue: c.queue.length, shown: h.ui.cargo.shown }; };
const placeWord = (place) => "the " + S.PLACE_WORD[place];

test("one pod comes home: it is on the shelf, the Nursery opens on the arrival, and the Bay is not where the dock goes", () => {
  const { host: h, result: r } = dock();
  startShow(h, r, "home");
  assert.equal(h.st.tray.length, 1, "the pod is on the shelf"); assert.deepEqual(h.going, ["crate", "pods"], "the crate screen, then ← to the Nursery, never the Bay");
  assert.equal(h.ui.pods.arrival.count, 1); assert.equal(S.bayCrates(h.st).length, 0, "the crate is opened");
  const said = texts(h), from = placeWord(h.st.tray[0].g);
  assert.ok(said.includes(Sg.homeAgain), said.join(" | "));
  assert.ok(said.includes(`from ${from}, with one pod`), said.join(" | "));
  assert.equal(lineOf(h).ok, Sg.toShelf, "✓ is the foot line's word"); assert.deepEqual(lineOf(h).keys, [{ room: "research", word: Sg.holds.title }], "the blue key's cue is in the foot");
  assert.ok(!said.includes(Sg.title), "the head is Home again, not Nursery");
});

test("several pods: the head counts them and names where from; each origin is a row", () => {
  const { host: h, result: r } = dock({ pods: [2] });
  startShow(h, r, "home");
  const [first, second] = h.st.tray.map((pod) => pod.g);
  assert.equal(h.ui.pods.arrival.count, 2); assert.equal(h.ui.pods.arrival.keys.length, 2);
  assert.ok(texts(h).includes(`from ${placeWord(first)} and ${placeWord(second)}, with two pods`), texts(h).join(" | "));
});

test("✓ puts every pod on the shelf and leaves the ring on the first row that is new to him, else on the first that came", () => {
  for (const mibis of [0, 3]) {
    const { host: h, result: r } = dock({ pods: [3], mibis });
    startShow(h, r, "home");
    const keys = h.ui.pods.arrival.keys, rows = N.shelfRows(h.st, "newest");
    const at = rows.findIndex((row) => row.isNew && keys.includes(row.key));
    nurseryIntent(h, "room", "confirm");
    assert.equal(h.ui.pods.arrival, null, "the arrival is over"); assert.equal(h.ui.screen, "pods", "he is in the Nursery");
    const want = at >= 0 ? at : rows.findIndex((row) => keys.includes(row.key));
    assert.equal(h.ui.pods.ring.z, "shelf"); assert.equal(h.ui.pods.ring.i, want);
    assert.equal(h.st.tray.length, 3, "nothing left the shelf");
    if (!mibis) assert.equal(at, 0, "with no mibi of his own every look is new to him");
  }
});

test("what else the crates carry arrives as today and is said in the strip at the top right, a find in words (it has no sign)", () => {
  const { host: h, result: r } = dock({ change: (crate) => { crate.samples = [{ id: "s0", habit: "calm", item: "x", chapter: "c" }]; } });
  const energy = h.st.e; startShow(h, r, "home");
  assert.equal(h.st.e, energy + 3, "the Energy joins the counter"); assert.equal(h.st.samples.length, 1, "the sample waits for the bench");
  const said = texts(h);
  assert.deepEqual(["3", "3", "4", "1 find"].filter((word) => !said.includes(word)), [], said.join(" | "));
  assert.ok(!said.some((line) => line.startsWith("Also home") || line.startsWith("Home:")), "no line of words: the signs carry it");
});

test("a dock with no pods and no crates opens no screen", () => {
  const none = dock({ pods: [] }); startShow(none.host, none.result, "home");
  assert.deepEqual(none.host.going, []); assert.equal(none.host.ui.pods.arrival, undefined);
  const noPods = dock({ change: (crate) => { crate.pods = []; } }); startShow(noPods.host, noPods.result, "home");
  assert.deepEqual(noPods.host.going, ["crate", "home"], "a crate with no pod shows the crate screen, then ← goes to the room");
  assert.equal(noPods.host.ui.homeSaid, "Home: 3 Energy, 3 Data, 4 Essence", "its supplies are said in the room's status line, and arrive");
  assert.deepEqual(noPods.host.said, [], "no timed plate");
  assert.equal(S.bayCrates(noPods.host.st).length, 0, "the crate is opened and leaves the Bay");
});

test("← leaves the arrival the way he came; the pods stay on the shelf", () => {
  const { host: h, result: r } = dock();
  startShow(h, r, "home"); nurseryIntent(h, "room", "back");
  assert.equal(h.ui.pods.arrival, null); assert.equal(h.ui.screen, "home"); assert.equal(h.st.tray.length, 1);
});

// ---- the arriving pods and the card of the ringed one (picture 8) ----
const press = (h, verb) => nurseryIntent(h, "room", verb);
const cardOfRing = (h) => cardOf(h.st, arrivingPods(h.st, h.ui.pods.arrival)[h.ui.pods.arrival.at]);

test("left and right move the ring over the pods that came home, and stop at the ends; the count says where he is", () => {
  const { host: h, result: r } = dock({ pods: [3] });
  startShow(h, r, "home"); const a = h.ui.pods.arrival;
  assert.equal(a.ids.length, 3); assert.equal(a.at, 0);
  press(h, "step:left"); assert.equal(a.at, 0, "no ring before the first");
  press(h, "step:right"); press(h, "step:right"); assert.equal(a.at, 2);
  press(h, "step:right"); assert.equal(a.at, 2, "no ring after the last");
  assert.ok(texts(h).includes("3 of 3"), texts(h).join(" | "));
  press(h, "step:left"); assert.ok(texts(h).includes("2 of 3"));
});

test("one pod: no '1 of 1'", () => {
  const { host: h, result: r } = dock();
  startShow(h, r, "home");
  assert.ok(!texts(h).some((line) => /^\d+ of \d+$/.test(line)), texts(h).join(" | "));
});

test("the row scrolls with the ring when more pods came than fit", () => {
  const { host: h, result: r } = dock({ pods: [5, 4] });
  startShow(h, r, "home"); const a = h.ui.pods.arrival, visible = spec.regions.page.nursery.arrival.pods.visible;
  assert.equal(a.first, 0);
  for (let i = 0; i < visible; i++) press(h, "step:right");
  assert.equal(a.at, visible); assert.equal(a.first, 1, "the ring stays in view");
  for (let i = 0; i < visible; i++) press(h, "step:left");
  assert.equal(a.first, 0);
});

test("the card is the pod page's own data for that pod: the same row, its words and its new looks", () => {
  const { host: h, result: r } = dock({ pods: [2, 1], mibis: 2 });
  startShow(h, r, "home");
  for (const id of h.ui.pods.arrival.ids) {
    const pod = S.podById(h.st, id), card = cardOf(h.st, pod), row = N.shelfRows(h.st).find((x) => x.key === N.originKey(pod));
    const page = podsBuild({ st: h.st, settings, ui: { view: "pod", podKey: row.key, focus: null }, frameSpec: frame, now: T0 }, spec);
    assert.deepEqual(card.row, page.nursery.row, "the pod page's row");
    const said = [card.scale?.word, card.set?.word, ...card.rest].filter(Boolean);
    const withWords = row.words.filter((word) => wordText(row.species, word));
    assert.equal(said.length, withWords.length, "what the card draws is what the row says (no plain word yet: nothing)");
    assert.equal(card.fresh !== null, row.isNew, "'new to you' is the row's");
  }
});

test("✓ twice: ring off a new look while another pod has one: the first press moves the ring there, the second shelves", () => {
  let tried = 0;
  for (let seed = 1; seed <= 400 && !tried; seed++) {
    const { host: h, result: r } = dock({ pods: [1, 1], mibis: 2, adultSeed: seed });
    startShow(h, r, "home"); const a = h.ui.pods.arrival, news = arrivingPods(h.st, a).map((pod) => cardOf(h.st, pod).row.isNew);
    if (news[0] || !news[1]) continue;
    tried++; press(h, "confirm");
    assert.ok(h.ui.pods.arrival, "the first press does not shelve");
    assert.equal(h.ui.pods.arrival.at, 1, "the ring goes to the pod with the new look");
    press(h, "confirm"); assert.equal(h.ui.pods.arrival, null, "the second shelves"); assert.equal(h.st.tray.length, 2);
  }
  assert.ok(tried > 0, "a world with the first pod known and the second new was made");
});

test("✓ shelves at once when the ring is on a new look, or when none is new", () => {
  const { host: h, result: r } = dock({ pods: [1, 1] });
  startShow(h, r, "home"); assert.ok(cardOfRing(h).row.isNew); press(h, "confirm"); assert.equal(h.ui.pods.arrival, null);
});

test("the room's status words: the expedition still out first, else what the dock brought home, else none", () => {
  assert.equal(statusWords({ expOut: true }, true, frame, "Home: 1 Energy").text, frame.strings.goal.expOut);
  assert.equal(statusWords({}, true, frame, "Home: 18 Energy, 8 Data").text, "Home: 18 Energy, 8 Data");
  assert.equal(statusWords({}, true, frame, null), null);
});

const OUT = "The expedition is still out";
test("docked mid-expedition the line says what stays in the hold; nothing carried says the short line", () => {
  const line = (aboardPods, aboardSupplies, aboardKeepsakes = 0) => {
    return aboardWords({ expOut: true, aboardPods, aboardSupplies, aboardKeepsakes }, frame);
  };
  assert.equal(line(2, true), OUT + " · 2 pods and supplies stay in the hold");
  assert.equal(line(0, true), OUT + " · the supplies stay in the hold");
  assert.equal(line(1, false), OUT + " · 1 pod stays in the hold");
  assert.equal(line(2, false), OUT + " · 2 pods stay in the hold");
  assert.equal(line(0, false), OUT);
  assert.equal(line(0, false, 1), OUT + " · 1 keepsake stays in the hold");
  assert.equal(line(0, false, 2), OUT + " · 2 keepsakes stay in the hold");
  assert.equal(line(1, false, 1), OUT + " · 1 pod and 1 keepsake stay in the hold");
  assert.equal(line(1, true, 1), OUT + " · 1 pod, 1 keepsake and supplies stay in the hold");
  assert.equal(line(0, true, 2), OUT + " · 2 keepsakes and supplies stay in the hold");
  assert.equal(aboardWords({ expOut: false, aboardPods: 2 }, frame), null);
});

test("the article before a kind's name: An before Untuva, Azkon and Igara, A before the others (editor's rule)", async () => {
  const { fill } = await import("../src/views/words.mjs");
  const line = (kind) => fill(Sg.aPod, { Art: S.art(kind, true), Kind: kind });
  for (const k of ["Untuva", "Azkon", "Igara"]) assert.equal(line(k), "An " + k + " pod");
  for (const k of ["Loika", "Tuikis", "Kilpo"]) assert.equal(line(k), "A " + k + " pod");
  assert.equal(S.art("untuva"), "an");
});

test("two crates in one dock open one after another, oldest first; the counters wait for each crate's supplies; ← leaves them all", () => {
  const { host: h, result: r } = dock({ pods: [1, 1] });
  showCrate(h, r, "home");
  const before = { e: h.st.e - 6, d: h.st.d - 6, s: h.st.s - 8 };
  assert.deepEqual(h.going, ["crate"]); let c = crateWords(h); assert.equal(c.queue, 1, "one more crate waits behind this one");
  assert.deepEqual({ e: c.shown.e, d: c.shown.d, s: c.shown.s }, before, "the bar holds the stores from before both crates");
  const first = c.num; for (const press of ["open", "pod", "supplies"]) crateIntent(h, "crate.next", "confirm");
  c = crateWords(h); assert.equal(c.shown.e, h.st.e - 3, "the first crate's supplies are in, the second's wait");
  crateIntent(h, "crate.next", "confirm"); if (h.ui.crate.learned) crateIntent(h, "crate.next", "confirm");   // What you learned, when the trip taught anything
  assert.equal(h.ui.crate.receipt, true, "nothing left to lift: this crate's receipt");
  assert.equal(crateBuild({ st: h.st, ui: h.ui.crate, pods: Sg, metrics, frame: ui("frame.json") },
    ui("crate.json")).line.ok, "To the next crate", "its ✓ says the next crate waits");
  crateIntent(h, "crate.next", "confirm");   // the receipt's ✓: the next crate
  c = crateWords(h); assert.ok(c.num > first, "the second crate is on the table, sealed"); assert.equal(c.queue, 0); assert.equal(h.ui.crate.opened, false);
  crateIntent(h, "crate.next", "back"); assert.equal(h.ui.crate.receipt, true, "← on a sealed full crate: its receipt");
  crateIntent(h, "crate.next", "back"); assert.equal(h.ui.crate, null, "← on a receipt leaves them all"); assert.equal(h.ui.cargo.shown, null);
});

test("a walk that carried nothing opens an empty crate once: sealed, and one ✓ closes it; it waits as a crate does", () => {
  const { host: h, result: r } = dock({ pods: [], trips: [{ n: 5, days: 1, walked: 1 }] });
  assert.equal(S.need(h.st, h.sv, settings, h.ui).text, "A crate waits", "waiting, the foot says so");
  assert.deepEqual(S.idleKey(h.st, h.sv, settings), { key: "crates", n: 1 }, "Idle counts the empty crate too");
  showCrate(h, r, "home");
  const c = h.ui.crate; assert.equal(c.crate.things.length, 0); assert.equal(c.crate.num, 5);
  assert.equal(S.emptyWaiting(h.st).length, 0, "shown once"); assert.equal(S.need(h.st, h.sv, settings, h.ui).text, "", "nothing waits any more");
  const words = crateBuild({ st: h.st, ui: h.ui.crate, pods: Sg }, ui("crate.json"));
  assert.equal(words.line.subject, "Nothing packed"); assert.equal(words.props.state, "sealed");
  crateIntent(h, "crate.next", "confirm"); assert.equal(h.ui.crate, null, "one ✓ closes it, never opened, no receipt");
});

test("a cassette that comes home outside a crate is named at the arrival, on the crate that opens last", () => {
  const { host: g } = dock({ pods: [], trips: [{ n: 5, days: 1, walked: 1 }] });
  g.sv.cassettes = [{ no: 3, seed: 7, owner: 4, name: "mallow", words: ["saddle"], spot: 0, cassette: { species: "S01", looks: {} } }];
  const r = S.dockKey(g.st, g.sv, settings, T0, true);
  assert.deepEqual(r.loose, ["7:3"]);
  showCrate(g, r, "home");
  assert.deepEqual(g.ui.crate.crate.things.map((thing) => [thing.kind, thing.cassette?.name]), [["cassette", "mallow"]]);
  const words = crateBuild({ st: g.st, ui: g.ui.crate, pods: Sg }, ui("crate.json"));
  assert.equal(words.line.subject, "One thing to unpack");
  assert.deepEqual(S.dockKey(g.st, g.sv, settings, T0, true).loose, [], "named once: the next dock has it on the shelf already");
});

test("a dock waits while her page or the Nursery is open", async () => {
  const { interrupted } = await import("../src/intents/arrival.mjs");
  const { host: h } = dock({ pods: [] }); h.specs.frame = { navigation: { dock: { stays: [], namerStays: true } } };
  for (const view of ["room", "nursery"]) { h.ui.screen = "pods"; h.ui.pods.view = view; assert.equal(interrupted(h), true, view); }
  h.ui.pods.view = "pod"; assert.equal(interrupted(h), false);
});

test("an empty crate and a full one come in the order of their numbers", () => {
  const { host: h, result: r } = dock({ pods: [1], trips: [{ n: 99, days: 2, walked: 3 }] });
  showCrate(h, r, "home"); const c = crateWords(h);
  assert.ok(c.things > 0, "the lower-numbered, full crate first"); assert.equal(c.queue, 1);
});

test("a full crate then an empty one: the empty one's ✓ leaves to the Nursery", () => {
  const { host: h, result: r } = dock({ pods: [1], trips: [{ n: 99, days: 2, walked: 3 }] });
  showCrate(h, r, "home");
  for (let press = 0; press < 5; press++) crateIntent(h, "crate.next", "confirm");   // open, pod, supplies, the receipt, its ✓
  if (h.ui.crate.crate.num !== 99) crateIntent(h, "crate.next", "confirm");   // one more when What you learned came first
  assert.equal(h.ui.crate.crate.num, 99); assert.equal(h.ui.crate.opened, false);
  crateIntent(h, "crate.next", "confirm");
  assert.equal(h.ui.crate, null, "the empty crate closed"); assert.deepEqual(h.going.at(-1), "pods");
});

// homecoming-3b: the receipt is the crate screen's last state; ← from any step and the last ✓ land on it, its ✓ is the next step.
test("the receipt: the last ✓ and ← show it; its ✓ goes to the first pod or the room; its ← goes to the room", () => {
  const crateSpec = ui("crate.json"), W = crateSpec.strings.receiptWords;
  const words = (h) => crateBuild({ st: h.st, ui: h.ui.crate, pods: Sg, metrics, frame: ui("frame.json") }, crateSpec);
  const { host: h, result: r } = dock(); showCrate(h, r, "home");
  assert.equal(h.ui.crate.receipt, false);
  for (let press = 0; press < 3; press++) crateIntent(h, "crate.next", "confirm");   // open, the pod, the supplies
  assert.equal(h.ui.crate.receipt, false, "one thing is still to lift or the receipt is next");
  crateIntent(h, "crate.next", "confirm");
  assert.equal(h.ui.crate.receipt, false); assert.equal(h.ui.crate.learned, true, "the kinds he met: What you learned comes before the receipt");
  crateIntent(h, "crate.next", "confirm");
  const built = words(h);
  assert.equal(h.ui.crate.receipt, true); assert.equal(built.props.state, "receipt");
  assert.equal(built.line.ok, W.toNursery); assert.ok(built.line.subject, "the capsule words with pods");
  assert.deepEqual(built.props.regions.receipt.rows.map((row) => row.label).slice(0, 2), [W.onePod, W.supplies]);
  crateIntent(h, "crate.next", "confirm");
  assert.equal(h.ui.crate, null); assert.equal(h.going.at(-1), "pods", "✓ on the receipt: the Nursery on the first pod");
  assert.equal(h.ui.pods.arrival.count, 1);
  const early = dock(); showCrate(early.host, early.result, "home"); crateIntent(early.host, "crate.next", "back");
  assert.equal(early.host.ui.crate.receipt, true, "← from the sealed crate shows the receipt at once");
  crateIntent(early.host, "crate.next", "back");
  assert.equal(early.host.ui.crate, null); assert.equal(early.host.going.at(-1), "home", "← on the receipt: the room");
  const none = dock({ change: (crate) => { crate.pods = []; } });
  showCrate(none.host, none.result, "home"); crateIntent(none.host, "crate.next", "back");
  const bare = words(none.host);
  assert.equal(bare.line.ok, W.toRoom); assert.equal(bare.line.subject, "", "no capsule words without pods");
  crateIntent(none.host, "crate.next", "confirm");
  assert.equal(none.host.going.at(-1), "home", "✓ with no pod: the room");
  assert.equal(none.host.ui.homeSaid, "Home: 3 Energy, 3 Data, 4 Essence");
});

// pairing-two-2: the last row of the receipt says the pairing time has come (names up to three, else a number) or that the
// walk was too short; nothing otherwise.
test("the receipt's pairing line: the names, a number past three, the short walk's words, and nothing on a walk that only counts", () => {
  const crateSpec = ui("crate.json"), RW = crateSpec.strings.receiptWords, { host: h, result: r } = dock({ mibis: 4 });
  showCrate(h, r, "home"); h.ui.crate.receipt = true;
  const names = h.st.mibis.map((mibi) => mibi.name), last = (pair) => {
    h.ui.crate.crate.pair = pair;
    const rows = crateBuild({ st: h.st, ui: h.ui.crate, pods: Sg, metrics, frame: ui("frame.json") }, crateSpec).props.regions.receipt.rows;
    return rows.at(-1).label.startsWith("Pairing") || rows.at(-1).label.endsWith("walked.") ? rows.at(-1) : null;
  };
  assert.equal(last(null), null, "a walk that only counts: no line");
  assert.equal(last({ came: h.st.mibis.slice(0, 2).map((mibi) => mibi.id) }).label, `Pairing time again: ${names[0]} and ${names[1]} are rested.`);
  assert.equal(last({ came: h.st.mibis.slice(0, 3).map((mibi) => mibi.id) }).label,
    `Pairing time again: ${names[0]}, ${names[1]} and ${names[2]} are rested.`);
  const four = last({ came: h.st.mibis.map((mibi) => mibi.id) });
  assert.equal(four.label, "Pairing time again: 4 mibis are rested."); assert.equal(four.keep, "yes", "it holds its place");
  const short = last({ short: 1 });
  assert.deepEqual([short.label, short.lines], ["1 place walked.", [`${PAIR_TIME.places} or more count towards the next pairing time.`]]);
  assert.equal(last({ short: 2 }).label, "2 places walked.");
  assert.ok(RW.pairTime && RW.pairTimeMany && RW.short && RW.shortNeed);
});

// pairing-two-2b: the pairing line is measured with the other rows, so a full receipt keeps its finds row; an empty crate
// says the line on its trip line.
test("the pairing line never pushes the finds off a full receipt; an empty crate says it under its head", () => {
  const crateSpec = ui("crate.json"), { host: h, result: r } = dock({ pods: [1], mibis: 3 });
  showCrate(h, r, "home");
  const c = h.ui.crate.crate, ids = h.st.mibis.map((mibi) => mibi.id), names = h.st.mibis.map((mibi) => mibi.name);
  const find = (item) => ({ kind: "find", find: { name: "Truffle", item, habit: "calm", species: "S01" } });
  c.things.push(find("whisker"), find("claw")); c.met = ["S01"]; c.habits = [1]; c.landmarks = ["Hollow Tree"];
    c.landmarkKinds = [0]; c.pair = { came: ids };
  h.ui.crate.receipt = true; h.ui.crate.opened = true;
  const rows = crateBuild({ st: h.st, ui: h.ui.crate, pods: Sg, metrics, frame: ui("frame.json") },
    crateSpec).props.regions.receipt.rows.map((row) => row.label);
  assert.ok(rows.includes("Two finds") || rows.some((label) => label.includes("whisker")), rows.join(" | "));
  assert.equal(rows.at(-1), `Pairing time again: ${names[0]}, ${names[1]} and ${names[2]} are rested.`);
  const empty = dock({ pods: [], mibis: 3, trips: [{ n: 5, days: 1, walked: 1 }] });
  // what the dock's turnPairTime writes on the trip that decided it
  empty.host.st.tripRecs.find((rec) => rec.num === 5).pair = { came: ids };
  showCrate(empty.host, empty.result, "home");
  const sub = crateBuild({ st: empty.host.st, ui: empty.host.ui.crate, pods: Sg }, crateSpec).props.regions.sub;
  assert.equal(sub,
    `Expedition 5 \u00b7 1 day \u00b7 1 place \u00b7 Pairing time again: ${names[0]}, ${names[1]} and ${names[2]} are rested.`);
});

// homecoming-3c: What you learned sits between the last lift and the receipt, and only the rows that have something are sent.
test("What you learned: the kinds, the habits in the game's words and the landmarks with their pictures; a row with nothing is not sent; a trip that taught nothing skips it", () => {
  const crateSpec = ui("crate.json"), LW = crateSpec.strings.learned;
  const marks = [["hollow-tree", 171], ["split-stone", 60], ["reed-bank", 89], ["pine-great", 126]];
  for (const [file, width] of marks) setLandMark(file, { width, height: 100, rgba: new Uint8Array(width * 400) });
  const learned = (change) => { const docked = dock({ change }); showCrate(docked.host, docked.result, "home"); for (let press = 0; press < 4; press++) crateIntent(docked.host, "crate.next", "confirm"); return docked.host; };
  const build = (host) => crateBuild({ st: host.st, ui: host.ui.crate, pods: Sg, metrics, frame: ui("frame.json") }, crateSpec);
  const all = learned((crate) => { crate.met = [0, 1]; crate.habits = [2, 6]; crate.landmarks = ["Hollow Tree", "Cleft Stone", "Reedpool", "Windstep"]; crate.landmarkKinds = [0, 2, 3, 1]; });
  assert.equal(all.ui.crate.learned, true); assert.equal(all.ui.crate.receipt, false);
  const page = build(all);
  assert.equal(page.props.state, "learned"); assert.equal(page.props.regions.head, LW.head); assert.equal(page.props.regions.sub, "");
  const rows = page.props.regions.learned;
  assert.deepEqual(rows.kinds.items.map((one) => one.name), ["Loika", "Tuikis"]); assert.equal(rows.kinds.label, LW.kinds);
  assert.deepEqual(rows.habits.lines, ["New kind \u00b7 Loika", "New kind \u00b7 Tuikis", "Loika \u00b7 calming a wary one", "Tuikis \u00b7 lighting her tail tip"]);
  assert.deepEqual(rows.landmarks.items.map((one) => one.name), ["Hollow Tree", "Cleft Stone", "Reedpool", "Windstep"]);
  assert.ok(rows.landmarks.items.every((one) => one.panel.picture.startsWith("landmark:")), "each landmark kind has its painted piece");
  const asked = page.requests.filter((one) => one.kind === "landmark").map((one) => one.file);
  assert.deepEqual(asked, ["hollow-tree", "split-stone", "reed-bank", "pine-great"]);
  // 171 + 60 + 89 + 126 with "Cleft Stone" wider than its piece do not fit 488 at own size: sent at a step (5/6 here), no own-size picture
  const stepped = rows.landmarks.items.every((one) => one.picture === "" && one.panel.picture.endsWith(":5-6"));
  assert.ok(rows.landmarks.panel === 1 && stepped, "a row too wide is asked for at its step only");
  assert.deepEqual([rows.landmarks.items[1].panel.l1, rows.landmarks.items[1].panel.l2], ["Cleft", "Stone"]);
  // 5/6 where that fits, else the exact step; a name wider than its piece breaks onto two lines, only in a row drawn smaller
  const gauge = (text) => text.length * 8, names = ["Stone at the Crossing", "Wide Roots", "Great Root", "Long Step"];
  const own = landmarkRow([171, 126, 128, 89].map((width, at) => ({ width, name: names[at] })), 488, 14, gauge);
  assert.ok(own.scale <= 1 && own.total <= 488, "never wider than its box");
  const small = landmarkRow([171, 126, 128, 89].map((width, at) => ({ width, name: names[at] })), 440, 14, gauge);
  assert.ok(small.scale < 1 && small.total <= 440 && small.lines[0][1] !== "", "smaller, one step, the long name on two lines");
  assert.equal(page.line.ok, crateSpec.strings.last.receipt);
  crateIntent(all, "crate.next", "confirm");
  assert.equal(all.ui.crate.receipt, true, "✓ on What you learned goes on to the receipt");
  const RW = crateSpec.strings.receiptWords, rec = build(all).props.regions.receipt.rows.slice(-3);
  assert.deepEqual(rec.map((row) => row.label), [RW.met, RW.noted, RW.found], "the receipt carries what he learned, in words");
  assert.deepEqual(rec.map((row) => row.lines), [["Loika, Tuikis"], ["a Loika calming a wary one, a Tuikis lighting her tail tip"], ["Hollow Tree, Cleft Stone, Reedpool, Windstep"]]);
  assert.ok(rec.every((row) => row.keep), "the three rows hold their place when the page is full");
  const one = learned((crate) => { crate.met = []; crate.habits = [2]; crate.landmarks = []; });
  const only = build(one).props.regions.learned;
  assert.deepEqual(Object.keys(only).sort(), ["habits", "picture"], "one row only: no empty headings");
  const none = learned((crate) => { crate.met = []; crate.habits = []; crate.landmarks = []; });
  assert.equal(none.ui.crate.receipt, true, "nothing learned: the page is skipped and the last lift goes to the receipt"); assert.equal(none.ui.crate.learned, false);
});

// The crate opens and he unpacks for many seconds: the pictures of where ✓ and ← go (the Nursery's group, or the room's) and the pod
// layers come in meanwhile, not at the press.
test("opening the crate asks for the Nursery's pictures and the pod layers at once; no pod: the room's", async () => {
  const ids = { pods: ["t-nursery", "t-capsule"], vivarium: ["t-room"] }, fetched = [];
  const names = ["t-nursery", "t-capsule", "t-room", "pod-large-shade", "pod-collection-shade"];
  const one = (id) => [id, { file: `g/${id}.png`, w: 4, h: 4, sha256: "0".repeat(64), group: "g" }];
  const index = { masters: Object.fromEntries(names.map(one)) };
  const fx = async (url) => {
    const f = url.pathname.split("/").pop();
    if (f === "index.json") return { ok: true, json: async () => index };
    fetched.push(f); throw new TypeError("not answered");
  };
  const loader = { fetch: fx, register() {}, place() {} };
  await loadMasters(new URL("http://x/m/"), { loader, groups: { screens: ids }, boot: [], order: [] }).catch(() => {});
  const { host: h, result: r } = dock(); showCrate(h, r, "home");
  await new Promise((done) => setImmediate(done));
  const asked = ["t-nursery", "t-capsule", "pod-large-shade", "pod-collection-shade"];
  assert.ok(asked.every((id) => fetched.some((f) => f.startsWith(id))), fetched.join());
  assert.ok(!fetched.some((f) => f.startsWith("t-room")), "the room's pictures are not asked for when pods come");
  fetched.length = 0;
  const none = dock({ change: (crate) => { crate.pods = []; } }); showCrate(none.host, none.result, "home");
  await new Promise((done) => setImmediate(done));
  assert.ok(fetched.some((f) => f.startsWith("t-room")) && !fetched.some((f) => f.startsWith("t-nursery")), fetched.join());
});

// homecoming-4: the last receipt is kept (one, the newest replaces it) and read again from Home's Last trip: ✓ and ← both name the Companion's page.
test("Last trip: the dock keeps the receipt; read again, its ✓ and ← come back to the Companion's page", () => {
  const crateSpec = ui("crate.json"), W = crateSpec.strings.receiptWords;
  const { host: h, result: r } = dock(); assert.equal(h.st.lastTrip, undefined);
  showCrate(h, r, "home");
  assert.equal(h.st.lastTrip.num, h.ui.crate.crate.num); assert.ok(h.st.lastTrip.things.length, "the receipt holds what came");
  const again = startCrate(structuredClone(h.st.lastTrip), { from: "bench", arrival: null, said: null }); toReceipt(again);
  const built = crateBuild({ st: h.st, ui: again, pods: Sg, metrics, frame: ui("frame.json") }, crateSpec);
  assert.equal(built.props.state, "receipt"); assert.equal(built.line.ok, W.toBench); assert.equal(built.line.back, crateSpec.strings.bench);  // homecoming-4c: the receipt is a record: the pods grown or let go are off the shelf, and it reads the same
  const podsOf = (built) => built.props.regions.receipt.rows.find((row) => /pod/i.test(row.label)).lines.join();
  const before = podsOf(built);
  h.st.tray = []; h.st.lastTrip.things.forEach((thing) => { assert.ok(thing.kind !== "pod" || thing.pod, "each pod is kept with its kind"); });
  const later = startCrate(structuredClone(h.st.lastTrip), { from: "bench", arrival: null, said: null }); toReceipt(later);
  assert.equal(podsOf(crateBuild({ st: h.st, ui: later, pods: Sg, metrics, frame: ui("frame.json") }, crateSpec)), before);
  // a receipt kept by the earlier head (ids only) still opens and shows what it can
  for (const thing of h.st.lastTrip.things) delete thing.pod;
  const old = startCrate(structuredClone(h.st.lastTrip), { from: "bench", arrival: null, said: null }); toReceipt(old);
  assert.equal(crateBuild({ st: h.st, ui: old, pods: Sg, metrics, frame: ui("frame.json") }, crateSpec).props.state, "receipt");
});

test("a cassette comes home in its crate: it is lifted with its picture and its words, named on the receipt and in the log, and the crate is never empty", () => {
  const crateSpec = ui("crate.json"), key = "7:3";
  const { host: g, result: rr } = dock({ pods: [1], change: (crate) => { crate.pods = []; crate.e = 0; crate.d = 0; crate.s = 0; crate.met = []; crate.cassettes = [key]; } });
  g.sv.cassettes = [{ no: 3, seed: 7, owner: 4, name: "mallow", words: ["saddle"], spot: 0, cassette: { species: "S01", looks: {} } }];
  S.keepCassettes(g.st, g.sv);   // the dock keeps it, as the Companion's offer says it with the crate
  showCrate(g, rr, "home");
  const things = g.ui.crate.crate.things;
  assert.deepEqual(things.map((thing) => thing.kind), ["cassette"]);
  assert.deepEqual(things[0].cassette, { key, name: "mallow", species: "S01", rare: false });
  assert.ok(g.st.log.some((line) => /Crate \d+ opened · 0 pods · .* · 1 cassette$/.test(line)), "the log writes one line for the taking");
  const build = () => crateBuild({ st: g.st, ui: g.ui.crate, pods: Sg, metrics, frame: ui("frame.json") }, crateSpec);
  assert.equal(build().props.state, "sealed"); assert.equal(build().line.subject, "One thing to unpack");
  crateIntent(g, "crate.next", "confirm");   // open
  let inside = build();
  assert.deepEqual(inside.props.regions.inside.tags, ["Mallow's cassette · Loika"]); assert.equal(inside.props.regions.inside.ring, "find");
  assert.equal(inside.line.ok, "Lift out the cassette");
  crateIntent(g, "crate.next", "confirm");   // lift
  inside = build();
  assert.deepEqual(inside.props.regions.inside.card.map((line) => line.text), ["Mallow's cassette · Loika", "On the Cassettes shelf"]);
  const picture = inside.requests.find((one) => one.kind === "casepic");
  assert.deepEqual([picture.master, picture.size, inside.props.regions.inside.lifted], ["cassette-case-cut", [114, 176], "cassette-case-cut:114x176"]);
  crateIntent(g, "crate.next", "confirm");   // the receipt (no kind met: no What you learned)
  const receipt = build();
  assert.equal(receipt.props.state, "receipt");
  assert.deepEqual(receipt.props.regions.receipt.rows.map((row) => [row.label, row.lines?.[0]]), [["A cassette", "Mallow's cassette · Loika"]]);
  assert.notEqual(receipt.line.subject, crateSpec.strings.more.none);
  assert.equal(g.st.cassettes.length, 1, "the shelf keeps it, as before");
});
