// The breeding goal, part 2 (goal-pairing.mjs; the walkthrough's pictures 3 and 3b): while a goal is set the pairing screen says it in
// place of the game's aim: the chips on the faces, one mark on the look's card, the odds and "carries it"; her page's lines name it too.
//   node --test station/station/tests/goal-pairing.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { household, settings } from "./fixtures/goal-household.mjs";
import * as S from "../src/state.mjs";
import { cross, frameOf, wornLooks } from "../src/genome.mjs";
import { setGoal, clearGoal } from "../src/goal.mjs";
import { traitOf } from "../src/goal-block.mjs";
import { goalOdds, pairingGoal } from "../src/goal-pairing.mjs";
import { youngLines } from "../src/pairing-model.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { CROPS } from "../src/trait-crops.mjs";
import { registerPending } from "../../ui/assets.mjs";

const here = import.meta.dirname, specs = path.resolve(here, "../../ui/specs/station");
const load = (name) => JSON.parse(readFileSync(path.join(specs, name), "utf8"));
const pods = load("pods.json"), frameSpec = load("frame.json");
const metrics = JSON.parse(readFileSync(path.resolve(here, "../../../tools/station-face/metrics.json"), "utf8"));
for (const id of Object.values(CROPS.S01.cards.markings.masters)) registerPending({ id, w: 304, h: 312, file: `x/${id}.png` });   // the cards' masters placed, as the game's loader does
const sv = { v: 8, mibis: [], trips: [], carried: [], bay: [], turn: 3 };
const view = (st, first, second) => {
  const ui = { view: "pair", pair: { aId: first.id, bId: second.id } };
  const built = podsBuild({ st, sv, settings, ui, now: 5_000_000, metrics, frameSpec }, pods);
  return { built, texts: built.page.scale.texts.map((t) => t.text), cards: built.requests.find((r) => r.kind === "pairing").cards };
};
const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
// How many of `draws` young of the pair the engine reads as wearing the look.
function wearing(st, first, second, look, draws) {
  const frame = frameOf("S01"), trait = traitOf(frame, "markings"), rng = seeded(7);
  let count = 0;
  for (let at = 0; at < draws; at++) if (wornLooks(frame, trait, cross(frame, first, second, { rng, kinship: 0 })).map(String).includes(look)) count++;
  return count;
}

test("seed 1657, the saddle as the goal: Tita + Kenya say 1 in 4 and every young carries it; the faces count the saddle; one mark, on the saddle's card", () => {
  const st = household(), [tita, kenya] = st.mibis; setGoal(st, "S01", "markings", "saddle");
  const { texts, cards, built } = view(st, tita, kenya), pair = pods.regions.page.pair;
  for (const line of ["YOUR AIM", "A YOUNG WEARS YOUR AIM", "the saddle", "the saddle: 1 in 4", `carries it: every young, from ${S.cap(kenya.name)}`, "saddle 0 of 2", "saddle 2 of 2"]) assert.ok(texts.includes(line), `${line} in ${texts.join("|")}`);
  assert.ok(!texts.some((line) => /both aims|THE LINE'S AIM|^marking \d|^eyes/.test(line)), "the game's aim is off the screen while the goal is set");
  const marked = cards.filter((card) => card.goal);
  assert.equal(marked.length, 1, "one mark"); assert.equal(marked[0].word, "saddle"); assert.equal(marked[0].dim, false);
  assert.deepEqual(marked[0].goal, { id: pair.land.cards.goal.id, x: marked[0].x + pair.land.cards.goal.dx, y: marked[0].y + pair.land.cards.goal.dy });
  assert.equal(built.pairing.readout.done, "", "no Done while the goal stands in the aim's place");
  assert.ok(wearing(st, tita, kenya, "saddle", 2000) / 2000 > 0.2 && wearing(st, tita, kenya, "saddle", 2000) / 2000 < 0.3, "the engine's own cross agrees");
});

test("a pair that can never give it (Tita + Simba): 0 of 2 on both faces, the card dimmed with the mark still on it, never, neither of them", () => {
  const st = household(), [tita, , simba] = st.mibis; setGoal(st, "S01", "markings", "saddle");
  const { texts, cards } = view(st, tita, simba);
  assert.equal(texts.filter((line) => line === "saddle 0 of 2").length, 2);
  for (const line of ["the saddle: never", "carries it: neither of them"]) assert.ok(texts.includes(line), `${line} in ${texts.join("|")}`);
  const saddle = cards.find((card) => card.word === "saddle");
  assert.equal(saddle.dim, true); assert.ok(saddle.goal, "the mark stays on the dimmed card"); assert.equal(cards.filter((card) => card.goal).length, 1);
  assert.equal(wearing(st, tita, simba, "saddle", 200), 0, "200 draws of the engine: saddle 0");
});

test("seed 63, bands as the goal: a mixed-look pair's odds are the engine's share, a young wearing two markings counts for each", () => {
  const st = S.freshSt("w38i", 3, Date.now()); S.normalize(st, Date.now()); S.seedAdults(st, "S01", 63, 3, settings);
  const [tita, kenya] = st.mibis; setGoal(st, "S01", "markings", "bands");
  const odds = goalOdds(pairingGoal(st, "S01"), tita, kenya);
  assert.ok(odds.share > 0 && odds.share < 1, String(odds.share));
  assert.ok(Math.abs(wearing(st, tita, kenya, "bands", 4000) / 4000 - odds.share) < 0.04, "the share is what the engine's young wear");
  const { texts, cards } = view(st, tita, kenya);
  assert.ok(texts.some((line) => /^the bands: (1 in \d+|\d+ in 100)$/.test(line)), texts.join("|"));
  assert.equal(cards.filter((card) => card.goal).map((card) => card.word).join(), "bands");
});

test("the carries line: half the young, from the parent that holds one copy of the look", () => {
  const st = household(), [tita, kenya] = st.mibis; setGoal(st, "S01", "markings", "saddle");
  const goal = pairingGoal(st, "S01"), layout = "appearance.marking-layout", half = structuredClone(kenya);
  half.genome.loci[layout] = [kenya.genome.loci[layout][0], tita.genome.loci[layout][0]];
  assert.deepEqual(goalOdds(goal, tita, kenya), { share: 0.25, carries: 1, from: [S.cap(kenya.name)] });
  const one = goalOdds(goal, tita, half);
  assert.equal(one.carries, 0.5); assert.deepEqual(one.from, [S.cap(kenya.name)]);
});

test("no goal: the game's own aim shows as before; clearing the goal brings it back; her page's lines name the goal's look while one is set", () => {
  const st = household(), [tita, kenya] = st.mibis, before = view(st, tita, kenya).texts;
  setGoal(st, "S01", "markings", "saddle");
  assert.deepEqual(youngLines(st, pods, kenya), ["saddle 2 of 2"]);
  clearGoal(st, "S01");
  assert.deepEqual(view(st, tita, kenya).texts, before, "the same words, byte for byte");
  assert.ok(youngLines(st, pods, kenya).every((line) => /^(marking|eyes) \d of 2$/.test(line)));
});
