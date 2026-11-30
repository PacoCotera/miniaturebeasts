// loop-fix-bushcount-1 (break 3 of loop-playthrough-3): a fruit bush in plain view, the bar said "nothing in sight to take"; at the bush it said "1 to take".
// His save (522x935, fresh game, the set-out place, seed 23, bush at 15,22). The bush shows fruit again (the save is after the pick) and the place's one warm stone is put out,
// so the bush is all there is. The count in the bar includes a bush that shows fruit once it is in sight, as it does for a stone; ground fruit counts too (✓ takes it; design a21637).
//   node --test prototypes/exploration/tests/loop-bushcount.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makePage } from "./page-harness.mjs";

const raw = readFileSync(new URL("./fixtures/bush-in-sight.save", import.meta.url), "utf8");
const load = () => {
  const p = makePage({ console: "silent", els: true, canvas: true, raf: "count", store: { "mb-save-v8": raw } });
  p.run("stoneWarm = () => false; { const f = curLay().feats.find(f => f.kind === 'b'); setFS(S.exp.patch.key, f.id, { bare: 0 }); S.exp.carry = null; }");
  return p;
};

test("a bush in sight that shows fruit is one to take in the bar, in sight and beside it", () => {
  const p = load();
  assert.equal(p.run("isSeen(S.exp.patch.key, 15, 22)"), true, "the bush is in sight");
  assert.equal(p.run("leftItemsAll(curLay().cell).map(i => i.k).join()"), "fruit", "only the bush is there");
  assert.equal(p.run("placeLine(curLay(), S.exp.patch, true)"), "1 to take", "the count form");
  assert.match(p.run("placeLine(curLay(), S.exp.patch)"), /^fruit (east|close by)$/, "the full form names it");
  for (const k of ["left", "left"]) p.key(k);   // two steps back: still in sight, still counted
  assert.equal(p.run("placeLine(curLay(), S.exp.patch, true)"), "1 to take");
  assert.equal(p.run("lineFor().ctx[1].includes('nothing in sight')"), false);
  p.key("right"); p.key("right"); p.key("confirm");   // at the bush ✓ picks the fruit up, and then none is left to take
  assert.equal(p.run("S.exp.carry"), "fruit");
  assert.equal(p.run("placeLine(curLay(), S.exp.patch, true)"), "nothing in sight to take");
});
