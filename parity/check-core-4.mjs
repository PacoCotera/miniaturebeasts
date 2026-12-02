// Plays a step 4 replay (record-ref-4.mjs) on the rewrite's own core (store, state, rules, and the words of ui/lines.mjs; no LVGL, no browser) and compares every press with the reference:
// the tile and the reason, the seen rows, the fruit, the check label, the bottom line's middle and the message box, and step 4's own: the hold (Energy, Data, Essence and the pods in the case),
// each slab (moved, where it lies, what is left under it) and the pods lying in the place (where, their ground, how they came, whether a Call outlined them).
// usage: node parity/check-core-4.mjs <baked place json> <replay.json> [more replays]      exit code 1 on a difference
import { readFileSync } from 'node:fs';
import { game_here } from '../src/state/game.mjs';
import { baked_place_load, baked_walk_load, BAKED_OK } from '../src/store/baked.mjs';
import { level_make } from '../src/store/level.mjs';
import { game_new, game_set_pos, game_set_facing } from '../src/state/game.mjs';
import { hold_set_mat } from '../src/state/hold.mjs';
import { walk_arrive } from '../src/rules/walk.mjs';
import { press_action } from '../src/rules/press.mjs';
import { status_new, status_fill } from '../src/rules/status.mjs';
import { lines_check, lines_middle, lines_message } from '../src/ui/lines.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../src/input/keys.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, WHY_OPEN, WHY_EDGE, WHY_LINE, WHY_RIM, WHY_BLOCKED } from '../src/data/walk.mjs';
import { FEAT_SLAB, HOW_SLAB } from '../src/data/hold.mjs';
import { label_ok } from './label-ok.mjs';
import { WORD_GROUND } from '../src/data/hold-words.mjs';

const DIRS = { up: DIR_UP, down: DIR_DOWN, left: DIR_LEFT, right: DIR_RIGHT };
const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };
const OURS = ['Push the slab', 'Pick up the Essence', 'Pick up the find', 'Take the pod', 'Pick up the fruit', 'Veiled · Call to see', 'Hands full'];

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
  const at = mid.search(/meadow|rock field|pond edge|wood/);
  return at < 0 ? mid : mid.slice(at);
}

const [file, ...replays] = process.argv.slice(2);
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const loaded = baked_place_load(json(file));
const walk = baked_walk_load(json(new URL('../baked/walk.json', import.meta.url).pathname));
if (loaded.err !== BAKED_OK || walk.err !== BAKED_OK) { console.error('a baked file is not whole: ' + file); process.exit(2); }
const lv = level_make(loaded.place.grid, walk.blocked);
const land = lv.land_word;

// The slabs of the level, in the reference's order (the baked list's order of the 's' features).
const slab_slots = [];
for (let s = 0; s < lv.feat_n; s++) if (lv.feat_kind[s] === FEAT_SLAB) slab_slots.push(s);

