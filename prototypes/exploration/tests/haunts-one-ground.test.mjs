// haunts-one-ground-fix-1 (OWNER 2026-11-25 06:4x, fix 2 of the design-loop review): a named Loika's four haunts all come from the one ground of her place. A stored set (a save) with a haunt that is not on that ground
// is chosen again by the same seeded walk, from the sites she can walk between; a stored set that keeps the rule is returned as it is.
//   node --test prototypes/exploration/tests/haunts-one-ground.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { hauntsKept, hauntsOn, hauntsApart, sitesOf, doingsOf } from "../src/gen7/haunts.mjs";

const view = { w: 40, h: 30, props: [], reeds: [{ x: 30, y: 3, w: 2, h: 2 }, { x: 5, y: 20, w: 2, h: 2 }, { x: 3, y: 4, w: 2, h: 2 }], water: (x, y) => (x >= 30 && x <= 31 && y >= 3 && y <= 4) || (x >= 5 && x <= 6 && y >= 20 && y <= 21) || (x >= 3 && x <= 4 && y >= 4 && y <= 5), land: () => true };
const all = sitesOf(view), key = (s) => s.k + "@" + s.x + "," + s.y;
const four = (hs) => ["water", "grass", "third", "bed"].map((k) => hs[k] && key(hs[k]));

test("a stored set with a haunt off her ground is chosen again from her ground, the same twice; one on her ground stands", () => {
  const d = doingsOf(33, 7), stored = hauntsOn(33, 7, all, d, 0);
  assert.ok(hauntsApart(stored), "the stored set keeps the 3-apart rule");
  const ground = all.filter((s) => !stored.bed || key(s) !== key(stored.bed));   // her ground: every site but her stored bed's (the bed lay on the other ground)
  assert.ok(ground.length >= 4, "enough sites on her ground: " + ground.length);
  const sameKey = new Set(ground.map(key)), onGround = (hs) => ["water", "grass", "third", "bed"].every((k) => !hs[k] || sameKey.has(key(hs[k])));
  assert.ok(!onGround(stored), "the stored set has a haunt off her ground");
  const a = hauntsKept(33, 7, ground, d, 0, stored, onGround), b = hauntsKept(33, 7, ground, d, 0, stored, onGround);
  assert.deepEqual(a, b);
  assert.ok(a !== stored && onGround(a), "chosen again, all four on her ground: " + four(a));
  assert.ok(hauntsApart(a), "and 3 apart: " + four(a));
  const kept = hauntsKept(33, 7, ground, d, 0, a, onGround);
  assert.equal(kept, a, "a set on her ground is returned as it is");
});

test("without the ground test a stored set that keeps the 3-apart rule stands (610's behaviour)", () => {
  const d = doingsOf(33, 7), stored = hauntsOn(33, 7, all, d, 0);
  assert.equal(hauntsKept(33, 7, all, d, 0, stored), stored);
});
