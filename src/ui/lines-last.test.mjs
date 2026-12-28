// The goal band's last-seen line: the editor's words of the reference (WORDS.target.line) in each of their forms, and the band that
// draws them (her mini on its chip, the words, the arrow of the way). Run: node --test src/ui/lines-last.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { status_new } from '../rules/status.mjs';
import { lines_goal } from './lines.mjs';
import { screen_show } from './screen.mjs';
import { screens_fixture } from './screens-fixture.mjs';
import { GOAL_LAST, GOAL_FIND, LAST_NO_WAY } from '../data/codes.mjs';
import { WAY_W, WAY_CLOSE, WAY_NW } from '../data/walk.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { loika_name } from '../data/loika-names.mjs';

function last(way, where) {
  const st = status_new();
  st.goal = GOAL_LAST;
  st.goal_id = 40;
  st.goal_way = way;
  st.goal_name = where;
  return st;
}

const name_of = (st) => loika_name(st.names, 40);

test('the full line says her name, the way and the place', () => {
  const st = last(WAY_W, 'meadow');
  assert.equal(lines_goal(st), name_of(st) + ' · last seen west, in the meadow');
});

test('the heath is said with on, never in', () => {
  const st = last(WAY_W, 'heath');
  assert.equal(lines_goal(st), name_of(st) + ' · last seen west, on the heath');
});

test('on his own tile the line says here', () => {
  const st = last(WAY_CLOSE, 'meadow');
  assert.equal(lines_goal(st), name_of(st) + ' · last seen here');
});

test('the way alone when the place has no name or the full line would not fit the band', () => {
  const nameless = last(WAY_NW, '');
  assert.equal(lines_goal(nameless), name_of(nameless) + ' · last seen north-west');
  const long = last(WAY_NW, 'place whose name is far too long to fit beside the arrow of the band as well');
  assert.equal(lines_goal(long), name_of(long) + ' · last seen north-west');
});

test('no known way: the place alone, or her name alone', () => {
  const st = last(LAST_NO_WAY, 'wood');
  assert.equal(lines_goal(st), name_of(st) + ' · last seen in the wood');
  assert.equal(lines_goal(last(LAST_NO_WAY, '')), name_of(st));
});

// The band's chip is put at x 6, y 4 on the last-seen line, and off the screen with any other goal.
function chip_calls(log) {
  return log.filter((call) => call.name === 'obj_set_pos' && call.args[1] === 6 && call.args[2] === 4);
}

test('the band puts her chip with the line and takes it off with any other goal', () => {
  const log = screens_fixture();
  const st = last(WAY_W, 'meadow');
  st.phase = PHASE_PLACE;
  screen_show(st, 'meadow', -1, 1);
  assert.equal(chip_calls(log).length, 1, 'the chip is put at 6, 4');
  st.goal = GOAL_FIND;
  log.length = 0;
  screen_show(st, 'meadow', -1, 1);
  assert.equal(chip_calls(log).length, 0, 'no chip');
});

test('past her last-seen place, within hearing: the line says the side she is heard from, no full stop', () => {
  const st = last(WAY_NW, 'meadow');
  st.goal_heard = 1;
  assert.equal(lines_goal(st), name_of(st) + ' · heard to the north-west');
});

test('past her last-seen place, beyond hearing: the place alone', () => {
  const st = last(LAST_NO_WAY, 'meadow');
  assert.equal(lines_goal(st), name_of(st) + ' · last seen in the meadow');
});

test('her prints leading: the line says so, and reads "last seen" while the lead is not hers', () => {
  const st = last(WAY_NW, 'wood');
  st.goal_prints = 1;
  assert.equal(lines_goal(st), name_of(st) + ' · her prints lead north-west');
  st.goal_prints = 0;
  assert.equal(lines_goal(st), name_of(st) + ' · last seen north-west, in the wood');
});
