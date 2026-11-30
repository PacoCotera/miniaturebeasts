// loop-fix-sealline-1 (loop-playthrough-5, break 2): on the End expedition card the "Brought home" box held the seal line's wrapped second
// line ("of 3") against the box's bottom edge. Played from the break's own save (522x935-d-end-confirm: Alder asleep, pod in hand, End confirm):
// the card is drawn, and the lowest drawn row of the box's text must leave a gap above the box's bottom rule.
//   node --test prototypes/exploration/tests/tally-seal-line.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makePage } from "./page-harness.mjs";

const raw = readFileSync(new URL("./fixtures/loop-sealline-d-end-confirm.save", import.meta.url), "utf8");

test("the tally's wrapped seal line sits inside the box with a gap above its bottom rule", () => {
  const p = makePage({ console: "silent", els: true, canvas: true, raf: "count", store: { "mb-save-v8": raw } });
  assert.equal(p.run("S.phase"), "cargo");
  assert.ok(p.run("S.ui.caseEnd") && p.run("sealsCrate(S.exp)"), "the End card that seals a crate");
  p.run("S.ui.tally.at = NOW - TALLY_MS; S.ui.tally.seen = tallyTotals(); S.ui.tally.settled = 1");
  const lines = p.run("wrapText(sealPreview()[0] || '', 350, 2).slice(0, 2)");
  assert.equal(lines.length, 2, "the seal line wraps to two lines: " + JSON.stringify(lines));
  p.run("scr.px().fill(-1); render(5)");
  const W = p.run("scr.width"), px = p.run("scr.px()"), bark = p.run("C.bark");
  // the box is panel(36, 412, 378, 88): its bottom rule is the last row, y 499
  let low = -1;
  for (let y = 455; y < 499; y++) for (let x = 50; x < 400; x++) if (px[y * W + x] === bark) low = Math.max(low, y);
  assert.ok(low > 0, "the seal line is drawn in the box");
  assert.ok(499 - low >= 10, "the lowest text row is y " + low + ": at least 9 clear rows above the rule at y 499");
});
