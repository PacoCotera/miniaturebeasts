// The Probe's screen: the pad moves the brackets over the signs met in reading order and stops at the ends; the screen says the tier, how
// much of the reach is explored, the price of the next tier and which signs and species are known. Run: node --test src/ui/probe.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_LEFT, ACT_RIGHT, ACT_UP, ACT_DOWN, ACT_CONFIRM } from '../data/codes.mjs';
import {
  TILE_COLS, TILE_ROWS, TILE_Y0, MARK_TILES, MARK_N, TILE_PITCH, DOT_SHOWN, DOT_HERE, DOT_EXPLORED, GUIDE_STEP, GUIDE_PIC_DX, GUIDE_PIC_DY, GUIDE_Y,
} from '../data/probe.mjs';
import { TILE_NAME, TILE_COUNT } from '../data/probe-tiles.mjs';
import {
  WORD_PROBE, WORD_TIER, WORD_MARKS, WORD_SIGNS, WORD_SIGNS_NONE, WORD_GUIDE_NONE, WORD_EXPLORED, WORD_TIER_TWO,
} from '../data/probe-words.mjs';
import { probe_new } from '../rules/probe.mjs';
import { probe_build, probe_open, probe_close, probe_is_open, probe_key, probe_show } from './probe.mjs';
import { type_clean } from './type.mjs';
import { screens_fixture, said_since } from './screens-fixture.mjs';
import { PHASE_START } from '../data/expedition.mjs';
import { WORD_START_NOTE } from '../data/map-words.mjs';
import { status_new } from '../rules/status.mjs';
import { screen_show } from './screen.mjs';

const log = screens_fixture();
// The tiles that are no marks, in the order of the tiles: what the signs met are in these tests.
const SIGN_TILES = Array.from({ length: TILE_COUNT }, (_, tile) => tile).filter((tile) => !MARK_TILES.includes(tile));
// The name the brackets show on the n-th place of the list: the marks first, then the signs.
const LIST = [...MARK_TILES, ...SIGN_TILES];
const picture = { dsc: 5, dx: 0, dy: 0 };
probe_build({
  tile: Array.from({ length: TILE_COUNT }, () => picture), bg: picture, slot: [picture, picture, picture], energy: picture,
  pods: Array.from({ length: 8 }, () => picture), guide: [picture, picture, picture],
});

// A record with `signs` met (tile numbers 0, 1, 2, ...) and a reach square of 3 x 3 with its middle explored.
function record_with(signs) {
  const pr = probe_new();
  pr.sign_n = signs;
  for (let i = 0; i < signs; i++) pr.sign[i] = SIGN_TILES[i];
  pr.side = 3;
  pr.shield_max = 3;
  pr.shield = 2;
  pr.hold = 2;
  pr.dot.fill(DOT_SHOWN);
  pr.dot[4] = DOT_SHOWN | DOT_HERE | DOT_EXPLORED;
  pr.total = 9;
  pr.filled = 1;
  return pr;
}

// The name of the place `at` of the list.
function named(at) {
  return type_clean(TILE_NAME[LIST[at]]);
}

// The name of the sign the brackets are on after the keys: shown at the right of the signs' heading.
function focused_after(pr, keys) {
  for (const key of keys) probe_key(pr, key);
  const from = log.length;
  probe_show(pr);
  const names = said_since(log, from).filter((words) => TILE_NAME.map(type_clean).includes(words));
  return names[names.length - 1];
}

test('the Probe opens on its first sign and closes', () => {
  probe_open();
  assert.equal(probe_is_open(), 1);
  probe_close();
  assert.equal(probe_is_open(), 0);
});

test('the brackets move one sign at a time in reading order and rows are TILE_COLS signs long', () => {
  const pr = record_with(12);
  probe_open();
  assert.equal(focused_after(pr, []), named(0));
  assert.equal(focused_after(pr, [ACT_RIGHT]), named(1));
  assert.equal(focused_after(pr, [ACT_DOWN]), named(1 + TILE_COLS));
  assert.equal(focused_after(pr, [ACT_UP, ACT_LEFT]), named(0));
});

test('a way with no sign leaves the brackets where they are, and a key that is not the pad does nothing', () => {
  const pr = record_with(3);
  probe_open();
  assert.equal(focused_after(pr, [ACT_LEFT, ACT_UP]), named(0), 'nothing before the first');
  assert.equal(focused_after(pr, [ACT_DOWN]), named(TILE_COLS), 'a row down');
  assert.equal(focused_after(pr, Array(60).fill(ACT_RIGHT).concat([ACT_CONFIRM])), named(MARK_N + 2), 'stops at the last');
});

test('the screen says the Probe’s tier and how much of the reach is explored', () => {
  const pr = record_with(0);
  pr.tier = 2;
  const from = log.length;
  probe_show(pr);
  const said = said_since(log, from);
  assert.ok(said.includes(WORD_PROBE));
  assert.ok(said.includes(type_clean(WORD_TIER + 2)));
  assert.ok(said.includes(1 + WORD_EXPLORED[0] + 9 + WORD_EXPLORED[1]));
});

test('with nothing met the signs and the field guide say so', () => {
  const from = log.length;
  probe_show(record_with(0));
  const said = said_since(log, from);
  assert.ok(said.includes(WORD_SIGNS_NONE));
  assert.ok(said.includes(WORD_GUIDE_NONE));
});

