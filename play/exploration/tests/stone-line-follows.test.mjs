// loop-fix-stone-1: the first walk's "A charged stone · ✓ takes its Energy" line shows only while a charged stone is on the screen.
// A stone elsewhere in the same place no longer keeps the line up (it stayed several screens after the pickup).
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePage } from "./page-harness.mjs";
import { FIRST_TEXT } from "../src/data/field-lines.mjs";

function setup() {
  const run = makePage({ console: "silent", els: true, raf: 1 }).run; run("newWorld(7)");
  run(`(() => { const cell = S.seen.rev.findIndex((v, i) => passable(i) && G.land[i] !== L.WATER && layout(String(i)).feats.some(f => f.kind === 'k'));
    startExpedition('weather', cell); const ex = S.exp, key = String(cell), f = layout(key).feats.find(f => f.kind === 'k');
    ensureLive(key); ex.patch = { key, x: f.x, y: f.y + 1, dir: 'up', noise: 'creep' }; ex.cargo.e = 0; S.phase = 'patch'; S.mibis.push({ id: 'x' }); window.T = { key, f };
    setFS(key, f.id, { ch: 3 }); lightningLift(key, f.x, f.y, 8); })()`);
  return run;
}

test("the stone line shows with the stone on the screen, and not once it is off the screen", () => {
  const run = setup();
  assert.ok(run("stoneCharge(T.key, T.f)") > 0);
  assert.equal(run("teachStep()"), FIRST_TEXT.teach.stone, "beside the stone: the line " + run("JSON.stringify({ seen: stoneSeen(T.key, T.f), on: onScreen(T.f.x, T.f.y), ph: S.phase, dock: isDocked(), view: !!RT.view, sw: !!S.ui.swap })"));
  const off = run("(() => { const P = S.exp.patch, lay = layout(T.key); for (const [x, y] of [[1, 1], [lay.w - 2, 1], [1, lay.h - 2], [lay.w - 2, lay.h - 2]]) { P.x = x; P.y = y; if (!onScreen(T.f.x, T.f.y)) return true; } return false; })()");
  assert.ok(off, "the place is wider than the screen: a corner leaves the stone off it");
  assert.notEqual(run("teachStep()"), FIRST_TEXT.teach.stone, "stone off the screen: no stone line");
  run("(() => { const P = S.exp.patch; P.x = T.f.x; P.y = T.f.y + 1; S.exp.cargo.e = 4; })()");
  assert.notEqual(run("teachStep()"), FIRST_TEXT.teach.stone, "Energy held: no stone line");
});
