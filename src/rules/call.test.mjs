// Unit tests of the veil, the Call and the fruit on a small made-up level. Run: node --test src/rules/call.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { seen_round_div_sqrt, seen_walk_lift, seen_call_lift, seen_check_walked, seen_is_seen } from './seen.mjs';
import { call_press } from './call.mjs';
import { finds_action, finds_confirm } from './finds.mjs';
import { left_new, left_fill } from './left.mjs';
import { game_new, game_set_pos, game_set_facing, game_seen_at, game_here } from '../state/game.mjs';
import { level_make } from '../store/level.mjs';
import { LEFT_FRUIT } from '../data/hold.mjs';
import { CALL_D2, DIR_UP, DIR_RIGHT, WAY_N, WAY_CLOSE } from '../data/walk.mjs';
import {
  EV_CALLED, EV_TOOK, CHECK_NONE, CHECK_PRESS_DIM, CHECK_PUT_DOWN, CHECK_PICK, CHECK_VEILED, CHECK_FULL, MSG_CALL_FRUIT, MSG_CALL_NONE, MSG_TOOK_FRUIT,
} from '../data/codes.mjs';
const blocked = Uint8Array.from([0, 1]);
// An open w x h field of kind 0 with the given tiles of kind 1 (blocking) and bushes.
function field(w, h, walls, feats) {
  const tiles = new Uint8Array(w * h);
  for (const [x, y] of walls || []) tiles[y * w + x] = 1;
  const grid = { w, h, tiles, rimSteps: new Uint8Array(w * h), reach: new Uint8Array(w * h).fill(1), steep: new Uint8Array(w * h), press: new Uint8Array(w * h), feats: feats || [] };
  return level_make(grid, blocked);
}
// How many fruits are left to take in sight, and the way to the nearest (rules/left.mjs, the one place that counts them).
const left = left_new();
const fruit_count = (g, lv) => { left_fill(g, lv, left); return left.count[LEFT_FRUIT]; };
const fruit_way = (g, lv) => { left_fill(g, lv, left); return left.way[LEFT_FRUIT]; };
const count_seen = (g, lv) => { let n = 0; for (let y = 0; y < lv.grid.h; y++) for (let x = 0; x < lv.grid.w; x++) n += game_seen_at(g, x, y); return n; };

test('the whole-number rounding is the reference\'s Math.round(a / d) for every leg and step the Call uses', () => {
  for (let dx = -11; dx <= 11; dx++) for (let dy = -11; dy <= 11; dy++) {
    const d2 = dx * dx + dy * dy;
    if (d2 === 0) continue;
    for (let k = 1; k <= 3; k++) {
      assert.equal(seen_round_div_sqrt(dx * k, d2), Math.round(dx * k / Math.sqrt(d2)) + 0, `dx ${dx} dy ${dy} k ${k}`);   // + 0: Math.round(-0.4) is -0
    }
  }
});

test('a walk lifts a round of 4 tiles and stops at the first blocking tile', () => {
  const wall = [];
  for (let x = 0; x < 20; x++) wall.push([x, 8]);
  const lv = field(20, 20, wall);
  const g = game_new();
  game_set_pos(g, 10, 10);
  seen_walk_lift(g, lv, 10, 10);
  assert.equal(game_seen_at(g, 10, 8), 1);          // the wall's own tile is lifted
  assert.equal(game_seen_at(g, 10, 7), 0);          // nothing behind a wall that runs the whole width
  assert.equal(game_seen_at(g, 10, 14), 1);         // 4 south, in the open
  assert.equal(game_seen_at(g, 10, 15), 0);         // 5 south: past the round
  assert.equal(game_seen_at(g, 13, 12), 1);         // 3 and 2: squared 13, in the round
  assert.equal(game_seen_at(g, 14, 12), 0);         // squared 20: out
});

test('a Call lifts a round of 7: tiles inside it, none outside but the thin gaps that have seen land behind them', () => {
  const lv = field(30, 30);
  const g = game_new();
  game_set_pos(g, 15, 15);
  const lifted = seen_call_lift(g, lv, 15, 15);
  assert.equal(lifted, count_seen(g, lv));
  for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) {
    const d2 = (x - 15) * (x - 15) + (y - 15) * (y - 15);
    if (d2 <= CALL_D2) assert.equal(game_seen_at(g, x, y), 1);
    if (d2 > 110) assert.equal(game_seen_at(g, x, y), 0);
  }
  assert.equal(game_seen_at(g, 15, 15 - 7), 1);
});

