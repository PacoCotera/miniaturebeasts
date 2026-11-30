// loop-fix-datatally-1 (loop-playtest-8, break 2): the End tally said "+0 Data" while a Data came home. The Data a "Keep still" note gives
// (first meeting / first sighting of a named Loika) went into the crate but not into ex.dAct, which the tally's yield line reads.
// Played from the break's own save (522x935, day 1, Poppy just fed): press ✓ (Keep still), then the yield line must say +1 Data
// and agree with the crate.
//   node --test prototypes/exploration/tests/loop-datatally.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makePage } from "./page-harness.mjs";

const raw = readFileSync(new URL("./fixtures/loop-datatally-d1-fed.save", import.meta.url), "utf8");

test("the Data a Keep still note gives is in the end tally's line", () => {
  const p = makePage({ console: "silent", els: true, canvas: true, raf: "count", store: { "mb-save-v8": raw } });
  const d0 = p.run("S.exp.cargo.d");
  const lbl = p.run("patchAction().label");
  p.run("patchAction().run()");
  const d1 = p.run("S.exp.cargo.d");
  assert.equal(d1 - d0, 1, "the press (" + lbl + ") puts one Data in the crate");
  const earned = p.run("(S.exp.dField || 0) + (S.exp.dAct || 0)");
  assert.equal(earned, d1 - d0, "the tally's count (dField + dAct) matches the crate");
});
