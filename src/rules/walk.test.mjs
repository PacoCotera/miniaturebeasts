// Unit tests of the walking rule on a small made-up grid: state in, changes and events out. Run: node --test src/rules/walk.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { walk_check, walk_press } from './walk.mjs';
import { game_new, game_set_pos } from '../state/game.mjs';
import {
  DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT,
  WHY_OPEN, WHY_EDGE, WHY_RIM, WHY_BLOCKED, EV_MOVED, EV_REFUSED,
} from '../data/walk.mjs';

// 3 x 3 tiles, kinds 0 (open) and 1 (blocks); the middle tile blocks; the top-left tile refuses a step up (a rim line on the place's edge); the left-middle tile refuses a step right.
const blocked = Uint8Array.from([0, 1]);
function grid_make() {
  const tiles = Uint8Array.from([0, 0, 0, 0, 1, 0, 0, 0, 0]);
  const rimSteps = new Uint8Array(9);
  rimSteps[0] = 1 << DIR_UP;
  rimSteps[3] = 1 << DIR_RIGHT;
  return { w: 3, h: 3, tiles, rimSteps };
}

test('an open step moves the pawn, turns it and says so', () => {
  const grid = grid_make();
  const g = game_new();
  game_set_pos(g, 1, 0);
  walk_press(g, grid, blocked, DIR_LEFT);
  assert.deepEqual([g.x, g.y, g.facing, g.last_why, g.moves, g.presses], [0, 0, DIR_LEFT, WHY_OPEN, 1, 1]);
  assert.equal(g.ev_count, 1);
  assert.deepEqual([g.ev_kind[0], g.ev_a[0], g.ev_b[0]], [EV_MOVED, 0, 0]);
});

test('a blocked tile stops the pawn, which still turns', () => {
  const grid = grid_make();
  const g = game_new();
  game_set_pos(g, 1, 0);
  walk_press(g, grid, blocked, DIR_DOWN);
  assert.deepEqual([g.x, g.y, g.facing, g.last_why, g.moves], [1, 0, DIR_DOWN, WHY_BLOCKED, 0]);
  assert.deepEqual([g.ev_kind[0], g.ev_a[0], g.ev_b[0]], [EV_REFUSED, WHY_BLOCKED, DIR_DOWN]);
});

test('the place edge is an edge, and a rim line there is a rim', () => {
  const grid = grid_make();
  assert.equal(walk_check(grid, blocked, 1, 0, DIR_UP), WHY_EDGE);
  assert.equal(walk_check(grid, blocked, 2, 2, DIR_RIGHT), WHY_EDGE);
  assert.equal(walk_check(grid, blocked, 0, 0, DIR_UP), WHY_RIM);
  assert.equal(walk_check(grid, blocked, 0, 0, DIR_LEFT), WHY_EDGE);
});

test('a rim line inside the place refuses the step across it, and only that way', () => {
  const grid = grid_make();
  assert.equal(walk_check(grid, blocked, 0, 1, DIR_RIGHT), WHY_RIM);   // the tile beyond is blocked too: the rim is asked first
  assert.equal(walk_check(grid, blocked, 0, 1, DIR_DOWN), WHY_OPEN);
  assert.equal(walk_check(grid, blocked, 1, 1, DIR_LEFT), WHY_OPEN);   // from the other side the line does not refuse
});

test('a press names its refusal in the event queue, and the queue starts empty on each press', () => {
  const grid = grid_make();
  const g = game_new();
  game_set_pos(g, 0, 0);
  walk_press(g, grid, blocked, DIR_UP);
  assert.equal(g.ev_count, 1);
  walk_press(g, grid, blocked, DIR_DOWN);
  assert.equal(g.ev_count, 1);
  assert.deepEqual([g.x, g.y, g.presses, g.moves], [0, 1, 2, 1]);
});

test('a direction that is no direction changes nothing', () => {
  const grid = grid_make();
  const g = game_new();
  game_set_pos(g, 0, 0);
  walk_press(g, grid, blocked, 9);
  assert.deepEqual([g.x, g.y, g.presses], [0, 0, 0]);
});