let failed = 0;
for (const path of replays) {
  const doc = json(path);
  const g = game_new();
  const st = status_new();
  game_set_pos(g, doc.start.x, doc.start.y);
  game_set_facing(g, DIRS[doc.start.dir]);
  hold_set_mat(g.hold, 0, doc.start.hold.e);
  hold_set_mat(g.hold, 1, doc.start.hold.d);
  hold_set_mat(g.hold, 2, doc.start.hold.s);
  walk_arrive(g, lv);
  const tally = { tile: 0, seen: 0, fruit: 0, label: 0, middle: 0, message: 0, hold: 0, slabs: 0, pods: 0, light: 0 };
  const skipped = { edge: 0, door: 0 };
  const said = (what, i, key, want, got) => { if (failed === 0 || process.env.ALL) { failed = 1; console.error(`press ${i + 1} (${key}) ${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); } };
  status_fill(st, g, lv);
  if (!doc.start.rows.every((r, y) => (r >>> 0) === game_here(g).seen[y])) said('start seen rows', -1, 'start', doc.start.rows, Array.from(game_here(g).seen));
  doc.steps.forEach((s, i) => {
    const label_before = lines_check(st);
    const spent_before = g.spent;
    press_action(g, lv, keys_action(KEYS[s.key]));
    status_fill(st, g, lv);
    const walking = s.key !== 'call' && s.key !== 'confirm';
    const tile_ok = g.x === s.x && g.y === s.y && (!walking || g.last_why === why_code(s.why));
    if (tile_ok) tally.tile += 1; else said('tile', i, s.key, [s.x, s.y, s.why], [g.x, g.y, g.last_why]);
    if (s.rows.every((r, y) => (r >>> 0) === game_here(g).seen[y]) && game_here(g).seen.length >= s.rows.length) tally.seen += 1; else said('seen rows', i, s.key, s.rows, Array.from(game_here(g).seen));
    if ((s.carry === 'fruit') === !!g.carry && (s.bare === null || s.bare === !!game_here(g).bare[0])) tally.fruit += 1; else said('fruit', i, s.key, [s.carry, s.bare], [g.carry, game_here(g).bare[0]]);
    // the check label: the rewrite's, when it has one, is the reference's; and where the reference says one of step 4's, the rewrite says the same
    const label = lines_check(st);
    if ((label === '' && !OURS.includes(s.ok)) || (label !== '' && label_ok(s.ok, label, true))) tally.label += 1; else said('check label', i, s.key, s.ok, label);
    const middle = lines_middle(st, land)[0];
    if (/ light to the next place$/.test(s.mid)) { tally.middle += 1; skipped.edge += 1; }
    else if (middle === strip_day(s.mid)) tally.middle += 1;
    else said('bottom line middle', i, s.key, strip_day(s.mid), middle);
    // the message: strict on a press of the check button that did something (the label said so before it), and on a refused step; a Call near the edge lifts the next place's land (step 3's)
    const message = lines_message(st, land);
    const acted = s.key === 'confirm' && OURS.slice(0, 5).includes(label_before);
    if (s.msg.startsWith('The Call lifted the land next door')) { tally.message += 1; skipped.door += 1; }
    else if (message === s.msg) tally.message += 1;
    else if (message === '' && s.msg !== '' && !acted && s.key !== 'call' && !(walking && g.last_why === WHY_BLOCKED)) tally.message += 1;
    else said('message', i, s.key, s.msg, message);
    // the light the press spent: one for a step, a Call, a pick, a push or a take; a refused press spends none (an edge press is step 3's)
    if (s.why === 'edge' || g.spent - spent_before === s.cost) tally.light += 1; else said('light', i, s.key, s.cost, g.spent - spent_before);
    // the hold
    const pods_held = [];
    for (let p = 0; p < g.hold.pod_n; p++) pods_held.push({ g: WORD_GROUND[g.hold.pod_ground[p]], how: g.hold.pod_how[p] === HOW_SLAB ? 'slab' : 'ground' });
    const hold_ok = s.hold.e === g.hold.mat[0] && s.hold.d === g.hold.mat[1] && s.hold.s === g.hold.mat[2] && JSON.stringify(s.hold.pods) === JSON.stringify(pods_held);
    if (hold_ok) tally.hold += 1; else said('hold', i, s.key, s.hold, { e: g.hold.mat[0], d: g.hold.mat[1], s: g.hold.mat[2], pods: pods_held });
    // each slab
    const slabs = slab_slots.map((slot, n) => ({ id: 's' + lv.feat_id[slot], moved: game_here(g).slab.moved[slot], x: game_here(g).slab.moved[slot] ? game_here(g).slab.x[slot] : lv.feat_x[slot], y: game_here(g).slab.moved[slot] ? game_here(g).slab.y[slot] : lv.feat_y[slot], left: game_here(g).slab.left[slot] }));
    if (JSON.stringify(s.slabs.map((q) => ({ id: q.id, moved: q.moved, x: q.x, y: q.y, left: q.left }))) === JSON.stringify(slabs)) tally.slabs += 1; else said('slabs', i, s.key, s.slabs, slabs);
    // the pods lying in the place
    const lying = [];
    for (let p = 0; p < game_here(g).pod.n; p++) lying.push({ x: game_here(g).pod.x[p], y: game_here(g).pod.y[p], g: WORD_GROUND[game_here(g).pod.ground[p]], how: game_here(g).pod.how[p] === HOW_SLAB ? 'slab' : 'ground', out: game_here(g).pod.out[p] });
    if (JSON.stringify(s.pods.map((q) => ({ x: q.x, y: q.y, g: q.g, how: q.how, out: q.out }))) === JSON.stringify(lying)) tally.pods += 1; else said('pods', i, s.key, s.pods, lying);
  });
  const n = doc.steps.length;
  const all = Object.values(tally).every((v) => v === n);
  console.log(`${path}: of ${n} presses, matching the reference on tile ${tally.tile}, seen rows ${tally.seen}, fruit ${tally.fruit}, check label ${tally.label}, bottom line ${tally.middle}, message ${tally.message}, hold ${tally.hold}, slabs ${tally.slabs}, pods ${tally.pods}, light ${tally.light}${all ? '  ALL' : ''}   (not compared, step 3's: ${skipped.edge} edge lines, ${skipped.door} next-door Call lines)`);
}
process.exit(failed);
