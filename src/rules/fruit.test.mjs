// Unit tests of rules/fruit.mjs and state/fruit.mjs: "Put down the fruit" lays the hand's fruit on the tile in front, "Pick up the fruit" takes it, a full hand says "Hands full", the veil's rule for a put one,
// the step over a fruit, what stands on a tile and what is left to take. The reference is index.html f901589 :3005-3011, :2877-2894, :1559.
// Run: node --test src/rules/fruit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { finds_action, finds_confirm } from './finds.mjs';
import { walk_press } from './walk.mjs';
import { stand_on, STAND_FRUIT } from './stand.mjs';
import { left_new, left_fill } from './left.mjs';
import { game_new, game_set_pos, game_set_facing, game_set_carry, game_here } from '../state/game.mjs';
import { fruit_new, fruit_add, fruit_remove, fruit_at } from '../state/fruit.mjs';
import { level_make } from '../store/level.mjs';
import { FRUIT_PLACE_MAX, GROUND_CAVE } from '../data/hold.mjs';
import { COST_TAKE } from '../data/day.mjs';
import { DIR_UP, DIR_DOWN } from '../data/walk.mjs';
import { CHECK_NONE, CHECK_PUT_DOWN, CHECK_PICK, CHECK_VEILED, CHECK_FULL, EV_PUT_FRUIT, EV_TOOK_FRUIT, MSG_TOOK_FRUIT, MSG_NONE } from '../data/codes.mjs';

const blocked = Uint8Array.from([0, 1]);
function field(w, h, veiled) {
  const grid = { w, h, tiles: new Uint8Array(w * h), rimSteps: new Uint8Array(w * h), reach: new Uint8Array(w * h).fill(1), steep: new Uint8Array(w * h), press: new Uint8Array(w * h), feats: [] };
  const lv = level_make(grid, blocked);
  if (!veiled) lv.veilable.fill(0);
  return lv;
}
function game_at(x, y, dir) {
  const g = game_new();
  game_set_pos(g, x, y);
  game_set_facing(g, dir === undefined ? DIR_UP : dir);
  return g;
}
const last_event = (g) => [g.ev_kind[g.ev_count - 1], g.ev_a[g.ev_count - 1], g.ev_b[g.ev_count - 1]];

test('state: fruit_add gives the place\'s next id, fruit_remove keeps the order, fruit_at finds a tile, a full place takes no more', () => {
  const f = fruit_new();
  assert.equal(fruit_add(f, 3, 4, 1), 1);
  assert.equal(fruit_add(f, 5, 6, 0), 1);
  assert.deepEqual([f.n, f.id[0], f.id[1], f.next, f.put[0], f.put[1]], [2, 0, 1, 2, 1, 0]);
  assert.equal(fruit_at(f, 5, 6), 1);
  assert.equal(fruit_at(f, 9, 9), -1);
  fruit_remove(f, 0);
  assert.deepEqual([f.n, f.x[0], f.y[0], f.id[0], f.next], [1, 5, 6, 1, 2]);
  const full = fruit_new();
  for (let i = 0; i < FRUIT_PLACE_MAX; i++) assert.equal(fruit_add(full, i, 0, 1), 1);
  assert.equal(fruit_add(full, 0, 1, 1), 0);
  assert.equal(full.n, FRUIT_PLACE_MAX);
});

test('put down: fruit in the hand and open ground in front, the fruit lies there with put 1, the hand is empty, one take of light, one event', () => {
  const lv = field(6, 6, false);
  const g = game_at(2, 3, DIR_UP);
  game_set_carry(g, 1);
  assert.equal(finds_action(g, lv), CHECK_PUT_DOWN);
  finds_confirm(g, lv);
  const f = game_here(g).fruit;
  assert.deepEqual([f.n, f.x[0], f.y[0], f.put[0], g.carry, g.spent], [1, 2, 2, 1, 0, COST_TAKE]);
  assert.deepEqual(last_event(g), [EV_PUT_FRUIT, 2, 2]);
  assert.equal(g.msg_kind, MSG_NONE);
});

