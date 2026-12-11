// The breeding goal, part 1 (goal.mjs, goal-block.mjs, holds-ring.mjs; the walkthrough's pictures 1, 2 and 6): the field on the save, the block's two lines on the seed 1657 household, and the keys on What the pods hold.
//   node --test station/station/tests/goal.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { household } from "./fixtures/goal-household.mjs";
import * as S from "../src/state.mjs";
import { goalOf, setGoal, clearGoal } from "../src/goal.mjs";
import { goalBlockOf, landShare, copiesOfLook } from "../src/goal-block.mjs";
import { aimOf } from "../src/pairing-model.mjs";
import { frameOf } from "../src/genome.mjs";
import { holdsOf, holdsView } from "../src/views/holds-props.mjs";
import { holdsIntent, openHolds } from "../src/intents/holds.mjs";

const spec = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../ui/specs/station/pods.json"), "utf8")), G = spec.strings.goal, max = spec.regions.page.holds.strip.max;
const trait = (fr, id) => fr.chapters.flatMap((c) => c.traits).find((t) => t.id === id);
const host = (st, hold = { row: 0 }) => { const said = []; return { st, said, ui: { pods: { view: "holds", order: "newest", hold, ring: null } }, specs: { pods: spec }, save() { this.saved = (this.saved ?? 0) + 1; }, say: (t) => said.push(t) }; };
const texts = (st, ui) => { const view = holdsView({}, { st, ui }, spec, (r) => r.id ?? "pic"); return [...view.page.scale.texts.map((t) => t.text), view.line.ok, view.line.subject]; };   // the words over the picture, then the foot line's ✓ and middle

test("the goal: old saves read null; setting, replacing and clearing; it survives the save and a new aim", () => {
  const st = household();
  assert.equal(goalOf(st, "S01"), null, "an old save has none");
  setGoal(st, "S01", "markings", "saddle"); assert.deepEqual(goalOf(st, "S01"), { trait: "markings", look: "saddle" });
  setGoal(st, "S01", "markings", "bands"); assert.deepEqual(goalOf(st, "S01"), { trait: "markings", look: "bands" }, "another look replaces it");
  assert.deepEqual(goalOf(JSON.parse(JSON.stringify(st)), "S01"), { trait: "markings", look: "bands" }, "it is kept with the save");
  aimOf(st, "S01"); assert.deepEqual(goalOf(st, "S01"), { trait: "markings", look: "bands" }, "the game's own aim, made later, leaves it alone");
  clearGoal(st, "S01"); assert.equal(goalOf(st, "S01"), null);
  clearGoal(st, "S09"); assert.equal(goalOf(st, "S09"), null, "clearing where none was set is nothing");
});

test("a goal set where the game made no aim is no aim for the pairing screen", () => {
  const st = household(); st.aim = {};
  setGoal(st, "S01", "markings", "saddle");
  assert.ok(st.aim.S01.pin); assert.equal(st.aim.S01.traits, undefined);
  const aim = aimOf(st, "S01"); assert.ok(!aim || aim.traits.length === 2, "never a half record");
  if (aim) assert.deepEqual(aim.pin, { trait: "markings", look: "saddle" }, "an aim made later keeps the goal");
});

test("the block's two lines on the seed 1657 household: 1 in 4 from the pair's two pods; carried by the mibi who shows it; seen on a wild one", () => {
  const st = household(), [tita, kenya, simba] = st.mibis, fr = frameOf("S01"), t = trait(fr, "markings");
  assert.equal(landShare(fr, t, tita, kenya, "saddle"), 0.25); assert.equal(landShare(fr, t, tita, simba, "saddle"), 0);
  assert.deepEqual([tita, kenya, simba].map((m) => copiesOfLook(fr, t, m, "saddle")), [0, 2, 0]);
  setGoal(st, "S01", "markings", "saddle");
  const b = goalBlockOf(st, "S01");
  assert.equal(b.pair.share, 0.25); assert.equal(b.pair.pods, 2); assert.equal(b.pair.one.words, `${S.cap(tita.name)} + ${S.cap(kenya.name)}`);
  assert.deepEqual(b.carriers, [S.cap(kenya.name)]); assert.equal(b.wild, true); assert.ok(b.card?.master, "the look's own card");
  const view = texts(st, { view: "holds", order: "newest", hold: { zone: "block" } });
  assert.ok(view.includes(G.head.toUpperCase())); assert.ok(view.includes("the saddle"));
  assert.ok(view.includes(`1 in 4 · 2 pods of ${S.cap(tita.name)} + ${S.cap(kenya.name)}`), view.join("|"));
  assert.ok(view.includes(`Carried by ${S.cap(kenya.name)} · seen on a wild Loika`), view.join("|"));
  assert.equal(goalBlockOf(household(), "S01"), null, "no goal, no block");
});

test("picture 1 and 6 on the keys: ↑ from the first row to a look; ✓ sets the goal, the block takes the strip's place; ✓ on the block clears it and the strip comes back", () => {
  const st = household(), h = host(st), p = h.ui.pods; openHolds(h);
  assert.ok(holdsOf(st, p, max).board.strip.length > 0 && holdsOf(st, p, max).place.cards.length > 0, "the strip's own looks take the ring");
  holdsIntent(h, null, "step:up"); assert.deepEqual(p.hold, { zone: "strip", card: 0 });
  const first = holdsOf(st, p, max).place.cards[0];
  assert.ok(texts(st, p).includes(G.set.replace("{look}", `the ${first.word}`)), "✓ says what it does");
  holdsIntent(h, null, "step:right"); assert.deepEqual(p.hold, { zone: "strip", card: 1 }); holdsIntent(h, null, "step:left");
  holdsIntent(h, null, "confirm");
  assert.deepEqual(goalOf(st, "S01"), { trait: first.trait, look: first.word }); assert.equal(h.saved, 1); assert.deepEqual(p.hold, { zone: "block" });
  assert.ok(holdsOf(st, p, max).block, "the block stands in the strip's place"); assert.ok(texts(st, p).includes(G.clear));
  assert.ok(!texts(st, p).some((x) => x.includes("shows these yet".toUpperCase())) && !texts(st, p).some((x) => x.toLowerCase().includes("none of your")), "the strip's heading is gone");
  holdsIntent(h, null, "step:down"); assert.deepEqual(p.hold, { row: 0 }); holdsIntent(h, null, "step:up"); assert.deepEqual(p.hold, { zone: "block" });
  holdsIntent(h, null, "confirm");
  assert.equal(goalOf(st, "S01"), null); assert.equal(holdsOf(st, p, max).block, null); assert.deepEqual(p.hold, { zone: "strip", card: 0 }, "the strip is back, the ring on its first look");
  assert.ok(texts(st, p).some((x) => x.toLowerCase().includes("none of your")));
});

test("setting another look replaces the goal; a look of a scale is not offered", () => {
  const st = household(), h = host(st, { zone: "strip", card: 0 }), p = h.ui.pods; openHolds(h); p.hold = { zone: "strip", card: 0 };
  holdsIntent(h, null, "confirm"); const a = goalOf(st, "S01"); clearGoal(st, "S01"); p.hold = { zone: "strip", card: 1 }; holdsIntent(h, null, "confirm");
  assert.notDeepEqual(goalOf(st, "S01"), a); assert.ok(holdsOf(st, { ...p, hold: { zone: "strip" } }, max).place.cards.every((s) => s.shape === "set"));
});
