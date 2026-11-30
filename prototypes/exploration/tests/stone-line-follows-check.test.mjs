// loop-fix-stoneinfo-1 (break 6 of loop-playthrough-4): the line under the bar follows what ✓ does. With fruit in hand (✓ reads "Put down the fruit"
// / "Offer fruit") a charged stone on the screen no longer puts up "A charged stone · ✓ takes its Energy"; facing the stone, ✓ takes it and the line stays.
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

test("no fruit, a charged stone on the screen, not facing it (✓ 'Face the stone'): the line still leads to the stone", () => {
  const run = setup();
  const res = run(`(() => { const P = S.exp.patch, out = []; S.exp.carry = null;
    const spots = [[T.f.x - 1, T.f.y, 'down'], [T.f.x - 1, T.f.y, 'left'], [T.f.x + 1, T.f.y, 'right'], [T.f.x, T.f.y + 2, 'down']];
    for (const [x, y, d] of spots) { P.x = x; P.y = y; P.dir = d; if (!passable(0) && false) continue; out.push([x, y, d, onScreen(T.f.x, T.f.y), patchAction().label, teachStep()]); } return out; })()`);
  let n = 0;
  for (const [, , , on, label, line] of res) { if (!on || label !== "Face the stone") continue; n++; assert.equal(line, FIRST_TEXT.teach.stone, "not facing, no fruit: the stone's line"); }
  assert.ok(n >= 1, "at least one not-facing spot read 'Face the stone': " + JSON.stringify(res));
});

test("fruit in hand, facing the stone: ✓ takes the charge and the line stays", () => {
  const run = setup();
  run("S.exp.carry = 'fruit'");
  assert.equal(run("patchAction().label"), "Take the charge");
  assert.equal(run("teachStep()"), FIRST_TEXT.teach.stone);
});

test("fruit in hand, a charged stone on the screen: the line is not the stone's while ✓ is the fruit's", () => {
  const run = setup();
  assert.equal(run("patchAction().label"), "Take the charge", "facing the stone ✓ takes it");
  assert.equal(run("teachStep()"), FIRST_TEXT.teach.stone, "facing the stone: its line");
  // turn away to open ground, fruit in hand, the stone still on the screen
  const away = run(`(() => { const P = S.exp.patch; S.exp.carry = 'fruit'; for (const d of ['down', 'left', 'right']) { P.dir = d; const o = occupant(P.key, frontOf(P).x, frontOf(P).y, 'player'); if (!o && onScreen(T.f.x, T.f.y)) return true; } return false; })()`);
  assert.ok(away, "a facing with open ground and the stone on the screen");
  assert.ok(run("onScreen(T.f.x, T.f.y)"));
  assert.match(run("patchAction().label"), /Put down the fruit/);
  assert.notEqual(run("teachStep()"), FIRST_TEXT.teach.stone, "✓ puts down the fruit: no stone line");
});
