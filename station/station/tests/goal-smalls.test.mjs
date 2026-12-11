// The breeding aim's small fixes (goal-smalls-1) on seed 1657's household with the saddle as the aim: the Nursery shelf keeps the order he
// chose after a reload, a pod that can carry the aim shows its small mark on the pod page and the arrival card, ✓ on another mibi's tile
// up close makes her the one shown.
//   node --test station/station/tests/goal-smalls.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { household, settings } from "./fixtures/goal-household.mjs";
import { setGoal } from "../src/goal.mjs";
import { shelfRowsBy, goalReach } from "../src/goal-rows.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { arrivalView } from "../src/views/arrival-props.mjs";
import { intent as habitatIntent } from "../src/intents/habitat.mjs";
import { openNursery, nurseryIntent } from "../src/intents/nursery.mjs";
import { G, UI, SPECS } from "../src/game.mjs";
import { createHost } from "../src/host.mjs";
import "./fixtures/rooms.mjs";
import { registerPending } from "../../ui/assets.mjs";
import { CROPS } from "../src/trait-crops.mjs";

const specs = path.resolve(import.meta.dirname, "../../ui/specs/station");
const load = (name) => JSON.parse(readFileSync(path.join(specs, name), "utf8"));
const pods = load("pods.json"), frameSpec = load("frame.json");
const metrics = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../../tools/station-face/metrics.json"), "utf8"));
for (const k of ["frame", "pods", "home", "cargo", "vivarium", "habitat", "namer", "panel"]) {
  SPECS[k] = JSON.parse(readFileSync(path.join(specs, k + ".json"), "utf8"));
}
for (const id of Object.values(CROPS.S01.cards.markings.masters)) registerPending({ id, w: 304, h: 312, file: `x/${id}.png` });
const sv = { v: 8, mibis: [], trips: [], carried: [], bay: [], turn: 3 };
const aimed = () => { const st = household(); setGoal(st, "S01", "markings", "saddle"); return st; };

test("the shelf order he chose is kept in the save: a Nursery opened after a reload is on it", () => {
  const st = aimed(); G.st = st; G.sv = { ...sv, st }; UI.screen = "home"; UI.idle = false;
  const h = createHost({ send: () => {}, nowMs: () => 0, light: () => "day", key: () => {} }); h.save = () => {};
  openNursery(h); assert.equal(UI.pods.order, "newest");
  nurseryIntent(h, "shelf.0", "step:right"); nurseryIntent(h, "shelf.0", "step:right");
  assert.equal(UI.pods.order, "goal", "the pad stepped to your aim first");
  UI.pods.order = undefined; openNursery(h);   // a reload: the page's own state is gone, the save is not
  assert.equal(UI.pods.order, "goal");
  delete st.aim; UI.pods.order = undefined; openNursery(h);
  assert.equal(UI.pods.order, "newest", "an order the chip no longer offers falls back to newest");
});

test("the pod page: a pod that reaches the aim carries its small mark, one that does not carries none", () => {
  const st = aimed(), rows = shelfRowsBy(st, "newest");
  const page = (row) => {
    const ui = { view: "pod", podKey: row.key, order: "newest" };
    return podsBuild({ st, sv, settings, ui, now: 5_000_000, metrics, frameSpec }, pods).requests.find((one) => one.kind === "podpage");
  };
  const hit = rows.find((row) => goalReach(st, row)), miss = rows.find((row) => !goalReach(st, row));
  assert.equal(page(hit).goal.id, "goal-mark-20");
  assert.equal(page(miss).goal, null);
});

test("the arrival card: the same mark after the title of a pod that reaches the aim", () => {
  const st = aimed(), region = pods.regions.page.nursery, row = shelfRowsBy(st, "newest").find((one) => goalReach(st, one));
  const arrival = { at: 0, first: 0, count: 1, tally: {}, ids: row.ids, places: [], keys: [] };
  const put = { text() {}, podId: () => "pod", also: "" };
  const shown = arrivalView(st, arrival, region, pods.strings.nursery, put);
  assert.equal(shown.goal?.id, "goal-mark-20");
});

test("one mibi up close: ✓ on another mibi's tile makes her the one shown, and her menu is the ring's way on from there", () => {
  const st = household(); G.st = st; G.sv = { ...sv, st }; UI.screen = "habitat"; UI.idle = false;
  const h = createHost({ send: () => {}, nowMs: () => 0, light: () => "day", key: () => {} }); h.save = () => {};
  const [first, second] = st.mibis; UI.hab.id = first.id;
  habitatIntent(h, "tile." + second.id, "confirm");
  assert.equal(UI.hab.id, second.id, "she is the one shown");
  assert.equal(UI.hab.f, "tile." + second.id, "the ring stays on her tile; ▲ then walks up to her own menu");
});