test('the field guide shows a kind\'s picture at its token, 6 right and 24 below, and none for a kind the pack lacks', () => {
  const pr = record_with(0);
  pr.known_n = 2;
  pr.known[0] = 0;
  pr.known[1] = 5;
  const from = log.length;
  probe_show(pr);
  const places = log.slice(from).filter((call) => call.name === 'obj_set_pos').map((call) => [call.args[1], call.args[2]]);
  assert.ok(places.some(([x, y]) => x === 24 + GUIDE_PIC_DX && y === GUIDE_Y + GUIDE_PIC_DY), 'the first kind\'s picture');
  assert.ok(!places.some(([x, y]) => x === 24 + GUIDE_STEP + GUIDE_PIC_DX && y === GUIDE_Y + GUIDE_PIC_DY), 'a kind with no picture has none');
});

test('the price of the next tier is told only while there is one', () => {
  const pr = record_with(0);
  pr.tier_two = 1;
  let from = log.length;
  probe_show(pr);
  assert.ok(said_since(log, from).some((words) => words.startsWith(WORD_TIER_TWO[0])));
  pr.tier_two = 0;
  from = log.length;
  probe_show(pr);
  assert.equal(said_since(log, from).some((words) => words.startsWith(WORD_TIER_TWO[0])), false);
});

test('opened from the start map the bar says the tier alone, and the map’s note is back when the Probe closes', () => {
  const st = { ...status_new(), phase: PHASE_START, exp_n: 1 };
  const note = type_clean(WORD_START_NOTE);
  let from = log.length;
  screen_show(st, 'meadow', -1, 0);
  assert.ok(said_since(log, from).includes(note), 'the start map shows its note');
  probe_open();
  from = log.length;
  const pr = record_with(0);
  pr.tier = 1;
  probe_show(pr);
  const over = said_since(log, from);
  assert.ok(over.includes(type_clean(WORD_TIER + 1)));
  assert.ok(over.includes(''), 'the note is taken off');
  assert.ok(!over.includes(note));
  probe_close();
  from = log.length;
  screen_show(st, 'meadow', -1, 0);
  assert.ok(said_since(log, from).includes(note));
});

test('all tiles met wrap onto rows of the band; the list scrolls a row past the fourth, and every tile can be reached', () => {
  const pr = record_with(SIGN_TILES.length);
  probe_open();
  // a row at a time down to the fifth row, which scrolls in: the band holds TILE_ROWS rows and the sign in focus is named
  assert.equal(focused_after(pr, Array(TILE_ROWS).fill(ACT_DOWN)), named(MARK_N + TILE_COLS));
  const from = log.length;
  probe_show(pr);
  const spots = log.slice(from).filter(
    (call) => call.name === 'obj_set_pos' && call.args[2] >= TILE_Y0 && call.args[2] < 400 && (call.args[1] - 21) % TILE_PITCH === 0
  );
  assert.ok(spots.length > 0);
  for (const spot of spots) assert.ok(spot.args[2] + 40 <= GUIDE_Y, 'no tile lies on the field guide');
  // to the last tile, and back to the first
  assert.equal(focused_after(pr, Array(TILE_COUNT).fill(ACT_RIGHT)), named(TILE_COUNT - 1));
  assert.equal(focused_after(pr, Array(TILE_COUNT).fill(ACT_LEFT)), named(0));
});

function tiles_shown(pr) {
  const from = log.length;
  probe_show(pr);
  return { said: said_since(log, from), calls: log.slice(from) };
}

test('the map marks stand first under "Map marks", the signs met after them under "Signs you’ve met"', () => {
  const pr = record_with(5);
  probe_open();
  let { said } = tiles_shown(pr);
  assert.ok(said.includes(type_clean(WORD_MARKS)), 'the first heading');
  assert.ok(said.includes(type_clean(WORD_SIGNS)), 'the second heading follows the marks');
  assert.equal(focused_after(pr, []), named(0), 'the brackets start on the first mark');
  // down the three rows of marks to the first row of signs: the list scrolls and the first heading becomes the signs'
  assert.equal(focused_after(pr, [ACT_DOWN, ACT_DOWN]), named(2 * TILE_COLS), 'the short last row of marks');
  assert.equal(focused_after(pr, [ACT_DOWN]), named(MARK_N), 'the signs follow the marks');
  ({ said } = tiles_shown(pr));
  assert.ok(said.includes(type_clean(WORD_SIGNS)));
  assert.equal(focused_after(pr, [ACT_UP]), named(2 * TILE_COLS), 'and back up to the marks');
  assert.equal(focused_after(pr, [ACT_RIGHT]), named(MARK_N - 1), 'right along the last row of marks');
  assert.equal(focused_after(pr, [ACT_RIGHT]), named(MARK_N), 'right of the last mark is the first sign');
});

test('no sign met: the signs heading stays under the marks with its own empty word, and no tile lies on the field guide', () => {
  const pr = record_with(0);
  probe_open();
  const { said, calls } = tiles_shown(pr);
  assert.ok(said.includes(type_clean(WORD_MARKS)));
  assert.ok(said.includes(type_clean(WORD_SIGNS)));
  assert.ok(said.includes(type_clean(WORD_SIGNS_NONE)));
  const spots = calls.filter(
    (call) => call.name === 'obj_set_pos' && call.args[2] >= TILE_Y0 && call.args[2] < 400 && (call.args[1] - 21) % TILE_PITCH === 0
  );
  for (const spot of spots) assert.ok(spot.args[2] + 40 <= GUIDE_Y, 'no tile lies on the field guide');
  assert.equal(focused_after(pr, Array(40).fill(ACT_DOWN)), named(2 * TILE_COLS), 'the pad stops at the last row of marks');
});
