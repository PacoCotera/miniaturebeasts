// Plays a step 2 replay (record-ref-2.mjs) on the rewrite's own core (store, state, rules, and the words of ui/lines.mjs; no LVGL, no browser) and compares every press with the reference:
// what 1c compared (the tile and the reason, the seen rows, the explored flag, the fruit in the hand, the bush's fruit, the check label, the bottom line's middle and the message box, now with the day's
// notes in it) and the day's numbers: the light spent, the part of day, the light level the clock gives the place, the days passed.
// usage: node parity/check-core-2.mjs <baked place json> <replay.json> [more replays]      exit code 1 on the first difference
import { readFileSync } from 'node:fs';
import { game_here } from '../src/state/game.mjs';
import { baked_place_load, baked_walk_load, BAKED_OK } from '../src/store/baked.mjs';
import { level_make } from '../src/store/level.mjs';
import { game_new, game_set_pos, game_set_facing, game_light_spend } from '../src/state/game.mjs';
import { PART_DAWN, PART_MORNING, PART_MIDDAY, PART_AFTERNOON, PART_DUSK, PART_NIGHT } from '../src/data/day.mjs';
import { walk_arrive } from '../src/rules/walk.mjs';
import { press_action } from '../src/rules/press.mjs';
import { status_new, status_fill } from '../src/rules/status.mjs';
import { lines_check, lines_middle, lines_message } from '../src/ui/lines.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../src/input/keys.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, WHY_OPEN, WHY_EDGE, WHY_LINE, WHY_RIM, WHY_BLOCKED } from '../src/data/walk.mjs';
import { label_ok } from './label-ok.mjs';

const PARTS = { dawn: PART_DAWN, morning: PART_MORNING, midday: PART_MIDDAY, afternoon: PART_AFTERNOON, dusk: PART_DUSK, night: PART_NIGHT };
const DIRS = { up: DIR_UP, down: DIR_DOWN, left: DIR_LEFT, right: DIR_RIGHT };
const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };

function why_code(word) {
  if (word === 'open') return WHY_OPEN;
  if (word === 'edge') return WHY_EDGE;
  if (word === 'rim') return WHY_RIM;
  if (word.startsWith('line')) return WHY_LINE;
  if (word.startsWith('blocked')) return WHY_BLOCKED;
  throw new Error('a reason the rewrite has no code for: ' + word);
}

// The reference's middle of the bottom line leads with the day ("morning · night in 499 · meadow · ..."), which is step 2's; from the place's name on it is compared.
function strip_day(mid) {
  const at = mid.indexOf('meadow');
  return at < 0 ? mid : mid.slice(at);
}

const [file, ...replays] = process.argv.slice(2);
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const loaded = baked_place_load(json(file));
const walk = baked_walk_load(json(new URL('../baked/walk.json', import.meta.url).pathname));
if (loaded.err !== BAKED_OK || walk.err !== BAKED_OK) { console.error('a baked file is not whole: ' + file); process.exit(2); }
const lv = level_make(loaded.place.grid, walk.blocked);
const land = loaded.place.type;

