// night-draw-fix-1 (owner bug #113, "night looks exactly the same as every other time of the day"): the place view takes its light from the clock.
// Night draws through the place's dark2 table, dusk through the one-step table, a cave keeps its own light.
//   node --test prototypes/exploration/tests/night-draw-fix.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePage } from "./page-harness.mjs";

const start = () => { const p = makePage({ console: "silent", canvas: true });
  p.run("newWorld(7); startExpedition('weather', 176); S.exp.storm = null; S.exp.hadStorm = false; S.exp.fog = null; S.exp.storm = null; S.exp.pos = 176; enterPatch(); S.exp.patch.x = 14; S.exp.patch.y = 14; S.seen.tile[S.exp.patch.key] = new Array(PH).fill(0x0fffffff);"); return p; };
const shot = (p, spent) => { p.run(`S.day.spent = ${spent}; scr.px().fill(-1); RT.key = null; drawPatch(1);`); return Array.from(p.run("scr.px()")); };
const darker = (p, a, b) => { const lum = i => { const h = p.run(`RGB[${i}]`); return Array.isArray(h) || ArrayBuffer.isView(h) ? h[0] + h[1] + h[2] : 0; };
  let n = 0, d = 0; for (let i = 0; i < a.length; i++) if (a[i] >= 0 && b[i] >= 0 && a[i] !== b[i]) { n++; if (lum(b[i]) <= lum(a[i])) d++; } return [n, d]; };

test("clockLevel: night is the night table (5), dusk the one-step table (6), the day 0, a cave 0", () => {
  const p = start();
  p.run("S.day.spent = 80"); assert.equal(p.run("clockLevel({ cave: false })"), 0);
  p.run("S.day.spent = 520"); assert.equal(p.run("clockLevel({ cave: false })"), 6);   // 6: the one-step dark table, not the storm table (at 48 px that steps the land as far as dark2)
  assert.equal(p.run("stormGrade(6)"), 1); assert.equal(p.run("stormGrade(5)"), 5); assert.equal(p.run("stormGrade(0)"), 1);
  p.run("S.day.spent = 590"); assert.equal(p.run("clockLevel({ cave: false })"), 5);
  assert.equal(p.run("clockLevel({ cave: true })"), 0);
});

test("at night she draws through the dusk table (one step), not the night table", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(!/heroRm === 2/.test(src), "no dark2 exception for the explorer");
  const { LEVEL } = await import("../src/data/light-levels.mjs");
  assert.equal(LEVEL.NIGHT, 5); assert.equal(LEVEL.DUSK, 6);   // the numbers stay pinned
  assert.match(src, /heroRm = heroRm0 === LEVEL\.NIGHT \? LEVEL\.DUSK : heroRm0/);
  assert.match(src, /playerArt\(P\.dir, pose, f2\)[^\n]*, heroRm\);/);
});

