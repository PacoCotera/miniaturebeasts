// loop-fix-nonloika-1 (loop-playtest-10 break 1): a creature that is not the Loika ate the fruit and the game paid +1 Data.
// Walkthrough p-2a "No Data for it" and "Goes: Data for feeding": any creature may eat the fruit; none pays Data.
// The save is the break's own (fresh 412, first meadow, T1 dawn, purple mibis near); fruit in hand is what the ✓ at the bush leaves.
//   node --test prototypes/exploration/tests/loop-nonloika-fruit.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makePage } from "./page-harness.mjs";

const raw = readFileSync(new URL("./fixtures/loop-nonloika-fruit.save", import.meta.url), "utf8");

test("by presses: ✓ puts the fruit down by the purple mibis, one eats it, and no Data is paid", () => {
  const p = makePage({ console: "silent", els: true, canvas: true, raf: "count", store: { "mb-save-v8": raw } });
  p.run("S.exp.carry = 'fruit'");
  const seen = [];
  const press = k => { p.key(k); const m = p.run("FX.msg"); if (m) seen.push(m); };
  press("right"); press("confirm");   // one step to the open meadow, then ✓ puts the fruit down (a mibi stands two tiles on)
  assert.equal(p.run("S.exp.carry"), null, "the fruit is down: " + seen.join(" | "));
  press("left"); press("left");
  for (let i = 0; i < 12 && !p.run("(S.exp.moments || []).some(m => m.kind === 'eat')"); i++) { p.run("waitTick('patch')"); const m = p.run("FX.msg"); if (m) seen.push(m); }   // the menu Wait
  assert.ok(p.run("(S.exp.moments || []).some(m => m.kind === 'eat')"), "a mibi ate the fruit: " + seen.join(" | "));
  assert.equal(p.run("S.exp.cargo.d"), 0, "feeding pays no Data");
  assert.ok(!seen.some(m => /Data/.test(m)), seen.join(" | "));
});
