// The dock's arrival in the Nursery (station step 6, the accepted picture 8): the crates open at the dock, the pods go to the shelf, the
// Nursery opens on "Home again" over the rows that came home; ✓ To the shelf ends it with the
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

const here = path.dirname(fileURLToPath(import.meta.url));
const ui = (file) => JSON.parse(readFileSync(path.resolve(here, "../../ui/specs/station", file), "utf8"));
const spec = ui("pods.json"), frame = ui("frame.json"), Sg = spec.strings.nursery;
const framesDir = path.resolve(here, "../../species/frames");
const frames = readdirSync(framesDir).filter((file) => file.startsWith("species-")).map((file) => JSON.parse(readFileSync(path.resolve(framesDir, file), "utf8")));
setFrames(frames.filter((frame) => !frame.species?.sealed));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided" }, T0 = Date.UTC(2026, 10, 22, 12);

// The dock as the game runs it: crates made by the game's own seedCrate (a pod each, from a place of its own, 3 Energy, 3 Data, 4
// Essence), the dock crosses them, then the host's call into the arrival.
// `change` edits the crates before the dock (their pods, their samples).
function dock({ pods = [1], mibis = 0, change = () => {} } = {}) {
  const st = S.freshSt("w1", 0, T0); S.normalize(st, T0);
  if (mibis) S.seedAdults(st, "S01", 5, mibis, settings);
  pods.forEach((count, i) => change(S.seedCrate(st, "S01", count, 4242 + i, T0).crate));
  const sv = { seed: 7, wid: "w1", turn: 1, bay: [], mibis: [], with: null, tier: 1, shield: 3 };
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
const placeWord = (place) => "the " + S.PLACE_WORD[place];

test("one pod comes home: it is on the shelf, the Nursery opens on the arrival, and the Bay is not where the dock goes", () => {
  const { host: h, result: r } = dock();
  startShow(h, r, "home");
  assert.equal(h.st.tray.length, 1, "the pod is on the shelf"); assert.deepEqual(h.going, ["pods"], "the Nursery, never the Bay");
  assert.equal(h.ui.pods.arrival.count, 1); assert.equal(S.bayCrates(h.st).length, 0, "the crate is opened");
  const said = texts(h), from = placeWord(h.st.tray[0].g);
  assert.ok(said.includes(Sg.homeAgain), said.join(" | "));
  assert.ok(said.includes(`from ${from}, with one pod`), said.join(" | "));
  assert.ok(said.includes(Sg.toShelf));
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

test("what else the crates carry arrives as today and is said in one line under the head", () => {
  const { host: h, result: r } = dock({ change: (crate) => { crate.samples = [{ id: "s0", habit: "calm", item: "x", chapter: "c" }]; } });
  const energy = h.st.e; startShow(h, r, "home");
  assert.equal(h.st.e, energy + 3, "the Energy joins the counter"); assert.equal(h.st.samples.length, 1, "the sample waits for the bench");
  assert.ok(texts(h).some((line) => line === "Also home: 3 Energy, 3 Data, 4 Essence, 1 sample"), texts(h).join(" | "));
});

test("a dock with no pods and no crates opens no screen", () => {
  const none = dock({ pods: [] }); startShow(none.host, none.result, "home");
  assert.deepEqual(none.host.going, []); assert.equal(none.host.ui.pods.arrival, undefined);
  const noPods = dock({ change: (crate) => { crate.pods = []; } }); startShow(noPods.host, noPods.result, "home");
  assert.deepEqual(noPods.host.going, [], "a crate with no pod opens no screen");
  assert.equal(noPods.host.said[0], "Also home: 3 Energy, 3 Data, 4 Essence", "its supplies are still said, and arrive");
});

test("← leaves the arrival the way he came; the pods stay on the shelf", () => {
  const { host: h, result: r } = dock();
  startShow(h, r, "home"); nurseryIntent(h, "room", "back");
  assert.equal(h.ui.pods.arrival, null); assert.equal(h.ui.screen, "home"); assert.equal(h.st.tray.length, 1);
});
