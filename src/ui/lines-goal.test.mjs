// The goal line under the top bar when a target is set: the place's name and the way to it by the compass word, in place of the goal that
// would stand there. Run: node --test src/ui/lines-goal.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { status_new } from '../rules/status.mjs';
import { lines_goal } from './lines.mjs';
import { GOAL_TARGET, GOAL_FIND } from '../data/codes.mjs';
import { WAY_SW, WAY_E } from '../data/walk.mjs';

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
