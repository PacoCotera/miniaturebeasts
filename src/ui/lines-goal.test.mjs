// The goal line under the top bar when a target is set: the place's name and the way to it by the compass word, in place of the goal that
// would stand there. Run: node --test src/ui/lines-goal.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { status_new } from '../rules/status.mjs';
import { lines_goal, lines_middle } from './lines.mjs';
import { GOAL_TARGET, GOAL_FIND, GOAL_HOME } from '../data/codes.mjs';
import { WAY_SW, WAY_E, WAY_N } from '../data/walk.mjs';
import { LEFT_FRUIT } from '../data/hold.mjs';

test('the target names its place and points the way', () => {
  const st = status_new();
  st.goal = GOAL_TARGET;
  st.goal_name = 'Pond';
  st.goal_id = WAY_SW;
  assert.equal(lines_goal(st), 'Pond · south-west');
  st.goal_id = WAY_E;
  assert.equal(lines_goal(st), 'Pond · east');
});

test('with no target the goal is as it was', () => {
  const st = status_new();
  st.goal = GOAL_FIND;
  assert.equal(lines_goal(st), 'Find a Loika · feed her');
});

test('Bring it home says the side of the start, in the form of "Take her up"; at home it says what to do', () => {
  const st = status_new();
  st.goal = GOAL_HOME;
  st.goal_way = WAY_SW;
  assert.equal(lines_goal(st), 'Bring it home · south-west');
  st.goal_way = 0;
  assert.equal(lines_goal(st), 'Home · ← menu, End expedition');
});

test('a Loika met and not fed, nothing in his hand: the bar leads with the way to fruit', () => {
  const st = status_new();
  st.left = 2;
  st.near = LEFT_FRUIT;
  st.way = WAY_N;
  assert.equal(lines_middle(st, 'meadow')[0], 'meadow · fruit north · 1 more to take');
  st.fruit_way = 1;
  assert.deepEqual(lines_middle(st, 'meadow').slice(0, 2), ['fruit north', 'meadow · fruit north · 1 more to take']);
});

test('no fruit lead while the sweep reads a stone out of sight: the stone keeps the line', () => {
  const st = status_new();
  st.left = 2;
  st.near = LEFT_FRUIT;
  st.way = WAY_N;
  st.fruit_way = 1;
  st.sweep = 1;
  st.sweep_way = WAY_N;
  assert.ok(!lines_middle(st, 'meadow').includes('fruit north'));
  assert.ok(lines_middle(st, 'meadow').some((form) => form.includes('stone north')));
});
