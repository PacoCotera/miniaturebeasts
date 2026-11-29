// loop-fix-strike-words-1: standing at a strike mark, the bottom line and the Face hint name the strike mark (WORDS.strike), never the stone;
// a charged stone nearer than the mark keeps its own line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePage } from "./page-harness.mjs";
import { FIRST_TEXT } from "../src/data/field-lines.mjs";
import { WORDS } from "../src/data/words.mjs";

function setup() {
  const run = makePage({ console: "silent", els: true, raf: 1 }).run; run("newWorld(7)");
  run(`(() => { const cell = S.seen.rev.findIndex((v, i) => passable(i) && G.land[i] !== L.WATER && layout(String(i)).feats.some(f => f.kind === 'k'));
    startExpedition('weather', cell); const ex = S.exp, key = String(cell), lay = layout(key), f = lay.feats.find(f => f.kind === 'k');
    ensureLive(key); ex.patch = { key, x: f.x, y: f.y + 1, dir: 'up', noise: 'creep' }; ex.cargo.e = 0; S.phase = 'patch'; S.mibis.push({ id: 'x' });
    setFS(key, f.id, { ch: 3 }); lightningLift(key, f.x, f.y, 8);
    const q = { kind: 'q', id: 'qq1', x: f.x + 3, y: f.y + 1, born: S.turn }; lay.feats.push(q); window.T = { key, f, q }; })()`);
  return run;
}

test("a strike mark nearer than the stone: the line and the hint name the mark", () => {
  const run = setup();
  assert.ok(run("onScreen(T.q.x, T.q.y) && stoneSeen(T.key, T.f)"), "both on the screen");
  run("(() => { const P = S.exp.patch; P.x = T.q.x - 1; P.y = T.q.y; })()");   // beside the mark, further from the stone
  assert.ok(run("Math.abs(S.exp.patch.x - T.q.x) + Math.abs(S.exp.patch.y - T.q.y) < Math.abs(S.exp.patch.x - T.f.x) + Math.abs(S.exp.patch.y - T.f.y)"), "the mark is nearer");
  assert.equal(run("teachStep()"), WORDS.strike.tile, "bottom line names the strike mark");
  assert.equal(run("(() => { const P = S.exp.patch; P.dir = 'up'; return nextThing(P, layout(P.key)).kind; })()"), "strike");
  assert.equal(FIRST_TEXT.face.strike, "Face the " + WORDS.strike.take);
});

test("a seen charged stone off the screen still turns the Face hint toward it (main's scope)", () => {
  const run = setup();
  run("(() => { const P = S.exp.patch, lay = layout(P.key); lay.feats.splice(lay.feats.indexOf(T.q), 1); const f = T.f; P.x = f.x < lay.w / 2 ? lay.w - 1 : 0; P.y = f.y < lay.h / 2 ? lay.h - 1 : 0; })()");   // the far corner
  assert.ok(run("stoneSeen(T.key, T.f) && !onScreen(T.f.x, T.f.y)"), "seen but off the screen");
  assert.equal(run("nextThing(S.exp.patch, layout(S.exp.patch.key)).kind"), "stone");
});

test("the stone nearer than the mark keeps its own line", () => {
  const run = setup();
  run("(() => { const P = S.exp.patch; P.x = T.f.x; P.y = T.f.y + 1; })()");
  assert.equal(run("teachStep()"), FIRST_TEXT.teach.stone);
  assert.equal(run("nextThing(S.exp.patch, layout(S.exp.patch.key)).kind"), "stone");
});
