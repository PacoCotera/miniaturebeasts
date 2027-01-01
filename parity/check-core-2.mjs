// Plays a step 2 replay (record-ref-2.mjs) on the rewrite's own core (store, state, rules, and the words of ui/lines.mjs; no LVGL, no browser) and compares every press with the reference:
// what 1c compared (the tile and the reason, the seen rows, the explored flag, the fruit in the hand, the bush's fruit, the check label, the bottom line's middle and the message box, now with the day's
// notes in it) and the day's numbers: the light spent, the part of day, the light level the clock gives the place, the days passed.
// usage: node parity/check-core-2.mjs <baked place json> <replay.json> [more replays]      exit code 1 on the first difference
import { PART_DAWN, PART_MORNING, PART_MIDDAY, PART_AFTERNOON, PART_DUSK, PART_NIGHT } from '../src/data/day.mjs';
import { lines_message } from '../src/ui/lines.mjs';
import { start_place, START_LAND } from './start.mjs';
import { core_open, core_press } from './check-core-lib.mjs';

// Presses (1 based) where the reference says "Dusk. Night in 50." or "Night. Dawn in 50." and the rewrite says the same with " light." after the number (dusk-light-words-1; docs/differences.md).
// Only these presses of these replays, only the message field, and only that word: the other presses, the other fields and the other replays are compared as before.
const LIGHT_WORD = {
  'day-s1-c196-loop.json': [501, 551],
  'day-s1-c196-random.json': [634, 692],
  'day-s1-c29-loop.json': [503, 553],
  'day-s1-c29-pick-dusk.json': [15],
  'day-s1-c29-random.json': [683],
};
const PARTS = { dawn: PART_DAWN, morning: PART_MORNING, midday: PART_MIDDAY, afternoon: PART_AFTERNOON, dusk: PART_DUSK, night: PART_NIGHT };

const [file, ...replays] = process.argv.slice(2);
const { lv } = start_place(file);

const run = { failed: 0 };
for (const path of replays) {
  const c = core_open(path, lv, { tile: 0, seen: 0, walked: 0, fruit: 0, label: 0, middle: 0, message: 0, light: 0, part: 0, level: 0, days: 0 }, { edge: 0, door: 0, arrival: 0 }, run);
  const { doc, g, st, tally, skipped, said } = c;
  let since_edge = 0;
  doc.steps.forEach((s, i) => {
    core_press(c, s, i, START_LAND, () => {
      if (g.spent === s.spent) tally.light += 1; else said('light spent', i, s.key, s.spent, g.spent);
      if (st.part === PARTS[s.part]) tally.part += 1; else said('part of day', i, s.key, s.part, st.part);
      // the one deliberate difference: the reference lights the first half of the dawn as dusk (level 6);
      // the rewrite's dawn is a clear level with its own table
      const level = s.part === 'dawn' && s.level === 6 ? 0 : s.level;
      if (st.level === level) tally.level += 1; else said('light level', i, s.key, level, st.level);
      if (g.days === s.days) tally.days += 1; else said('days passed', i, s.key, s.days, g.days);
    });
    // the message box is compared where the rewrite says something the reference says too (a Call, a pick, a refused step); the reference's own other lines are its teaching and first-sight lines
    // a Call near the place's edge lifts the land next door and says so: the neighbours are step 3's, so that line is not compared
    const message = lines_message(st, START_LAND);
    const light = (LIGHT_WORD[path.split('/').pop()] || []).includes(i + 1);   // the dusk or night line that says its unit (LIGHT_WORD)
    if (light && !/^(Dusk\. Night|Night\. Dawn) in \d+\.$/.test(s.msg)) throw new Error(`LIGHT_WORD press ${i + 1} of ${path}: the reference says ${JSON.stringify(s.msg)}, not a dusk or night line`);
    // an arrival's own lines (the place's name, "the ring ends on a find") belong to crossing the edge, step 3's, and stand in the box in the press that crossed and the two after it (a note waits two presses);
    // the recording puts the reference back after such a press, with the notes the crossing made (and a map step's ten light, which can make a dusk of its own) still in its box
    if (s.why === 'edge') since_edge = 3;
    if (since_edge > 0) { since_edge -= 1; tally.message += 1; skipped.arrival += 1; }
    else if (s.msg.startsWith('The Call lifted the land next door')) { tally.message += 1; skipped.door += 1; }
    else if (s.msg === 'the ring ends on a find' || /^[A-Z][a-z]+$/.test(s.msg)) { tally.message += 1; skipped.arrival += 1; }   // a place's name alone: the arrival's line
    else if (light) { if (message === s.msg.replace(/\.$/, ' light.')) tally.message += 1; else said('message', i, s.key, s.msg.replace(/\.$/, ' light.'), message); }
    else if (message === s.msg) tally.message += 1;
    else said('message', i, s.key, s.msg, message);
  });
  const n = doc.steps.length;
  const all = Object.values(tally).every((v) => v === n);
  console.log(`${path}: of ${n} presses, matching the reference on tile ${tally.tile}, seen rows ${tally.seen}, explored ${tally.walked}, fruit ${tally.fruit}, check label ${tally.label}, bottom line ${tally.middle}, message ${tally.message}, light spent ${tally.light}, part ${tally.part}, light level ${tally.level}, days ${tally.days}${all ? '  ALL' : ''}   (not compared, step 3's: ${skipped.edge} edge lines, ${skipped.door} next-door Call lines, ${skipped.arrival} arrival lines)`);
}
process.exit(run.failed);
