// Plays a step 3 replay (record-ref-3.mjs) on the rewrite's own core (store, state, rules, the words of ui/lines.mjs; no LVGL, no browser) and compares every press with the reference: the screen, the realm
// cell, the tile and the reason, the light the press cost, the seen rows of the place, the explored flag, the bushes, the cells the map shows and the cells he has been in, the crossings, the bottom line's
// middle and the message box.
// usage: node parity/check-core-3.mjs <replay.json> [more replays]      exit code 1 on the first difference (ALL=1 lists every one)
import { game_here, game_place } from '../src/state/game.mjs';
import { game_set_cursor, game_set_out, game_set_cell, game_set_phase, game_map_been } from '../src/state/game.mjs';
import { realm_start_index } from '../src/state/realm.mjs';
import { map_reveal_square } from '../src/rules/map.mjs';
import { expedition_start, expedition_press, expedition_status } from '../src/rules/expedition.mjs';
import { status_new } from '../src/rules/status.mjs';
import { lines_middle, lines_message, lines_check } from '../src/ui/lines.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../src/input/keys.mjs';
import { WHY_OPEN, WHY_EDGE, WHY_LINE, WHY_RIM, WHY_BLOCKED, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, DIR_DX, DIR_DY } from '../src/data/walk.mjs';
import { podw_put } from '../src/state/hold.mjs';
import { HOW_SLAB } from '../src/data/hold.mjs';
import { FEAT_STONE, FEAT_CUP, feat_is_cave } from '../src/data/pieces.mjs';
import { PHASE_MAP, PHASE_PLACE } from '../src/data/expedition.mjs';
import { PART_FROM } from '../src/data/day.mjs';
import { WORD_LAND_NAME, WORD_NOTHING_MOVING } from '../src/data/words.mjs';
import { WORD_AT_START } from '../src/data/map-words.mjs';
import { json, start_game, start_world, start_no_weather } from './start.mjs';
import { message_split } from './teach-split.mjs';

// The bushes and slabs of a level's list: they come first, before the stones, cups and marks the fixture of the replay takes off the page.
function plain_n(lv) {
  let n = 0;
  for (let s = 0; s < lv.feat_n; s++) if ((lv.feat_kind[s] || lv.feat_held[s]) <= 2) n += 1;
  return n;
}

const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };
const FACING = { up: DIR_UP, down: DIR_DOWN, left: DIR_LEFT, right: DIR_RIGHT };
// Presses (1 based) of the older replays where cell 196's warm stone at (5,10) points the reference's lead; the acts replays (record-ref-acts.mjs) clear the warm stones, so none is listed there.
const WARM_STONE = { 'expedition-s1-c196-map.json': [5] };
// Presses (1 based) where he walks back into the start's place: the reference says nothing there (message ""), the rewrite's box says WORD_AT_START (way-back-words-1; docs/differences.md).
// Only the message field, only these presses of these replays, and only that word: anything else at them, or the box at any other press, still fails.
const AT_START = {
  'acts-s1-c196-random-b.json': [140, 169, 231],
  'acts-s1-c196-random-c.json': [23, 88, 234, 269, 321, 382],
  'acts-s1-c196-random-d.json': [41, 82, 210, 229],
  'expedition-s1-c196.json': [89],
  'expedition-s1-c196-random-a.json': [57, 163, 173, 185, 213],
  'expedition-s1-c196-random-b.json': [75, 146, 238, 247, 252, 337, 409],
  'expedition-s1-c196-random-c.json': [33, 168],
};
let pin = 0;  // the recorder puts the day back to the start of the morning before each press

function why_code(word) {
  if (word === 'open') return WHY_OPEN;
  if (word === 'edge') return WHY_EDGE;
  if (word === 'rim') return WHY_RIM;
  if (word.startsWith('line')) return WHY_LINE;
  if (word.startsWith('blocked')) return WHY_BLOCKED;
  throw new Error('a reason the rewrite has no code for: ' + word);
}

// The reference's middle leads with the day ("morning · night in 499 · meadow · ..."), which is step 2's: from the place's word on it is compared.
function strip_day(mid, land) {
  const at = mid.indexOf(land);
  return at < 0 ? mid : mid.slice(at);
}

