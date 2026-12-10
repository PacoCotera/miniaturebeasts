// The dock's arrival in the Nursery (station step 6, the accepted picture 8): the crates open at the dock, the pods go to the shelf, the Nursery opens on "Home again" over the rows that came home; ✓ To the shelf ends it with the
// ring on the first new row. A dock with no pods opens no screen. The crate and the Bay are no longer where the dock goes.
//   node --test station/station/tests/arrival-nursery.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import * as N from "../src/nursery.mjs";
import { podsProps } from "../src/views/pods-props.mjs";
import { startShow } from "../src/intents/arrival.mjs";
import { nurseryIntent } from "../src/intents/nursery.mjs";
import { createFocus } from "../../ui/focus.mjs";
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url)), ui = (f) => JSON.parse(readFileSync(path.resolve(here, "../../ui/specs/station", f), "utf8"));
const spec = ui("pods.json"), frame = ui("frame.json"), Sg = spec.strings.nursery;
setFrames(readdirSync(path.resolve(here, "../../species/frames")).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.resolve(here, "../../species/frames", f), "utf8"))).filter((f) => !f.species?.sealed));
const settings = { ...S.DEFAULT_SETTINGS }, T0 = Date.UTC(2026, 10, 22, 12);
const podOf = (i, g, gs) => ({ id: "p" + i, sp: 0, g, how: "calm", gs, k: null });
const crate = (n, pods, e = 0, samples) => ({ id: "x" + n, n, turn: n, at: 0, e, d: 0, s: 0, pods, met: [], explored: 5, of: 20, lines: [], ...(samples ? { samples } : {}) });

// The dock as the game runs it (the crates cross), then the host's call into the arrival.
function dock(crates, mibis = 0) {
  const st = S.freshSt("w1", 0, T0); S.normalize(st, T0);
  if (mibis) S.seedAdults(st, "S01", 5, mibis, settings);
  const sv = { v: 8, seed: 7, wid: "w1", turn: 1, bay: crates, mibis: [], with: null, tier: 1, shield: 3 };
  const r = S.dockKey(st, sv, settings, T0), said = [], going = [];
  const h = { st, sv, settings, ui: { pods: {}, screen: "home", inc: {}, hab: {}, home: {}, viv: {}, cargo: {} }, specs: { pods: spec, cargo: { strings: { empty: "Nothing came back" } }, habitat: { strings: { watchHabits: {}, watchPlate: "" } } }, now: () => T0, save() {}, say: (t) => said.push(t), play() {}, at() {}, goto: (s) => { going.push(s); h.ui.screen = s; }, said, going, motion: () => false, holding: () => false };
  return { h, r };
}
const texts = (h) => podsProps({ st: h.st, settings, ui: { view: "nursery", focus: createFocus({}, null), ...h.ui.pods }, focus: null, now: T0 }, spec, frame).props.regions.page.scale.texts.map((t) => t.text);

test("one pod comes home: it is on the shelf, the Nursery opens on the arrival, and the Bay is not where the dock goes", () => {
  const { h, r } = dock([crate(1, [podOf(0, "pond", 11)])]);
  startShow(h, r, "home");
  assert.equal(h.st.tray.length, 1, "the pod is on the shelf"); assert.deepEqual(h.going, ["pods"], "the Nursery, never the Bay");
  assert.equal(h.ui.pods.arrival.n, 1); assert.equal(S.bayCrates(h.st).length, 0, "the crate is opened");
  const t = texts(h); assert.ok(t.includes(Sg.homeAgain), t.join(" | ")); assert.ok(t.includes("from the pond edge, with one pod"), t.join(" | ")); assert.ok(t.includes(Sg.toShelf));
  assert.ok(!t.includes(Sg.title), "the head is Home again, not Nursery");
});

test("several pods from two places: the head counts them and names where from; each origin is a row", () => {
  const { h, r } = dock([crate(1, [podOf(0, "pond", 11), podOf(1, "meadow", 12)])]);
  startShow(h, r, "home");
  assert.equal(h.ui.pods.arrival.n, 2); assert.equal(h.ui.pods.arrival.keys.length, 2);
  assert.ok(texts(h).includes("from the pond edge and the meadow, with two pods"), texts(h).join(" | "));
});

test("✓ puts every pod on the shelf and leaves the ring on the first row that is new to him, else on the first that came", () => {
  for (const mibis of [0, 3]) {
    const { h, r } = dock([crate(1, [podOf(0, "pond", 11), podOf(1, "meadow", 12), podOf(2, "rock", 13)])], mibis);
    startShow(h, r, "home");
    const keys = h.ui.pods.arrival.keys, rows = N.shelfRows(h.st, "newest"), at = rows.findIndex((x) => x.isNew && keys.includes(x.key));
    nurseryIntent(h, "room", "confirm");
    assert.equal(h.ui.pods.arrival, null, "the arrival is over"); assert.equal(h.ui.screen, "pods", "he is in the Nursery");
    assert.deepEqual(h.ui.pods.ring, { z: "shelf", i: at >= 0 ? at : rows.findIndex((x) => keys.includes(x.key)) });
    assert.equal(h.st.tray.length, 3, "nothing left the shelf");
    if (!mibis) assert.equal(at, 0, "with no mibi of his own every look is new to him");
  }
});

test("what else the crates carry arrives as today and is said in one line under the head", () => {
  const { h, r } = dock([crate(1, [podOf(0, "pond", 11)], 3, [{ id: "s0", habit: "calm", item: "x", chapter: "c" }])]);
  const e0 = h.st.e; startShow(h, r, "home");
  assert.equal(h.st.e, e0 + 3, "the Energy joins the counter"); assert.equal(h.st.samples.length, 1, "the sample waits for the bench");
  assert.ok(texts(h).some((x) => x === "Also home: 3 Energy, 1 sample"), texts(h).join(" | "));
});

test("a dock with no pods and no crates opens no screen", () => {
  const none = dock([]); startShow(none.h, none.r, "home"); assert.deepEqual(none.h.going, []); assert.equal(none.h.ui.pods.arrival, undefined);
  const noPods = dock([crate(1, [], 4)]); startShow(noPods.h, noPods.r, "home");
  assert.deepEqual(noPods.h.going, [], "a crate with no pod opens no screen"); assert.equal(noPods.h.said[0], "Also home: 4 Energy", "its supplies are still said, and arrive");
});

test("← leaves the arrival the way he came; the pods stay on the shelf", () => {
  const { h, r } = dock([crate(1, [podOf(0, "pond", 11)])]);
  startShow(h, r, "home"); nurseryIntent(h, "room", "back");
  assert.equal(h.ui.pods.arrival, null); assert.equal(h.ui.screen, "home"); assert.equal(h.st.tray.length, 1);
});
