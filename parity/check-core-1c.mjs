// Plays a step 1c replay (record-ref-1c.mjs) on the rewrite's own core (store, state, rules, and the words of ui/lines.mjs; no LVGL, no browser) and compares every press with the reference:
// the tile and the reason, the seen rows, the explored flag, the fruit in the hand, the bush's fruit, the check label, the bottom line's middle and the message box.
// usage: node parity/check-core-1c.mjs <baked place json> <replay.json> [more replays]      exit code 1 on the first difference
import { lines_message } from '../src/ui/lines.mjs';
import { WHY_BLOCKED } from '../src/data/walk.mjs';
import { start_place, START_LAND } from './start.mjs';
import { core_open, core_press } from './check-core-lib.mjs';

const [file, ...replays] = process.argv.slice(2);
const { lv } = start_place(file);

const run = { failed: 0 };
for (const path of replays) {
  const c = core_open(path, lv, { tile: 0, seen: 0, walked: 0, fruit: 0, label: 0, middle: 0, message: 0 }, { edge: 0, door: 0 }, run);
  const { doc, g, st, tally, skipped, said } = c;
  doc.steps.forEach((s, i) => {
    const walking = core_press(c, s, i, START_LAND);
    // the message box is compared where the rewrite says something the reference says too (a Call, a pick, a refused step); the reference's own other lines are its teaching and first-sight lines
    // a Call near the place's edge lifts the land next door and says so: the neighbours are step 3's, so that line is not compared
    const message = lines_message(st, START_LAND);
    if (s.msg.startsWith('The Call lifted the land next door')) { tally.message += 1; skipped.door += 1; }
    else if (message === s.msg || (message === '' && s.msg !== '' && !(s.key === 'call' || s.key === 'confirm' || (walking && g.last_why === WHY_BLOCKED)))) tally.message += 1;
    else said('message', i, s.key, s.msg, message);
  });
  const n = doc.steps.length;
  const all = Object.values(tally).every((v) => v === n);
  console.log(`${path}: of ${n} presses, matching the reference on tile ${tally.tile}, seen rows ${tally.seen}, explored ${tally.walked}, fruit ${tally.fruit}, check label ${tally.label}, bottom line ${tally.middle}, message ${tally.message}${all ? '  ALL' : ''}   (not compared, step 3's: ${skipped.edge} edge lines, ${skipped.door} next-door Call lines)`);
}
process.exit(run.failed);
