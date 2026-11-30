// loop-playthrough-3 break 2: after feeding, the header said "Ash · last seen west, in the meadow" while she stood beside him.
// A Loika in sight gets her normal header; "last seen" is only for one out of sight.
//   node --test prototypes/exploration/tests/target-line-in-sight.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makePage } from "./page-harness.mjs";

for (const f of ["a", "b"]) test(`a-fed save (${f}): Ash beside him in the place: no "last seen" header`, () => {
  const p = makePage({ console: "collect", els: true, canvas: true, raf: "count" });
  p.store[p.KEY] = readFileSync(new URL(`./fixtures/loop-header-seen-${f}-fed.save`, import.meta.url), "utf8");
  assert.equal(p.run("load()"), true);
  p.run("HUD.ok = true; NOW = 5000; render(5);");
  const ash = p.run("(() => { const c = curLive().cr.find(q => String(q.id) === '140'); return c ? JSON.stringify({ x: c.x, y: c.y, hide: c.hide, away: awayFrom(c, S.exp.patch), sight: inSight(c.x, c.y) }) : 'none'; })()");
  assert.notEqual(ash, "none", "Ash is live in the place");
  const t = p.run("(() => { const l = targetLine(); return l ? l.text : null; })()");
  assert.ok(!t || !/last seen/.test(t), "in sight: header is " + t + " (Ash " + ash + ")");
});

test("out of sight: the last-seen line stays", () => {
  const p = makePage({ console: "collect", els: true, canvas: true, raf: "count" });
  p.store[p.KEY] = readFileSync(new URL("./fixtures/loop-header-seen-a-fed.save", import.meta.url), "utf8");
  assert.equal(p.run("load()"), true);
  p.run("HUD.ok = true; NOW = 5000; render(5); const c = curLive().cr.find(q => String(q.id) === '140'); c.hide = 1;");
  const t = p.run("(() => { const l = targetLine(); return l ? l.text : null; })()");
  assert.match(t, /last seen/);
});
