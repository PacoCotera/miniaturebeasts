// Unit tests of rules/marks.mjs while it is the ground's stub: strike marks answer "nothing" and change nothing. rewrite-marks-1 fills it and replaces these with its own.
// Run: node --test src/rules/marks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { marks_check, marks_confirm, marks_left, marks_near, marks_turn } from './marks.mjs';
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
  assert.equal(marks_check(g, lv, 0), CHECK_NONE);
  assert.equal(marks_confirm(g, lv, 0), 0);
  assert.equal(marks_left(g, lv, 0), 0);
  const out = left_new();
  marks_near(g, lv, out);
  assert.equal(out.count[LEFT_POD], 0);
  marks_turn(g, lv);
  assert.equal(JSON.stringify(g), before);
});
