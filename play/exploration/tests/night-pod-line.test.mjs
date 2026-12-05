// loop-fix-takeup-1 (loop-playthrough-6 obs. a): the night line says "✓ takes her up" only where ✓ takes her up (her pod is the tile in front).
// From afar ✓ reads "Face the pod" and the line is only hers ("Nut · asleep in her pod").
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePage } from "./page-harness.mjs";

function setup(px, py, dir) {
  const run = makePage({ console: "silent", els: true, raf: 1 }).run; run("newWorld(7)");
  run(`(() => { const cell = S.seen.rev.findIndex((v, i) => passable(i) && G.land[i] !== L.WATER);
    startExpedition('weather', cell); const ex = S.exp, key = String(cell); ensureLive(key);
    S.phase = 'patch'; ex.cargo.pods = []; ex.carry = null; ex.patch = { key, x: ${px}, y: ${py}, dir: '${dir}', noise: 'creep' };
    S.pods = [{ id: 'n1', k: key, x: 8, y: 10, sp: 0, h: 0, g: 'meadow', how: 'night', loika: '82', nm: 'Nut', bx: 8, by: 10 }];
    lightningLift(key, 8, 10, 8);
  })()`);
  assert.equal(run("isSeen(S.exp.patch.key, 8, 10)"), true);
  return run;
}

test("from afar: ✓ is Face the pod and the line does not promise a take-up", () => {
  const run = setup(10, 5, "left");
  assert.equal(run("patchAction().label"), "Face the pod");
  const line = run("teachStep()");
  assert.ok(!line.includes("takes her up"), line);
  assert.ok(line.includes("asleep in her pod"), line);
});

test("facing her pod beside it: ✓ is Take her up and the line says ✓ takes her up", () => {
  const run = setup(8, 9, "down");
  assert.equal(run("patchAction().label"), "Take her up");
  assert.ok(run("teachStep()").includes("✓ takes her up"));
});