test('put down: a place with no room for one more offers nothing and the hand keeps its fruit', () => {
  const lv = field(10, 6, false);
  const g = game_at(2, 3, DIR_UP);
  for (let i = 0; i < FRUIT_PLACE_MAX; i++) fruit_add(game_here(g).fruit, i, 0, 1);
  game_set_carry(g, 1);
  assert.equal(finds_action(g, lv), CHECK_NONE);
  finds_confirm(g, lv);
  assert.equal(g.carry, 1);
  assert.equal(game_here(g).fruit.n, FRUIT_PLACE_MAX);
});

test('pick up: a fruit in front goes into a free hand; the label, the message, the event and one take of light', () => {
  const lv = field(6, 6, false);
  const g = game_at(2, 3, DIR_UP);
  fruit_add(game_here(g).fruit, 2, 2, 0);
  assert.equal(finds_action(g, lv), CHECK_PICK);
  finds_confirm(g, lv);
  assert.deepEqual([game_here(g).fruit.n, g.carry, g.spent, g.msg_kind], [0, 1, COST_TAKE, MSG_TOOK_FRUIT]);
  assert.deepEqual(last_event(g), [EV_TOOK_FRUIT, 2, 2]);
});

test('pick up: with a full hand the label is "Hands full" and nothing moves', () => {
  const lv = field(6, 6, false);
  const g = game_at(2, 3, DIR_UP);
  fruit_add(game_here(g).fruit, 2, 2, 1);
  game_set_carry(g, 1);
  assert.equal(finds_action(g, lv), CHECK_FULL);
  finds_confirm(g, lv);
  assert.deepEqual([game_here(g).fruit.n, g.carry, g.spent], [1, 1, 0]);
});

test('the veil: a fruit he put down is acted on under the veil, one that fell is "Veiled" until its tile is seen', () => {
  const lv = field(6, 6, true);
  const g = game_at(2, 3, DIR_UP);
  fruit_add(game_here(g).fruit, 2, 2, 0);
  assert.equal(finds_action(g, lv), CHECK_VEILED);
  fruit_remove(game_here(g).fruit, 0);
  fruit_add(game_here(g).fruit, 2, 2, 1);
  assert.equal(finds_action(g, lv), CHECK_PICK);
});

test('standing on a fruit with the hand free and nothing in front: the check button picks it up; with fruit in the hand it puts down in front', () => {
  const lv = field(6, 6, false);
  const g = game_at(2, 3, DIR_UP);
  fruit_add(game_here(g).fruit, 2, 3, 0);
  assert.equal(finds_action(g, lv), CHECK_PICK);
  finds_confirm(g, lv);
  assert.deepEqual([game_here(g).fruit.n, g.carry], [0, 1]);
  fruit_add(game_here(g).fruit, 2, 3, 0);
  assert.equal(finds_action(g, lv), CHECK_PUT_DOWN);
});

test('the explorer steps over a fruit, except in a cave', () => {
  const lv = field(6, 6, false);
  const g = game_at(2, 3, DIR_UP);
  fruit_add(game_here(g).fruit, 2, 2, 1);
  walk_press(g, lv, DIR_UP);
  assert.deepEqual([g.x, g.y], [2, 2]);
  const cave = field(6, 6, false);
  cave.ground = GROUND_CAVE;
  const h = game_at(2, 3, DIR_UP);
  fruit_add(game_here(h).fruit, 2, 2, 1);
  walk_press(h, cave, DIR_UP);
  assert.deepEqual([h.x, h.y], [2, 3]);
});

test('what stands on a tile knows a fruit, and what is left to take counts one he put down wherever it lies and one that fell once seen', () => {
  const lv = field(6, 6, true);
  const g = game_at(2, 3, DIR_DOWN);
  fruit_add(game_here(g).fruit, 4, 4, 1);
  fruit_add(game_here(g).fruit, 5, 5, 0);
  assert.equal(stand_on(g, lv, 4, 4, -1) & STAND_FRUIT, STAND_FRUIT);
  assert.equal(stand_on(g, lv, 1, 1, -1) & STAND_FRUIT, 0);
  const out = left_new();
  left_fill(g, lv, out);
  assert.equal(out.bar_n, 1);
});