test('a place is explored once 60 in 100 of its walkable ground is seen, and stays so', () => {
  const lv = field(14, 14);
  const g = game_new();
  seen_walk_lift(g, lv, 7, 7);
  seen_check_walked(g, lv);
  assert.equal(game_here(g).walked, 0);
  seen_call_lift(g, lv, 7, 7);
  seen_check_walked(g, lv);
  assert.equal(game_here(g).walked, 1);
});

test('a tile no Call could reach is never under the veil', () => {
  const lv = field(30, 30);
  lv.grid.reach.fill(0);
  lv.grid.reach[0] = 1;
  const lv2 = level_make(lv.grid, blocked);
  const g = game_new();
  assert.equal(seen_is_seen(g, lv2, 0, 0), 0);   // under the veil: a Call from the corner reaches it
  assert.equal(seen_is_seen(g, lv2, 29, 29), 1);   // far from every walkable tile: plain
});

test('the Call lifts the veil, reports the fruit it shows and its way, then the explored place', () => {
  const lv = field(30, 30, [], [{ id: 'b0', kind: 'b', x: 15, y: 10 }]);
  const g = game_new();
  game_set_pos(g, 15, 16);
  assert.equal(fruit_count(g, lv), 0);   // under the veil, nothing is in sight
  call_press(g, lv);
  assert.equal(g.calls, 1);
  assert.equal(fruit_count(g, lv), 1);
  assert.equal(fruit_way(g, lv), WAY_N);
  assert.deepEqual([g.msg_kind, g.msg_a, g.msg_b], [MSG_CALL_FRUIT, WAY_N, 2]);
  assert.equal(g.ev_kind[0], EV_CALLED);
  assert.equal(g.ev_b[0], 1);
});

test('a Call that shows nothing says nothing before the place is explored', () => {
  const lv = field(30, 30);
  const g = game_new();
  game_set_pos(g, 5, 5);
  call_press(g, lv);
  assert.equal(g.msg_kind, 0);
  assert.equal(game_here(g).walked, 0);
});

test('an explored place with nothing left says so', () => {
  const lv = field(10, 10);
  const g = game_new();
  game_set_pos(g, 5, 5);
  call_press(g, lv);
  assert.deepEqual([g.msg_kind, g.msg_b], [MSG_CALL_NONE, 1]);
});

test('the check button picks the fruit once, then says the hand is full', () => {
  const lv = field(30, 30, [], [{ id: 'b0', kind: 'b', x: 15, y: 10 }, { id: 'b1', kind: 'b', x: 17, y: 10 }]);
  const g = game_new();
  game_set_pos(g, 15, 11);
  game_set_facing(g, DIR_UP);
  assert.equal(finds_action(g, lv), CHECK_VEILED);   // facing a bush no lift has reached
  finds_confirm(g, lv);
  assert.equal(g.carry, 0);
  seen_walk_lift(g, lv, 15, 11);
  assert.equal(finds_action(g, lv), CHECK_PICK);
  finds_confirm(g, lv);
  assert.deepEqual([g.carry, game_here(g).bare[0], g.msg_kind, g.ev_kind[0], g.ev_b[0]], [1, 1, MSG_TOOK_FRUIT, EV_TOOK, 0]);
  assert.equal(finds_action(g, lv), CHECK_PRESS_DIM);      // the bush is bare, fruit in the hand: the dimmed press
  game_set_pos(g, 17, 11);
  assert.equal(finds_action(g, lv), CHECK_FULL);      // the other bush, with the hand full
  finds_confirm(g, lv);
  assert.equal(game_here(g).bare[1], 0);
  game_set_facing(g, DIR_RIGHT);
  assert.equal(finds_action(g, lv), CHECK_PUT_DOWN);   // open ground, fruit in the hand
});

test('within two tiles the nearest fruit is "close by"', () => {
  const lv = field(30, 30, [], [{ id: 'b0', kind: 'b', x: 15, y: 10 }]);
  const g = game_new();
  game_set_pos(g, 15, 12);
  seen_walk_lift(g, lv, 15, 12);
  assert.equal(fruit_way(g, lv), WAY_CLOSE);
});
