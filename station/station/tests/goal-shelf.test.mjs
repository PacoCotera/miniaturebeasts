// The breeding goal, part 3 (goal-rows.mjs, goal-hatch.mjs, goal-best.mjs; the walkthrough's pictures 4, 4b, 5, 5b and 7), on seed 1657's
// household with the saddle as the goal: the shelf marks the rows that reach it and gives a pair's odds, "your aim first" is the chip's
// own order, the hatch says if she got it, the Library's place holds the look and its best pair.
//   node --test station/station/tests/goal-shelf.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { household, settings } from "./fixtures/goal-household.mjs";
import { cross, frameOf } from "../src/genome.mjs";
import { setGoal, clearGoal } from "../src/goal.mjs";
import { goalReach, shelfRowsBy, ordersOf } from "../src/goal-rows.mjs";
import { goalHatch } from "../src/goal-hatch.mjs";
import { goalLine } from "../src/views/hatchcard-props.mjs";
import { bestPair } from "../src/goal-best.mjs";
import * as S from "../src/state.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { speciesBuild } from "../src/views/library-kind.mjs";
import { traitOf } from "../src/goal-block.mjs";
import { CROPS } from "../src/trait-crops.mjs";
import { registerPending } from "../../ui/assets.mjs";

const here = import.meta.dirname, specs = path.resolve(here, "../../ui/specs/station");
const load = (name) => JSON.parse(readFileSync(path.join(specs, name), "utf8"));
const pods = load("pods.json"), frameSpec = load("frame.json"), library = load("library.json"), hatchcard = load("hatchcard.json");
const metrics = JSON.parse(readFileSync(path.resolve(here, "../../../tools/station-face/metrics.json"), "utf8"));
for (const id of Object.values(CROPS.S01.cards.markings.masters)) registerPending({ id, w: 304, h: 312, file: `x/${id}.png` });
const sv = { v: 8, mibis: [], trips: [], carried: [], bay: [], turn: 3 };
const keysOf = (st) => shelfRowsBy(st, "newest").map((row) => row.key);
const look = pods.strings.goal.look, saddle = (st) => setGoal(st, "S01", "markings", "saddle") ?? st;
const shelf = (st, order) => {
  const ui = { view: "nursery", order }, built = podsBuild({ st, sv, settings, ui, now: 5_000_000, metrics, frameSpec }, pods);
  return { texts: built.page.scale.texts.map((one) => one.text), rows: built.requests.find((one) => one.kind === "nursery").rows };
};

test("shelf: the rows that reach the saddle carry one mark; a pair gives its odds; the order is the one he chose", () => {
  const st = saddle(household()), rows = shelfRowsBy(st, "newest"), reach = rows.map((row) => goalReach(st, row));
  assert.deepEqual(rows.map((row) => row.key), keysOf(st), "the goal does not reorder the rows");
  const { rows: pics, texts } = shelf(st, "newest"), marked = pics.filter((pic) => pic.goal);
  assert.equal(marked.length, reach.filter(Boolean).length, "one mark for every row that reaches it");
  assert.ok(reach.some((one) => one?.share === 0.25) && reach.some((one) => one?.share === null), "a 1 in 4 pair and the wild Loika");
  assert.equal(marked[0].goal.id, pods.regions.page.nursery.shelf.goal.id);
  assert.ok(texts.includes("1 in 4 · 2 pods"), texts.join("|"));
  assert.equal(rows.filter((row, at) => !reach[at] && row.kind === "pair").length, 1, "Tita + Simba cannot land it: no mark");
});

test("the chip: 'your aim first' exists only while a goal is set; rows that reach it first, then the usual order", () => {
  const st = household();
  assert.deepEqual(ordersOf(st), ["newest", "parents"]);
  assert.deepEqual(ordersOf(saddle(st)), ["newest", "parents", "goal"]);
  const reach = shelfRowsBy(st, "goal").map((row) => (goalReach(st, row) ? 1 : 0));
  assert.deepEqual(reach, [...reach].sort().reverse(), "the rows that reach it come first");
  assert.ok(shelf(st, "goal").texts.includes(pods.strings.nursery.orderGoal));
  clearGoal(st, "S01");
  assert.deepEqual(shelfRowsBy(st, "goal").map((row) => row.key), keysOf(st), "no goal: the usual order");
  assert.ok(shelf(st, "goal").texts.includes(pods.strings.nursery.orderNewest), "a chip left on 'goal' reads newest once it is dropped");
});

