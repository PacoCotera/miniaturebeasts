// The Map room's row (✓ on a place): its items and their order (map-room.mjs), the intents that open it, move in it, cancel it and set
// from it, the writes through the Station's two plan acts into the shared file with the cap of eight, and the props the view gives the
// face.
//   node --test station/station/tests/map-room-row.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { dispatch } from "../src/intents/index.mjs";
import { open, focus } from "../src/intents/map.mjs";
import { map_pane_now } from "../src/map-pane.mjs";
import { mapBuild } from "../src/views/map-props.mjs";
import { row_items, row_shape, mark_in } from "../src/map-room.mjs";
import { files, save_made, dock_doc } from "./fixtures/map-doc.mjs";
import { own_marks_new, own_marks_put } from "../../../src/state/own-marks.mjs";
import { MARK_DISC, MARK_CROSS, MARKS_MAX } from "../../../src/data/map.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), specs = path.resolve(here, "../../ui/specs/station");
const spec = JSON.parse(readFileSync(path.join(specs, "map.json"), "utf8"));

test("the row is the target first, then the four shapes; on the target's own place the first item clears it", () => {
  assert.deepEqual(row_items(40, -1), ["target", "mark.0", "mark.1", "mark.2", "mark.3"]);
  assert.deepEqual(row_items(40, 41), ["target", "mark.0", "mark.1", "mark.2", "mark.3"], "another place is the target");
  assert.deepEqual(row_items(40, 40), ["clear", "mark.0", "mark.1", "mark.2", "mark.3"]);
  assert.deepEqual(["target", "clear", "mark.0", "mark.3"].map(row_shape), [-1, -1, 0, 3]);
});

const spec_of = (marks, cell) => Object.values(mark_in(marks, cell, MARK_CROSS));   // [cell, x, y, shape]
test("a mark set at home takes the tile of the mark the place already holds, else the middle of the place", () => {
  const marks = own_marks_new();
  assert.deepEqual(spec_of(marks, 7), [7, 12, 14, MARK_CROSS]);
  own_marks_put(marks, 7, 3, 5, MARK_DISC);
  assert.deepEqual(spec_of(marks, 7), [7, 3, 5, MARK_CROSS]);
  assert.deepEqual(spec_of(marks, 8), [8, 12, 14, MARK_CROSS]);
});

// The room as the face drives it, on a real docked save: the shared file's document is the host's `sv`, saves are counted.
async function room() {
  const { text, cells } = await save_made((c) => [[c[0], 4, 4, 9, 9]]);
  const doc = dock_doc(text);
  const ui = { screen: "bench", bench: { f: "door" }, home: { f: "room" }, map: null };
  const h = { st: doc.st, sv: doc, ui, saves: 0, goto: (s) => { ui.screen = s; }, save: () => { h.saves++; } };
  open(h);
  const came = async (was) => {
    for (let i = 0; i < 400 && (!ui.map.pane || ui.map.pane.id === was); i++) {
      map_pane_now(ui.map, doc);
      await new Promise((r) => setTimeout(r, 25));
    }
    return ui.map.pane.id;
  };
  let id = await came(null);
  const press = async (target, verb) => {
    dispatch(h, { screen: "map", target, verb });
    if (ui.map.pane) { map_pane_now(ui.map, doc); id = await came(id); }
  };
  return { h, doc, ui, cells, press, view: () => mapBuild({ ui: ui.map, pane: ui.map.pane }, spec) };
}

