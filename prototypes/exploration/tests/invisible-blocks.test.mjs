// Bugs #45 ("what stone?") and #67 ("there's no cliff down"), the family of #14 #35 #40 #78: no blocker the player cannot see, and no word that names something that is not there.
// The tool sweeps every land cell of a world (tools/invisible-blocks.mjs; all playtest seeds are run by hand, several at once); here the owner's world and one playtest world.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePage } from "./page-harness.mjs";
import { sweepSeed } from "../tools/invisible-blocks.mjs";
import { gridStep, sideOf, RIM_BIT } from "../src/logic/walk-grid.mjs";

for (const seed of [2668471853, 7]) {
  test(`seed ${seed}: every blocking tile has a picture, and every refused border step has its cause drawn`, () => {
    const r = sweepSeed(seed);
    assert.deepEqual(r.bad, []);
    assert.ok(r.cells > 50 && r.total.water > 0, "the world was walked");
    console.log(`seed ${seed}: cells ${r.cells} ${JSON.stringify(r.total)}`);
  });
}

test("a cliff tile is worded as steep rock, never as a stone (bug #45)", () => {
  const p = makePage({ console: "silent" });
  p.run("newWorld(2668471853); S.tier = 2; startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false;");
  const r = p.run(`(() => { const out = { cliff: 0, stone: 0, wrong: 0 };
    for (let c = 0; c < MW * MH; c++) { if (!G.comp[c] || G.land[c] === L.WATER) continue; const lay = layout(String(c));
      for (let y = 0; y < lay.h; y++) for (let x = 0; x < lay.w; x++) { const i = y * lay.w + x; if (lay.tiles[i] !== T.ROCK || (lay.press[i] !== 1 && !lay.steep[i])) continue;   // a ring cell walks now (bugs #99, #100): the steep rock left is the face and flank cells, which carry no press
        const w = blockWords(lay, x, y, { type: 'tile', t: T.ROCK }); if (lay.steep[i]) { out.cliff++; if (w !== WORDS.block.rock) out.wrong++; } else { out.stone++; if (w !== WORDS.block.stone) out.wrong++; } } }
    return out; })()`);
  assert.ok(r.cliff > 0, JSON.stringify(r));
  assert.equal(r.wrong, 0);
});

test("a step refused because a tree or stone stands on the neighbour's first row says so, not 'Cliff · too steep' (bug #67)", () => {
  const p = makePage({ console: "silent" });
  p.run("newWorld(2668471853); S.tier = 2; startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false;");
  // cell 6,4 (70) east edge tile 23,23: the next cell's first column holds a tree at row 23 (the spot of the first writing, cell 3,1 row 8, is open ground since the land was regenerated)
  p.run("S.exp.pos = 4 * 16 + 6; S.exp.start = S.exp.pos; S.exp.range = 4; enterPatch(); if (RT.view) endView(); S.exp.patch.x = 23; S.exp.patch.y = 23;");
  assert.ok(p.run("crossVerdict('right').why"), "the step across is refused");
  const said = String(p.run("crossVerdict('right').why"));
  assert.ok(!/Cliff/.test(said) && /in the way|Steep rock|Water/.test(said), said);
});

// The land was regenerated since this was written on seed 9 (cell 1,7 east edge tile 23,21): the bake now draws a rim wherever a border changes level, so no seed-9 border is a level change with no line.
// The rule is the pure one of src/logic/walk-grid.mjs, tested on two small places: a level change with no line drawn walks and the side is open; the same change with a rim drawn is refused from both sides.
test("a level change at a border with no cliff drawn is a slope and walks; a drawn rim is never crossed (design 2026-11-18)", () => {
  const w = 24, h = 24, place = (rim) => ({ w, h, tiles: new Uint8Array(w * h), rimSteps: new Uint8Array(w * h), raisedFn: (x) => x >= rim });   // all walkable ground; the east place stands one level up
  const a = place(99), b = place(0);
  assert.deepEqual([!!a.raisedFn(23, 21), !!b.raisedFn(0, 21)], [false, true]);
  assert.deepEqual(gridStep(a, 23, 21, "right", b), { x: 0, y: 21, out: true, rim: false });
  assert.equal(sideOf(a, b, true).mask[21], 1);
  a.rimSteps[21 * w + 23] |= RIM_BIT.right;
  assert.equal(gridStep(a, 23, 21, "right", b).rim, true);
  a.rimSteps[21 * w + 23] = 0; b.rimSteps[21 * w] |= RIM_BIT.left;
  assert.equal(gridStep(a, 23, 21, "right", b).rim, true);
});
