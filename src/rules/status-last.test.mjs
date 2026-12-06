// Unit tests of the goal band's last-seen line (goal_fill of rules/status.mjs, the follow of rules/follow.mjs): which Loika the goal
// follows, when the band says where she was last seen, and the way it points. Run: node --test src/rules/status-last.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { status_new, goal_fill } from './status.mjs';
import { follow_best, follow_set } from './follow.mjs';
import { game_new, game_set_pos } from '../state/game.mjs';
import { night_met_add, night_home_set } from '../state/night.mjs';
import { her_seen_put, her_seen_gone, her_seen_clear } from '../state/her.mjs';
import { MAP_W, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { GOAL_LAST, GOAL_FEED, GOAL_FIND, LAST_NO_WAY } from '../data/codes.mjs';
import { WAY_W, WAY_N, WAY_NE, WAY_CLOSE } from '../data/walk.mjs';

const CELL = 5 * MAP_W + 5;

// Two Loikas met, 40 first and 41 second; he stands in cell CELL on the map.
function met_two() {
  const g = game_new();
  g.cell = CELL;
  g.phase = PHASE_MAP;
  night_met_add(g.night, 40, 1);
  night_met_add(g.night, 41, 2);
  return g;
}

test('the goal follows the first Loika met until he faces, watches or notes another', () => {
  const g = met_two();
  assert.equal(follow_best(g), 40);
  follow_set(g, 41);
  assert.equal(follow_best(g), 41);
  night_home_set(g.night, 41, 1);
  assert.equal(follow_best(g), 40, 'one gone home is skipped');
});

test('a Loika not named is never followed', () => {
  const g = met_two();
  follow_set(g, 42);
  assert.equal(g.her.follow, -1);
  assert.equal(follow_best(g), 40);
});

test('with none met the goal is to find one', () => {
  const g = game_new();
  assert.equal(follow_best(g), -1);
});

test('a Loika met but never seen leaves the goal as it was: feed her', () => {
  const g = met_two();
  const out = status_new();
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_FEED, 40]);
});

test('a Loika seen in another place is said by the way to that place, cream today and mist on an earlier day', () => {
  const g = met_two();
  g.days = 3;
  her_seen_put(g.her, 40, 5 * MAP_W + 3, 3, 7 * 256 + 9);
  const out = status_new();
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_id, out.goal_way, out.goal_seen], [GOAL_LAST, 40, WAY_W, 1]);
  g.days = 4;
  goal_fill(out, g);
  assert.equal(out.goal_seen, 0);
});

test('seen in the place he stands in, the way is by the tile, and "here" on his own tile', () => {
  const g = met_two();
  g.phase = PHASE_PLACE;
  game_set_pos(g, 10, 10);
  her_seen_put(g.her, 40, CELL, 0, 4 * 256 + 10);
  const out = status_new();
  goal_fill(out, g);
  assert.equal(out.goal, GOAL_LAST);
  assert.equal(out.goal_way, WAY_N);
  her_seen_put(g.her, 40, CELL, 0, 6 * 256 + 12);
  goal_fill(out, g);
  assert.equal(out.goal_way, WAY_NE);
  her_seen_put(g.her, 40, CELL, 0, 10 * 256 + 10);
  goal_fill(out, g);
  assert.equal(out.goal_way, WAY_CLOSE);
});

test('the tile she left is still the arrow\'s tile, though the map has dropped its mark', () => {
  const g = met_two();
  g.phase = PHASE_PLACE;
  game_set_pos(g, 10, 10);
  her_seen_put(g.her, 40, CELL, 0, 4 * 256 + 10);
  her_seen_gone(g.her, 40);
  const out = status_new();
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_way], [GOAL_LAST, WAY_N]);
  g.her.last_tile[40] = -1;
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_way], [GOAL_LAST, LAST_NO_WAY], 'a save from the map\'s drop: the place is named, no arrow');
});

test('her pod going home forgets the sighting, and the goal is to feed the next', () => {
  const g = met_two();
  her_seen_put(g.her, 40, CELL - 1, 0, 0);
  her_seen_clear(g.her, 40);
  assert.equal(g.her.last_tile[40], -1);
  night_home_set(g.night, 40, 1);
  const out = status_new();
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_FEED, 41]);
});

test('no Loika met: find one', () => {
  const g = game_new();
  g.cell = CELL;
  g.phase = PHASE_MAP;
  const out = status_new();
  goal_fill(out, g);
  assert.equal(out.goal, GOAL_FIND);
});