// a young of Tita + Kenya the engine reads as wearing the saddle (or not), made by its own cross
const rngOf = (seed) => () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let mix = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  mix ^= mix + Math.imul(mix ^ (mix >>> 7), 61 | mix);
  return ((mix ^ (mix >>> 14)) >>> 0) / 2 ** 32;
};
function youngOf(st, wears) {
  const frame = frameOf("S01"), [tita, kenya] = st.mibis;
  for (let seed = 1; seed < 400; seed++) {
    const genome = cross(frame, tita, kenya, { rng: rngOf(seed), kinship: 0 });
    const young = { ...kenya, id: "young" + seed, name: "pip", genome };
    if (goalHatch(st, young).worn === wears) return young;
  }
  throw new Error("no such young");
}
const said = (hatch) => goalLine(hatchcard.strings, hatch, look, "Loika");

test("hatch: she wears it -> the mark and the line, 'the first' only when none of yours does", () => {
  const st = saddle(household()), hit = youngOf(st, true), first = goalHatch(st, hit);
  assert.equal(first.worn, true);
  assert.equal(first.first, true, "none of the three wears the saddle: she is the first");
  assert.deepEqual(said(first), { text: "Your aim: she wears the saddle, the first of your Loikas.", mark: "goal-mark-20" });
  st.mibis.push({ ...hit, id: "sister" });
  const second = goalHatch(st, hit);
  assert.equal(second.first, false, "one of yours wears it now");
  assert.deepEqual(said(second), { text: "Your aim: she wears the saddle.", mark: "goal-mark-20" });
  assert.deepEqual(st.aim.S01.pin, { trait: "markings", look: "saddle" }, "the goal stays set after a hit");
});

test("hatch: she misses -> no mark, and that she carries it; no goal: no line", () => {
  const st = saddle(household()), missed = goalHatch(st, youngOf(st, false)), line = said(missed);
  assert.equal(line.mark, "");
  assert.equal(line.text, missed.carries ? "Your aim: not this time. She carries the saddle." : "Your aim: not this time.");
  clearGoal(st, "S01");
  assert.equal(goalHatch(st, youngOf(saddle(household()), true)), null, "no goal: no reading");
  assert.deepEqual(said(null), { text: "", mark: "" });
});

test("library: the place is named by the feature; with a goal it holds the card, the mark, the name and the best pair", () => {
  const st = household(), ui = { species: "S01", state: "board", open: null, cur: null, l2: {} };
  const page = () => speciesBuild({ st, sv, settings, ui, metrics }, library, frameSpec, pods);
  const picture = (built) => built.requests.find((one) => one.kind === "pageboard");
  const words = (built) => built.props.regions.page.texts.map((one) => one.text);
  const before = page();
  assert.ok(words(before).includes(pods.strings.goal.head));
  assert.equal(picture(before).marks.length, 0);
  const best = bestPair(saddle(st), "S01"), after = page();
  assert.equal(best.share, 0.25);
  assert.equal(best.names.length, 2);
  assert.ok(words(after).includes("the saddle") && words(after).includes(`1 in 4 from ${best.names.join(" + ")}`), words(after).join("|"));
  assert.equal(picture(after).marks.length, 1);
  assert.equal(picture(after).alone.length, picture(before).alone.length + 1);
  assert.ok(!words(after).includes(pods.strings.goal.bestPairWhen));
  for (const mibi of st.mibis) if (best.names.includes(S.cap(mibi.name))) mibi.rests = true;
  assert.ok(words(page()).includes(pods.strings.goal.bestPairWhen), words(page()).join("|"));
  clearGoal(st, "S01");
  assert.equal(picture(page()).marks.length, 0);
});
