// loop-fix-stormline-1: in a storm, beside a named Loika in her shake-off habit with fruit in hand, the line beside ✓ names why.
//   node --test prototypes/exploration/tests/storm-line.test.mjs
// State from runs/loop-playthrough-4/412x915-a-nut-facing.save: Nut adjacent and faced, st 'hab', hb shake, wet, fruit in hand, a storm over the place.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePage } from "./page-harness.mjs";

const start = () => {
  const p = makePage({ store: {}, console: "collect", els: true, canvas: true, raf: "count" });
  p.run(`newWorld(13); startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false; HUD.ok = true; enterPatch(String(S.exp.pos)); S.phase = 'patch'; S.known = [0];
    for (const c of curLive().cr) c.hide = 1; S.named = {}; S.metIds = []; S.book = []; S.pages = {};`);
  p.run(`{ const P = S.exp.patch, c = curLive().cr.find(q => q.id === 36); P.dir = 'up'; c.x = P.x; c.y = P.y - 1; c.st = 'hab'; c.ease = 0; c.quiet = 0; c.crowd = 0; c.hide = 0; c.wet = 1;
    c.hb = { k: 'shake', n: 4, tell: 3, notes: {}, pose: 'shake' }; S.named[36] = 'Nut'; S.exp.carry = 'fruit'; }`);
  return p;
};
const raining = p => p.run("stormRain(cxy(S.exp.pos).x)");

test("in a storm, her shake-off habit, fruit in hand: the line beside ✓ names why; the fruit is not given", () => {
  const p = start();
  p.run("S.exp.storm = { x: cxy(S.exp.pos).x, dir: 1, w: 3, v: 0.25, t: 39 }; S.exp.hadStorm = true;");
  assert.equal(raining(p), true, "the storm is over her place");
  const a = p.run("(() => { const a = patchAction(); return { label: a.label, dim: !!a.dim }; })()");
  assert.equal(a.label, "Nut shelters from the storm");
  assert.equal(a.dim, false);
  p.run("patchAction().run()");
  assert.equal(p.run("S.exp.carry"), "fruit", "no food taken until the storm passes");
});

test("calm, same habit: the line stays Keep still (bug182 item 4)", () => {
  const p = start();
  assert.equal(raining(p), false);
  assert.ok(p.run("patchAction().label").startsWith("Keep still"));
});
