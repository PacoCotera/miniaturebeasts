// loop-fix-podword-1 (break 4 of loop-playthrough-5): at night, her pod in sight but not beside the hero, nothing in front: ✓ never reads "Face the pod".
// It reads what it does (Keep still). Beside her pod it still reads "Take her up"; a found (non-night) pod far off is still "Face the pod".
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePage } from "./page-harness.mjs";

function setup(how) {
  const run = makePage({ console: "silent", els: true, raf: 1 }).run; run("newWorld(7)");
  run(`(() => { const cell = S.seen.rev.findIndex((v, i) => passable(i) && G.land[i] !== L.WATER);
    startExpedition('weather', cell); const ex = S.exp, key = String(cell); ensureLive(key);
    S.phase = 'patch'; ex.cargo.pods = []; ex.carry = null; ex.patch = { key, x: 10, y: 5, dir: 'left', noise: 'creep' };
    S.pods = [{ id: 'n1', k: key, x: 8, y: 10, sp: 0, h: 0, g: 'meadow', how: ${JSON.stringify(how)}, loika: ${how === "night" ? "'82'" : "null"}, nm: 'Nut', bx: 8, by: 10 }];
    lightningLift(key, 8, 10, 8);   // the pod is in sight
  })()`);
  assert.equal(run("isSeen(S.exp.patch.key, 8, 10)"), true, "the pod is seen");
  return run;
}

test("her night pod in sight, five tiles off, nothing in front: ✓ is not 'Face the pod'", () => {
  const run = setup("night");
  assert.notEqual(run("patchAction().label"), "Face the pod");
});

test("a found pod far off on the first walk still reads 'Face the pod'", () => {
  const run = setup("found");
  assert.equal(run("patchAction().label"), "Face the pod");
});
