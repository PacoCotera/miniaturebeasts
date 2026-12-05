// loop-fix-twofruit-1 (OWNER 2026-11-29 14:2x "test the game, and make sure it's playable. complete the loop."; loop-playtest-9 break 2):
// two eaters go for the one fruit put down; one eats it; the other, whose fruit is gone, shows no fruit mark over its head.
//   node --test prototypes/exploration/tests/two-fruit-mark.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./walk-fixture.mjs";

test("two eaters go for one fruit put down: once it is eaten, no creature shows a fruit mark", () => {
  // the farther one is listed first, so the nearer one eats later in the same field action
  const f = fixture({ partner: null }), fp = f.spot(5, 5), a = f.spot(4, 4, fp, 0), b = f.spot(1, 1, fp, 0);
  const A = f.add(3, a.x, a.y), B = f.add(3, b.x, b.y);
  f.run(`curLive().fr.push({ id: 5, x: ${fp.x}, y: ${fp.y}, put: 1 })`);
  let ate = false;
  for (let i = 0; i < 12; i++) {
    f.tick();
    const marks = [A, B].map(id => f.run(`bubbleOf(curLive().cr.find(q => q.id === ${id}), null)`));
    const fruit = f.run("curLive().fr.length");
    if (!fruit) { ate = true; assert.equal(marks.filter(m => m === "fs" || m === "f").length, 0, `step ${i}: the fruit is gone, a fruit mark still shows: ${marks} ${JSON.stringify([f.cr(A).st, f.cr(B).st])}`); }
  }
  assert.ok(ate, "one of them ate it");
});
