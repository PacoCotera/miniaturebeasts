// Unit tests of rules/stones.mjs while it is the ground's stub: every question answers "nothing", and no call changes the game. rewrite-stones-1 fills it and replaces these with its own.
// Run: node --test src/rules/stones.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { stones_check, stones_press_check, stones_press_confirm, stones_confirm, stones_left, stones_near, stones_turn, stones_set_out } from './stones.mjs';
import { CHECK_NONE } from '../data/codes.mjs';
import { LEFT_POD } from '../data/hold.mjs';
import { game_new } from '../state/game.mjs';
import { left_new } from './left.mjs';
import { level_make } from '../store/level.mjs';

function field() {
  const grid = { w: 6, h: 6, tiles: new Uint8Array(36), rimSteps: new Uint8Array(36), reach: new Uint8Array(36).fill(1), steep: new Uint8Array(36), press: new Uint8Array(36), feats: [] };
  return level_make(grid, Uint8Array.from([0, 1]));
}

test('the stub says nothing and does nothing', () => {
  const g = game_new();
  const lv = field();
  const before = JSON.stringify(g);
  assert.equal(stones_check(g, lv, 0), CHECK_NONE);
  assert.equal(stones_press_check(g, lv, 1, 1), CHECK_NONE);
  assert.equal(stones_press_confirm(g, lv, 1, 1), 0);
  assert.equal(stones_confirm(g, lv, 0), 0);
  assert.equal(stones_left(g, lv, 0), 0);
  const out = left_new();
  stones_near(g, lv, out);
  assert.equal(out.count[LEFT_POD], 0);
  stones_turn(g, lv);
  assert.equal(JSON.stringify(g), before);
});

test('setting out changes nothing in the game while the stub stands', () => {
  const g = game_new();
  const before = JSON.stringify(g);
  stones_set_out(g, null);
  assert.equal(JSON.stringify(g), before);
});
