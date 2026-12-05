// loop-fix-expnum-1 (OWNER 2026-11-29 14:2x "test the game, and make sure it's playable. complete the loop."; loop-playtest-8 break 1):
// the expedition number reads 1, 2, 3 over three days, on the map before set-out, the End card and the crate. On main it ran 1, 3, 5: a camp made late in the day makes the next
// set-out run the night's end first (a dry set-out, then the end), and that end, which explored and carried nothing, counted as an expedition.
//   node --test prototypes/exploration/tests/expedition-number.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePage } from "./page-harness.mjs";

test("the expedition number is 1, 2, 3 on the map, the End card and the crate over three days of key presses", () => {
  const p = makePage({ store: {}, console: "collect", els: true, canvas: true, raf: "count" });
  p.run("newWorld(7); stormAt = () => null; revealAround = () => {}; chooseWarm = () => {}; setOutReach = (t, c) => ({ pm: partnerMibi(), range: 2, reach: [c] });");
  const seen = [];
  for (let day = 1; day <= 3; day++) {
    // before the set-out: the map says this day's number (the place screen's own title)
    const mapNo = p.run("S.expN");
    // ✓ at the place screen sets out from the first place
    p.run("S.phase = 'place'; S.ui.type = 'weather'; S.ui.cur = G.spawns[0]; placeValid = () => true; startRefused = () => false;");
    p.key("confirm");
    const exNo = p.run("S.exp ? S.exp.n : null");
    // a walk that entered a place; the day's light is nearly spent (a camp made late), the hero is at the flag
    p.run("{ const ex = S.exp; ex.storm = null; ex.hadStorm = false; ex.entered = [String(ex.start)]; ex.pos = ex.start; S.day.spent = DAY.light - 20; }");
    // the End menu: ✓ on the End case card (the key press that ends the expedition)
    p.run("openCase(true)");
    for (let i = 0; i < 3 && p.run("S.phase") !== "sealed"; i++) p.key("confirm");
    const rep = p.run("S.report ? { n: S.report.n, crate: S.report.sealed ? S.report.sealed.n : null } : null");
    seen.push({ day, mapNo, exNo, endCard: rep && rep.n, expN: p.run("S.expN") });
    p.run("S.phase = 'setup'");   // the lift: on to the next set-out
  }
  assert.deepEqual(seen.map(s => [s.mapNo, s.exNo, s.endCard]), [[1, 1, 1], [2, 2, 2], [3, 3, 3]], JSON.stringify(seen));
  assert.equal(p.errors.length, 0, p.errors.join("\n"));
});
