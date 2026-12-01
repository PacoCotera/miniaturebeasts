// Unit tests of the walking rule on a small made-up level: state in, changes and events out. Run: node --test src/rules/walk.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { walk_check, walk_press, walk_arrive } from './walk.mjs';
import { game_new, game_set_pos, game_here } from '../state/game.mjs';
import { level_make } from '../store/level.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, WHY_OPEN, WHY_EDGE, WHY_RIM, WHY_BLOCKED } from '../data/walk.mjs';
import { EV_MOVED, EV_REFUSED, MSG_NONE, MSG_BLOCK_WATER, MSG_BLOCK_THING, MSG_BLOCK_VEILED } from '../data/codes.mjs';

// 3 x 3 tiles, kinds 0 (open) and 1 (blocks); the middle tile blocks; the top-left tile refuses a step up (a rim line on the place's edge); the left-middle tile refuses a step right.
const blocked = Uint8Array.from([0, 1, 0, 0, 0, 1]);   // kind 1 blocks; kind 5 is water (T_WATER)
export function level_small(feats) {
  const tiles = Uint8Array.from([0, 0, 0, 0, 1, 0, 0, 0, 0]);
  const rimSteps = new Uint8Array(9);
  rimSteps[0] = 1 << DIR_UP;
  rimSteps[3] = 1 << DIR_RIGHT;
  const grid = { w: 3, h: 3, tiles, rimSteps, reach: new Uint8Array(9).fill(1), steep: new Uint8Array(9), press: new Uint8Array(9), feats: feats || [] };
  return level_make(grid, blocked);
}

test('an open step moves the pawn, turns it and says so', () => {
  const lv = level_small();
  const g = game_new();
  game_set_pos(g, 1, 0);
  walk_press(g, lv, DIR_LEFT);
  assert.deepEqual([g.x, g.y, g.facing, g.last_why, g.moves, g.presses], [0, 0, DIR_LEFT, WHY_OPEN, 1, 1]);
  assert.equal(g.ev_count, 1);
  assert.deepEqual([g.ev_kind[0], g.ev_a[0], g.ev_b[0]], [EV_MOVED, 0, 0]);
});

test('a blocked tile stops the pawn, which still turns', () => {
  const lv = level_small();
  const g = game_new();
  game_set_pos(g, 1, 0);
  walk_press(g, lv, DIR_DOWN);
  assert.deepEqual([g.x, g.y, g.facing, g.last_why, g.moves], [1, 0, DIR_DOWN, WHY_BLOCKED, 0]);
  assert.deepEqual([g.ev_kind[0], g.ev_a[0], g.ev_b[0]], [EV_REFUSED, WHY_BLOCKED, DIR_DOWN]);
});

test('the place edge is an edge, and a rim line there is a rim', () => {
  const lv = level_small();
  assert.equal(walk_check(lv, 1, 0, DIR_UP), WHY_EDGE);
  assert.equal(walk_check(lv, 2, 2, DIR_RIGHT), WHY_EDGE);
  assert.equal(walk_check(lv, 0, 0, DIR_UP), WHY_RIM);
  assert.equal(walk_check(lv, 0, 0, DIR_LEFT), WHY_EDGE);
});

test('a rim line inside the place refuses the step across it, and only that way', () => {
  const lv = level_small();
  assert.equal(walk_check(lv, 0, 1, DIR_RIGHT), WHY_RIM);   // the tile beyond is blocked too: the rim is asked first
  assert.equal(walk_check(lv, 0, 1, DIR_DOWN), WHY_OPEN);
  assert.equal(walk_check(lv, 1, 1, DIR_LEFT), WHY_OPEN);   // from the other side the line does not refuse
});

test('a press names its refusal in the event queue, and the queue starts empty on each press', () => {
  const lv = level_small();
  const g = game_new();
  game_set_pos(g, 0, 0);
  walk_press(g, lv, DIR_UP);
  assert.equal(g.ev_count, 1);
  walk_press(g, lv, DIR_DOWN);
  assert.equal(g.ev_count, 1);
  assert.deepEqual([g.x, g.y, g.presses, g.moves], [0, 1, 2, 1]);
});

test('a direction that is no direction changes nothing', () => {
  const lv = level_small();
  const g = game_new();
  game_set_pos(g, 0, 0);
  walk_press(g, lv, 9);
  assert.deepEqual([g.x, g.y, g.presses], [0, 0, 0]);
});

test('a bush blocks the step, and says so: "In the way" when seen, the veil line when not', () => {
  const lv = level_small([{ id: 'b0', kind: 'b', x: 2, y: 0 }]);
  const g = game_new();
  game_set_pos(g, 1, 0);
  assert.equal(walk_check(lv, 1, 0, DIR_RIGHT), WHY_BLOCKED);
  walk_arrive(g, lv);   // the whole 3 x 3 is within the walk flood, so the bush is seen
  walk_press(g, lv, DIR_RIGHT);
  assert.equal(g.msg_kind, MSG_BLOCK_THING);
  const g2 = game_new();
  game_set_pos(g2, 1, 0);
  game_here(g2).seen.fill(0);
  lv.veilable.fill(1);
  walk_press(g2, lv, DIR_RIGHT);   // a step is refused before any lift: the bush stands under the veil
  assert.equal(g2.msg_kind, MSG_BLOCK_VEILED);
});

test('a refusal by water says water; an open step clears the message', () => {
  const lv = level_small();
  lv.grid.tiles[1] = 5;
  const g = game_new();
  game_set_pos(g, 0, 0);
  walk_press(g, lv, DIR_RIGHT);
  assert.equal(g.msg_kind, MSG_BLOCK_WATER);
  walk_press(g, lv, DIR_DOWN);
  assert.equal(g.msg_kind, MSG_NONE);
});