test("✓ opens the row on the cursor's place; ← puts it away and stays in the room; nothing opens before the cursor", async () => {
  const r = await room();
  await r.press("pane", "confirm");
  assert.equal(r.ui.map.pick, null, "no cursor yet");
  r.ui.map.cursor = r.cells[0];
  await r.press("pane", "confirm");
  assert.deepEqual(r.ui.map.pick, { cell: r.cells[0], item: "target" });
  const body = r.view();
  assert.deepEqual(body.props.regions.row.items.map((item) => item.id), ["target", "mark.0", "mark.1", "mark.2", "mark.3"]);
  assert.equal(body.props.focus.cur, "target");
  assert.equal(body.requests.length, 2, "the pane and the row's picture");
  assert.equal(body.line.back, spec.strings.rowBack);
  focus(r.h, "mark.1");
  dispatch(r.h, { screen: "map", target: "target", verb: "back" });
  assert.equal(r.ui.map.pick, null, "cancelled");
  assert.equal(r.ui.screen, "map", "← only puts the row away");
  assert.equal(r.doc.st.plan, undefined, "nothing was written");
  assert.equal(r.h.saves, 0);
});

test("✓ ✓ sets the target, which on the place he stands in has no way; ✓ on its place first offers to clear it", async () => {
  const r = await room();
  r.ui.map.cursor = r.cells[0];
  await r.press("pane", "confirm");
  await r.press("target", "confirm");
  assert.equal(r.ui.map.pick, null, "the row is away");
  assert.equal(r.doc.st.plan.target, r.cells[0], "through station_plan_target");
  assert.equal(r.doc.st.plan.dockN, 1, "the plan of this dock");
  assert.equal(r.h.saves, 1);
  const card = r.view().props.regions.card;
  assert.doesNotMatch(card.lines.join("\n"), /crossing|No way/, "the target is the place the walk stands in: it is here, no way and no price");
  assert.equal(card.kicker, spec.strings.rowTarget, "the target's card is headed by the target's word");
  await r.press("pane", "confirm");
  assert.equal(r.ui.map.pick.item, "clear");
  await r.press("clear", "confirm");
  assert.equal(r.doc.st.plan.target, -1, "cleared");
  await r.press("pane", "confirm");
  assert.equal(r.ui.map.pick.item, "target", "and the place offers it again");
});

test("✓ ▶ ✓ drops a shape; the ninth takes the oldest's place; a place that holds a mark takes the new shape", async () => {
  const r = await room();
  r.ui.map.cursor = r.cells[0];
  await r.press("pane", "confirm");
  focus(r.h, "mark.0");
  await r.press("mark.0", "confirm");
  const planned = () => {   // [cell, shape] of each mark, from the plan as the next picture reads it
    const list = r.ui.map.pane.input.made.game.own_marks;
    return Array.from({ length: list.count }, (_, i) => [list.cell[i], list.shape[i]]);
  };
  assert.deepEqual(planned(), [[r.cells[0], MARK_DISC]], "through station_plan_mark");
  await r.press("pane", "confirm");
  focus(r.h, "mark.3");
  await r.press("mark.3", "confirm");
  assert.deepEqual(planned(), [[r.cells[0], MARK_CROSS]], "the cross took the disc's place");
  r.ui.map.pick = { cell: r.cells[0], item: "target" };
  const listed = r.view().props.regions.card;
  assert.equal(listed.kicker, "Your marks · 1 of 8", "the row's card lists them");
  assert.deepEqual(listed.glyphs, [MARK_CROSS], "each with its own shape in front of it");
  assert.equal(listed.picture, "mappane-markrow", "cut from the row's picture");
  r.ui.map.pick = null;
  for (let i = 1; i <= MARKS_MAX; i++) {
    r.ui.map.cursor = r.cells[0] + i;
    await r.press("pane", "confirm");
    focus(r.h, "mark.0");
    await r.press("mark.0", "confirm");
  }
  const last = planned();
  assert.equal(last.length, MARKS_MAX, "eight at most");
  assert.deepEqual(last[0], [r.cells[0] + 1, MARK_DISC], "the cross in the first place, the oldest, went to make room");
  assert.deepEqual(last[MARKS_MAX - 1], [r.cells[0] + MARKS_MAX, MARK_DISC], "the newest is last");
});