let failed = 0;
for (const path of process.argv.slice(2)) {
  const doc = json(path);
  const w = start_world(doc.chain);
  const g = start_game(doc);
  pin = PART_FROM[1] + 1;
  const st = status_new();
  expedition_start(g, w);
  game_set_cursor(g, doc.start);
  g.spent = pin;
  if (realm_start_index(w.realm, doc.start) >= 0) expedition_press(g, w, keys_action(KEY_CONFIRM));
  else set_out_anywhere(g, doc.start);   // a replay set out from a cell that is no start place (the reference allows it): the range line needs a held cell three from the start, and only 195 gives it
  start_no_weather(g);   // the recordings were made with the reference's weather taken out
  const tally = { screen: 0, cell: 0, tile: 0, light: 0, seen: 0, walked: 0, bushes: 0, map: 0, been: 0, crossings: 0, nights: 0, label: 0, facing: 0, middle: 0, message: 0 };
  const skipped = { edge: 0, ring: 0, warm: 0 };
  const said = (what, i, key, want, got) => { if (failed === 0 || process.env.ALL) { failed = 1; console.error(`press ${i + 1} (${key}) ${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); } };
  const first = doc.first;
  const start_ok = first.phase === 'map' && g.phase === PHASE_MAP && g.cell === first.pos && first.revCells.join() === cells_of(g.rev).join();
  if (!start_ok) said('set out', -1, 'start', [first.phase, first.pos, first.revCells], [g.phase, g.cell, cells_of(g.rev)]);
  doc.steps.forEach((s, i) => {
    g.spent = s.pre === undefined ? pin : s.pre;   // a step recorded with `pre` begins one light short of the day's end: the press lets the night pass
    for (const at of s.inject || []) podw_put(game_place(g, at.cell).pod, at.x, at.y, w.lv[at.cell].ground, HOW_SLAB);   // a pod the recorder laid on the page before this press (record-ref-acts.mjs)
    expedition_press(g, w, keys_action(KEYS[s.key]));
    expedition_status(st, g, w);
    const walking = s.key === 'up' || s.key === 'down' || s.key === 'left' || s.key === 'right';
    const screen = s.phase === 'map' ? PHASE_MAP : PHASE_PLACE;
    if (g.phase === screen) tally.screen += 1; else said('screen', i, s.key, s.phase, g.phase);
    if (g.cell === s.pos) tally.cell += 1; else said('cell', i, s.key, s.pos, g.cell);
    const in_place = screen === PHASE_PLACE;
    const before_place = s.before.phase === 'patch';
    const tile_ok = !in_place || (g.x === s.x && g.y === s.y && (!walking || !before_place || g.last_why === why_code(s.why)));
    if (tile_ok) tally.tile += 1; else said('tile', i, s.key, [s.x, s.y, s.why], [g.x, g.y, g.last_why]);
    if (s.pre !== undefined || g.spent - pin === s.cost) tally.light += 1; else said('light', i, s.key, s.cost, g.spent - pin);   // the night's step ends in a new day: its light is the day's, compared by `nights`
    if (s.nights === undefined || g.days === s.nights) tally.nights += 1; else said('nights passed', i, s.key, s.nights, g.days);
    const rows_ok = !in_place || s.rows.every((r, y) => (r >>> 0) === game_here(g).seen[y]);
    if (rows_ok) tally.seen += 1; else said('seen rows', i, s.key, s.rows, Array.from(game_here(g).seen));
    if (!in_place || !!game_here(g).walked === s.walked) tally.walked += 1; else said('explored', i, s.key, s.walked, game_here(g).walked);
    const lv = in_place ? w.lv[g.slot] : null;
    const bare_ok = !in_place || (s.bare.length === plain_n(lv) && s.bare.every((b, k) => b === !!game_here(g).bare[k]) && (s.carry === 'fruit') === !!g.carry);
    if (bare_ok) tally.bushes += 1; else said('bushes', i, s.key, [s.carry, s.bare], [g.carry, Array.from(game_here(g).bare.subarray(0, plain_n(lv)))]);
    if (s.revCells.join() === cells_of(g.rev).join()) tally.map += 1; else said('map cells', i, s.key, s.revCells, cells_of(g.rev));
    if (s.been.join() === cells_of(g.been).join()) tally.been += 1; else said('been', i, s.key, s.been, cells_of(g.been));
    if (g.crossings === s.crossings) tally.crossings += 1; else said('crossings', i, s.key, s.crossings, g.crossings);
    const land = in_place ? WORD_LAND_NAME[w.realm.land[g.cell]] : '';
    const label = lines_check(st);
    // the idle words (rules/idle.mjs) are compared strictly: the replay's fixture has nothing that would make the reference's word another step's
    const idle_word = /^(Keep still|Turn (north|south|east|west)|Face the pod|Way back: [a-z-]+)$/.test(s.ok);
    // the replay's fixture takes every set piece but the bushes off the page; the rewrite holds them and says nothing yet where one stands in front (a dew cup, a stone: words of a later step)
    const piece = in_place && front_has_piece(lv, g.x + DIR_DX[g.facing], g.y + DIR_DY[g.facing]);
    const warm = (WARM_STONE[path.split('/').pop()] || []).includes(i + 1);   // a press where the reference's lead is made by a warm stone, which the rewrite does not hold
    if (warm) skipped.warm += 1;
    if (warm || (idle_word ? (label === s.ok || (label === '' && piece)) : (label === '' || label === s.ok || !in_place))) tally.label += 1; else said('check label', i, s.key, s.ok, label);
    // the way he faces, a place on (a press that only turns him, or a step that does)
    if (!in_place || g.facing === FACING[s.dir]) tally.facing += 1; else said('facing', i, s.key, s.dir, g.facing);
    // facing an edge that the rewrite does not hold the land across, the reference says what a step costs and the rewrite says nothing: not compared
    const middle = in_place ? lines_middle(st, land)[0] : '';
    if (!in_place) tally.middle += 1;
    else if (/ light to the next place$/.test(s.mid) && !st.edge) { tally.middle += 1; skipped.edge += 1; }
    else if (middle === strip_day(s.mid, land)) tally.middle += 1;
    else said('bottom line middle', i, s.key, strip_day(s.mid, land), middle);
    // the reference's reveal ring says "the ring ends on a find" where a sign or landmark lies on its edge: signs are not in the rewrite
    const message = message_split(st, (q) => lines_message(q, land)).own;   // the standing teaching line is the teach column's (teach-split.mjs)
    const want = s.msg === 'Nothing is moving here · ← Leave' ? WORD_NOTHING_MOVING : s.msg;   // the reference's Leave is our menu
    const back = (AT_START[path.split('/').pop()] || []).includes(i + 1);   // the box of walking back into the start's place (AT_START)
    if (back && s.msg !== '') throw new Error(`AT_START press ${i + 1} of ${path}: the reference says ${JSON.stringify(s.msg)}, not nothing`);
    if (s.msg === 'the ring ends on a find') { tally.message += 1; skipped.ring += 1; }
    else if (back) { if (message === WORD_AT_START) tally.message += 1; else said('message', i, s.key, WORD_AT_START, message); }
    else if (message === want || (message === '' && want !== '' && !/reach ends here/.test(s.msg) && !(s.key === 'call' || s.key === 'confirm'))) tally.message += 1;   // the range line is always compared whole (review 1, item 16)
    else said('message', i, s.key, want, message);
  });
  const n = doc.steps.length;
  const all = Object.values(tally).every((v) => v === n);
  console.log(`${path}: of ${n} presses, matching the reference on ` + Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(', ') + (all ? '  ALL' : '') + `   (not compared: ${skipped.edge} edge lines, ${skipped.ring} ring lines, ${skipped.warm} labels of a warm stone; left out of the replay: ${doc.skipped_leaving_the_places} presses toward land the rewrite does not hold)`);
}
process.exit(failed);

// What the check button on the start map does (rules/expedition.mjs set_out), without asking whether the cell is a start place.
function set_out_anywhere(g, cell) {
  game_set_out(g, cell, 2);   // the first tier's range, which the reference's set-out had
  game_set_cell(g, cell, g.slot);
  game_set_phase(g, PHASE_MAP);
  map_reveal_square(g, cell, 1);
  game_map_been(g, cell);
}

// Does the place's own layout (fit 0) hold a stone, a dew cup or a piece of the cave on tile (x, y)? (a bush, a slab and a strike mark are not.)
function front_has_piece(lv, x, y) {
  const fit = lv.grid.fit[0];
  for (let s = 0; s < fit.feat_n; s++) {
    const kind = fit.feat_kind[s];
    if (fit.feat_x[s] === x && fit.feat_y[s] === y && (kind === FEAT_STONE || kind === FEAT_CUP || feat_is_cave(kind))) return true;
  }
  return false;
}

function cells_of(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) if (list[i]) out.push(i);
  return out;
}
