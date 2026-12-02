// Unit tests of rules/cups.mjs while it is the ground's stub: dew cups and tufts answer "nothing" and change nothing. rewrite-cups-tufts-1 fills it and replaces these with its own.
// Run: node --test src/rules/cups.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cups_check, cups_confirm, cups_left, cups_turn, tufts_check, tufts_confirm, tufts_left } from './cups.mjs';
import { CHECK_NONE } from '../data/codes.mjs';
import { game_new } from '../state/game.mjs';
import { level_make } from '../store/level.mjs';

function field() {
  const grid = { w: 6, h: 6, tiles: new Uint8Array(36), rimSteps: new Uint8Array(36), reach: new Uint8Array(36).fill(1), steep: new Uint8Array(36), press: new Uint8Array(36), feats: [] };
  return level_make(grid, Uint8Array.from([0, 1]));
}

test('the stub says nothing and does nothing', () => {
  const g = game_new();
  const lv = field();
  const before = JSON.stringify(g);
  assert.equal(cups_check(g, lv, 0), CHECK_NONE);
  assert.equal(cups_confirm(g, lv, 0), 0);
  assert.equal(cups_left(g, lv, 0), 0);
  cups_turn(g, lv);
  assert.equal(tufts_check(g, lv, 0), CHECK_NONE);
  assert.equal(tufts_confirm(g, lv, 0), 0);
  assert.equal(tufts_left(g, lv, 0), 0);
  assert.equal(JSON.stringify(g), before);
});
