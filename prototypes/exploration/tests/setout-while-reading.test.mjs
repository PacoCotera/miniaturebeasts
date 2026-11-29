// A ✓ pressed on the place picker while "the Probe is reading the land" is still showing (the first ✓'s wait for the places of the set-out) does not set out a second time:
// before the fix the second one ran startExpeditionNow with the places not aboard ("place 0 is not aboard") and an empty expedition burnt a day (loop-playthrough-1b, break 5).
//   node --test prototypes/exploration/tests/setout-while-reading.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePage } from "./page-harness.mjs";

test("a second set-out while the first one's places are still being read does nothing", async () => {
  const p = makePage({ console: "silent", els: true, raf: 1 });
  await new Promise(r => setTimeout(r, 200));
  assert.equal(p.run("PL.ready"), true);
  p.run("newWorld(45); S.phase = 'place'; S.exp = null;");
  // the state the first ✓ leaves while the places are coming: the loading line is up and the wait is on
  p.run("RT.making = true; RT.placeWait = { seed: hereSeed(), slot: hereRegion().slot, v: biomeVersion(S), cells: [G.spawns[0]] };");
  const before = p.run("S.expN");
  p.run("startExpedition('weather', G.spawns[0]);");
  assert.equal(p.run("S.exp"), null, "no expedition starts while the read is going");
  assert.equal(p.run("S.expN"), before, "no expedition is counted");
  assert.equal(p.run("S.phase"), "place", "still on the place picker");
});
