// The Station's held small faults (station-held-smalls-1), on seed 1657's household: a waiting young drawn in her capsule,
// the hints, her board's names, her page's line, the single-point green, the arrival's pill and the Map room's marks.
//   node --test station/station/tests/held-smalls.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { household, settings } from "./fixtures/goal-household.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { registerPending } from "../../ui/assets.mjs";
import { pairingPicture } from "../src/nursery-pictures.mjs";
import { shelfRowsBy, goalReach } from "../src/goal-rows.mjs";
import { setGoal } from "../src/goal.mjs";
import { arrivalView } from "../src/views/arrival-props.mjs";
import * as S from "../src/state.mjs";
import { frameOf } from "../src/genome.mjs";

const specs = path.resolve(import.meta.dirname, "../../ui/specs/station");
const load = (name) => JSON.parse(readFileSync(path.join(specs, name), "utf8"));
const pods = load("pods.json"), frameSpec = load("frame.json");
const metrics = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../../tools/station-face/metrics.json"), "utf8"));
const sv = { v: 8, mibis: [], trips: [], carried: [], bay: [], turn: 3 };
const aimedHousehold = () => { const st = household(); setGoal(st, "S01", "markings", "saddle"); return st; };
const build = (st, ui) => podsBuild({ st, sv, settings, ui, now: 5_000_000, metrics, frameSpec }, pods);

test("item 1: a young who waits in her capsule is drawn in it, door closed, named 'Name · to move'", () => {
  const st = household(), young = st.mibis[0];
  st.caps = [{ young: young.id }, null, null];
  const b = build(st, { view: "nursery", order: "newest" });
  const texts = b.page.scale.texts.map((t) => t.text);
  assert.ok(texts.includes(`${young.name[0].toUpperCase()}${young.name.slice(1)} · to move`), texts.join(" | "));
  const stage = b.requests.find((r) => r.kind === "nursery"), cap = stage.caps[0];
  assert.equal(cap.state, "young");
  assert.ok(cap.young && cap.young.id, "her picture stands in the capsule");
  assert.equal(cap.layers.door, undefined, "no open door");
  assert.equal(stage.caps[1].young, null, "an empty capsule holds no one");
});

test("item 2: a chapter's screen says what ✓ does while the lens can still be pointed there, in the hint's place", () => {
  const st = household(), her = st.mibis[0], ui = { view: "room", page: her.id, at: "scale", lane: 0, trait: 0 };
  const hint = pods.regions.page.scale.hint;
  const said = () => build(st, ui).page.scale.texts.find((t) => t.text === pods.strings.read.hintLens);
  const before = said();
  assert.ok(before, "the lens can still be pointed at her first trait");
  assert.deepEqual([before.x, before.base, before.align], [hint.right, hint.baseline, "r"]);
  assert.deepEqual(build(st, ui).requests.find((r) => r.kind === "pagescale").hintKey, hint.key);
  const ch = frameOf(S.speciesOf(her)).chapters[0];
  S.pageLens(st, her, ch.id, ch.traits[0].id);
  assert.equal(said(), undefined, "the lens is used: the hint goes");
});

test("item 3: her board's 'hers alone' names each look as a card does, with its small picture, or the name alone", () => {
  const st = household(), Al = pods.regions.page.herBoard.alone;
  const ui = (mibi) => ({ view: "room", page: mibi.id, at: "board" });
  const all = st.mibis.map((mibi) => {
    const b = build(st, ui(mibi));
    return { texts: b.page.scale.texts, alone: b.requests.find((r) => r.kind === "pageboard").alone };
  });
  const isName = (t) => t.base < 420 && t.x >= Al.x && t.text !== pods.strings.read.boardAlone && t.role === Al.role;
  const names = all.flatMap((one) => one.texts.filter(isName));
  assert.ok(names.length >= 2, "the household has looks that are hers alone");
  for (const t of names) assert.doesNotMatch(t.text, /^\d+$/, "never a bare number: " + t.text);
  const pictured = Al.x + Al.d + Al.gap;
  const counted = names.find((t) => t.text === "Signature count 2");
  assert.equal(counted?.x, pictured, "a look with a card picture: the picture, then its name");
  assert.ok(names.some((t) => t.text === "Thrifty efficiency" && t.x === Al.x), "a look with no card picture: the name alone");
});

