// The one copy of what step 1c's and step 2's checkers share (check-core-1c.mjs, check-core-2.mjs): the start of a replay on the rewrite's core and, for each press, the comparison of the tile and the reason, the seen rows,
// the explored flag, the fruit in the hand, the check label and the bottom line's middle with the reference. A checker names what is its own: more tally keys, what it compares between the rows and the explored flag, the message box.
import { game_here } from '../src/state/game.mjs';
import { press_action } from '../src/rules/press.mjs';
import { status_new, status_fill } from '../src/rules/status.mjs';
import { lines_check, lines_middle } from '../src/ui/lines.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../src/input/keys.mjs';
import { WHY_OPEN, WHY_EDGE, WHY_LINE, WHY_RIM, WHY_BLOCKED } from '../src/data/walk.mjs';
import { label_ok } from './label-ok.mjs';
import { json, start_game, start_walk, START_NAMES } from './start.mjs';

export const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };

export function why_code(word) {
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

// A replay read and its game started: { doc, g, st, tally, skipped, said, failed() }. `failed` is shared by all replays of a run; `said` reports the first difference (ALL=1 lists every one).
export function core_open(path, lv, tally, skipped, run) {
  const doc = json(path);
  const g = start_game(doc);
  const st = status_new();
  start_walk(g, doc, lv);
  const said = (what, i, key, want, got) => { if (run.failed === 0 || process.env.ALL) { run.failed = 1; console.error(`press ${i + 1} (${key}) ${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); } };
  const c = { doc, g, st, lv, tally, skipped, said };
  status_fill(st, g, lv);
  const start_seen = doc.start.rows.every((r, y) => (r >>> 0) === game_here(g).seen[y]);
  if (!start_seen) said('start seen rows', -1, 'start', doc.start.rows, Array.from(game_here(g).seen));
  return c;
}

// One press of the replay played and compared; `between` runs after the rows (step 2's day numbers). Returns whether the press was a walk.
export function core_press(c, s, i, land, between) {
  const { g, st, lv, tally, said } = c;
  press_action(g, lv, keys_action(KEYS[s.key]), null, START_NAMES);
  status_fill(st, g, lv);
  const walking = s.key !== 'call' && s.key !== 'confirm';
  const tile_ok = g.x === s.x && g.y === s.y && (!walking || g.last_why === why_code(s.why));
  if (tile_ok) tally.tile += 1; else said('tile', i, s.key, [s.x, s.y, s.why], [g.x, g.y, g.last_why]);
  const rows_ok = s.rows.every((r, y) => (r >>> 0) === game_here(g).seen[y]) && game_here(g).seen.length >= s.rows.length;
  if (rows_ok) tally.seen += 1; else said('seen rows', i, s.key, s.rows, Array.from(game_here(g).seen));
  if (between) between();
  if (!!game_here(g).walked === s.walked) tally.walked += 1; else said('explored', i, s.key, s.walked, game_here(g).walked);
  if ((s.carry === 'fruit') === !!g.carry && s.bare === !!game_here(g).bare[0]) tally.fruit += 1; else said('fruit', i, s.key, [s.carry, s.bare], [g.carry, game_here(g).bare[0]]);
  // the check label is compared where the rewrite has one: the reference's other labels (Keep still, Turn, Put down) are acts of later steps
  const label = lines_check(st);
  if (label_ok(s.ok, label, true)) tally.label += 1; else said('check label', i, s.key, s.ok, label);
  // the middle is compared in the reference's own first form, once the day is taken off its front
  // facing the place's edge the reference says what the next step costs ("10 light to the next place"): crossing is step 3's, so that press is not compared
  const middle = lines_middle(st, land)[0];
  if (/ light to the next place$/.test(s.mid)) { tally.middle += 1; c.skipped.edge += 1; }
  else if (middle === strip_day(s.mid)) tally.middle += 1;
  else said('bottom line middle', i, s.key, strip_day(s.mid), middle);
  return walking;
}