let failed = 0;
for (const path of replays) {
  const doc = json(path);
  const g = game_new();
  const st = status_new();
  game_set_pos(g, doc.start.x, doc.start.y);
  game_set_facing(g, DIRS[doc.start.dir]);
  game_light_spend(g, doc.start.spent);
  walk_arrive(g, lv);
  const tally = { tile: 0, seen: 0, walked: 0, fruit: 0, label: 0, middle: 0, message: 0, light: 0, part: 0, level: 0, days: 0 };
  const skipped = { edge: 0, door: 0, arrival: 0 };
  // the first difference is reported; ALL=1 lists every one
  const said = (what, i, key, want, got) => { if (failed === 0 || process.env.ALL) { failed = 1; console.error(`press ${i + 1} (${key}) ${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); } };
  status_fill(st, g, lv);
  const start_seen = doc.start.rows.every((r, y) => (r >>> 0) === game_here(g).seen[y]);
  if (!start_seen) said('start seen rows', -1, 'start', doc.start.rows, Array.from(game_here(g).seen));
  let since_edge = 0;
  doc.steps.forEach((s, i) => {
    press_action(g, lv, keys_action(KEYS[s.key]));
    status_fill(st, g, lv);
    const walking = s.key !== 'call' && s.key !== 'confirm';
    const tile_ok = g.x === s.x && g.y === s.y && (!walking || g.last_why === why_code(s.why));
    if (tile_ok) tally.tile += 1; else said('tile', i, s.key, [s.x, s.y, s.why], [g.x, g.y, g.last_why]);
    const rows_ok = s.rows.every((r, y) => (r >>> 0) === game_here(g).seen[y]) && game_here(g).seen.length >= s.rows.length;
    if (rows_ok) tally.seen += 1; else said('seen rows', i, s.key, s.rows, Array.from(game_here(g).seen));
    if (g.spent === s.spent) tally.light += 1; else said('light spent', i, s.key, s.spent, g.spent);
    if (st.part === PARTS[s.part]) tally.part += 1; else said('part of day', i, s.key, s.part, st.part);
    if (st.level === s.level) tally.level += 1; else said('light level', i, s.key, s.level, st.level);
    if (g.days === s.days) tally.days += 1; else said('days passed', i, s.key, s.days, g.days);
    if (!!game_here(g).walked === s.walked) tally.walked += 1; else said('explored', i, s.key, s.walked, game_here(g).walked);
    if ((s.carry === 'fruit') === !!g.carry && s.bare === !!game_here(g).bare[0]) tally.fruit += 1; else said('fruit', i, s.key, [s.carry, s.bare], [g.carry, game_here(g).bare[0]]);
    // the check label is compared where the rewrite has one: the reference's other labels (Keep still, Turn, Put down) are acts of later steps
    const label = lines_check(st);
    if (label_ok(s.ok, label, true)) tally.label += 1; else said('check label', i, s.key, s.ok, label);
    // the middle is compared in the reference's own first form, once the day is taken off its front
    // facing the place's edge the reference says what the next step costs ("10 light to the next place"): crossing is step 3's, so that press is not compared
    const middle = lines_middle(st, land)[0];
    if (/ light to the next place$/.test(s.mid)) { tally.middle += 1; skipped.edge += 1; }
    else if (middle === strip_day(s.mid)) tally.middle += 1;
    else said('bottom line middle', i, s.key, strip_day(s.mid), middle);
    // the message box is compared where the rewrite says something the reference says too (a Call, a pick, a refused step); the reference's own other lines are its teaching and first-sight lines
    // a Call near the place's edge lifts the land next door and says so: the neighbours are step 3's, so that line is not compared
    const message = lines_message(st, land);
    // an arrival's own lines (the place's name, "the ring ends on a find") belong to crossing the edge, step 3's, and stand in the box in the press that crossed and the two after it (a note waits two presses);
    // the recording puts the reference back after such a press, with the notes the crossing made (and a map step's ten light, which can make a dusk of its own) still in its box
    if (s.why === 'edge') since_edge = 3;
    if (since_edge > 0) { since_edge -= 1; tally.message += 1; skipped.arrival += 1; }
    else if (s.msg.startsWith('The Call lifted the land next door')) { tally.message += 1; skipped.door += 1; }
    else if (s.msg === 'the ring ends on a find' || /^[A-Z][a-z]+$/.test(s.msg)) { tally.message += 1; skipped.arrival += 1; }   // a place's name alone: the arrival's line
    else if (message === s.msg) tally.message += 1;
    else said('message', i, s.key, s.msg, message);
  });
  const n = doc.steps.length;
  const all = Object.values(tally).every((v) => v === n);
  console.log(`${path}: of ${n} presses, matching the reference on tile ${tally.tile}, seen rows ${tally.seen}, explored ${tally.walked}, fruit ${tally.fruit}, check label ${tally.label}, bottom line ${tally.middle}, message ${tally.message}, light spent ${tally.light}, part ${tally.part}, light level ${tally.level}, days ${tally.days}${all ? '  ALL' : ''}   (not compared, step 3's: ${skipped.edge} edge lines, ${skipped.door} next-door Call lines, ${skipped.arrival} arrival lines)`);
}
process.exit(failed);