test("item 4: the line under her name is her kind and where she is from, or of whom; the copies are not on it", () => {
  const st = household(), page = (mibi) => build(st, { view: "room", page: mibi.id, at: "rail", lane: 0 }).page.origin;
  const [tita, kenya] = st.mibis;
  tita.from = { n: 0, g: "meadow", how: "found" };
  assert.equal(page(tita), "Loika · from the meadow");
  kenya.from = { n: 0, of: ["tita", "simba"], how: "bred" };
  assert.equal(page(kenya), "Loika · of Tita and Simba");
  assert.doesNotMatch(page(kenya), /of 2/);
});

test("item 5: where both parents are alike the stretch draws its green as a short mark at the one point", () => {
  const W = 530, H = 600, bar = { id: "x", x: 200, y: 300, w: 170, h: 12, range: [286, 286], marks: [], d: 26 };
  const px = pairingPicture({ size: [W, H], stands: [], names: [], bars: [bar], cards: [], ok: null });
  const at = (x, y) => Array.from(px.subarray((y * W + x) * 4, (y * W + x) * 4 + 4));
  const green = ([r, g, b]) => g > r + 40 && g > b + 40;
  assert.ok(green(at(286, 306)), "green on the bar at the point: " + at(286, 306));
  assert.ok(green(at(286, 300 - 2)), "the mark stands taller than the track");
  assert.ok(!green(at(300, 306)), "and no wider than a short mark");
  const wide = pairingPicture({ size: [W, H], stands: [], names: [], bars: [{ ...bar, range: [250, 320] }], cards: [], ok: null });
  assert.ok(green(Array.from(wide.subarray((306 * W + 286) * 4, (306 * W + 286) * 4 + 4))), "a real range is still a green stretch");
});

test("item 6: the arrival card's look new to you is the gold pill of the shelf's tag, not coloured text", () => {
  const st = household(), region = pods.regions.page.nursery, shelf = shelfRowsBy(st, "newest").find((row) => row.isNew);
  assert.ok(shelf, "the household has a pod that brings a look new to you");
  const arrival = { at: 0, first: 0, count: 1, tally: {}, ids: shelf.ids, places: [], keys: [] }, texts = [];
  const shown = arrivalView(st, arrival, region, pods.strings.nursery, { text: (...a) => texts.push(a), podId: () => "pod", also: "" });
  assert.ok(shown.fresh, "a pill box [x, y, w, h]");
  const [x, y, w, h] = shown.fresh, tag = region.shelf.tag, said = texts.find((t) => t[0] === "new to you" || t[0].startsWith("new: "));
  assert.ok(said, "the pill's word: " + texts.map((t) => t[0]).join(" | "));
  assert.deepEqual([said[1], said[2], said[3], said[4], h], [x, region.arrival.fresh.baseline, tag.role, "c", tag.h]);
  assert.ok(!texts.some((t) => /new to you$/.test(t[0]) && t[0] !== "new to you"), "no more '<look>: new to you' text");
});

test("item 7: the nursery's arrival stage carries the aim's mark after the title of a pod that can carry the aim", () => {
  const st = aimedHousehold(), row = shelfRowsBy(st, "newest").find((one) => goalReach(st, one));
  const arrival = { at: 0, first: 0, count: 1, tally: {}, ids: row.ids, places: [], keys: [] };
  const stage = build(st, { view: "nursery", order: "newest", arrival }).requests.find((r) => r.kind === "nursery");
  assert.equal(stage.arrival.goal?.id, "goal-mark-20");
  const plain = shelfRowsBy(st, "newest").find((one) => !goalReach(st, one));
  const other = build(st, { view: "nursery", order: "newest", arrival: { ...arrival, ids: plain.ids } }).requests.find((r) => r.kind === "nursery");
  assert.equal(other.arrival.goal, null, "a pod that cannot carry it has no mark");
});
