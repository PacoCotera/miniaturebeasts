// loop-playtest-8 break 3: a picked bush must bear fruit again by the next day, wherever it stands (it waited for a bloom within three cells of a random far place, so a
// bush picked on day 1 was still bare, and read as nothing, on day 3). Run through the page itself, as world-events.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePage } from "./page-harness.mjs";

const SEED = 7;
const BARE_BUSHES = "(() => { let n = 0; for (let c = 0; c < MW * MH; c++) { if (!passable(c)) continue; for (const f of layout(String(c)).feats) if (f.kind === 'b' && !f.tree && !bushFull(String(c), f)) n++; } return n; })()";
const PICK_ALL = "for (let c = 0; c < MW * MH; c++) { if (!passable(c)) continue; for (const f of layout(String(c)).feats) if (f.kind === 'b' && !f.tree) setFS(String(c), f.id, { bare: 1 }); }";

test("every picked bush is full again after the day's turn, near the bloom or not", () => {
  for (const turn of [3, 10, 17]) {
    const p = makePage({ store: {} });
    p.run(`newWorld(${SEED}); S.turn = ${turn}; S.cr = []; ${PICK_ALL}`);
    const before = p.run(BARE_BUSHES); assert.ok(before > 5, "the world has bushes to pick: " + before);
    p.run("worldTurn({ trail: [], storm: [] })");
    assert.equal(p.run(BARE_BUSHES), 0, "turn " + turn + ": no picked bush is left bare");
  }
});
