// Unit tests of the window's record (window.mjs). Run: node --test src/land/window.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_window_new, land_win_origin } from './window.mjs';
import { WIN_W, WIN_H, WIN_N } from './window-k.mjs';
import { TV_GRASS } from './terrain-k.mjs';
import { CW, CH } from './levels-k.mjs';

test('the record holds every array at the window size, and the gates record shares its terrain', () => {
  const win = land_window_new(3);
  assert.equal(win.W, WIN_W);
  assert.equal(win.H, WIN_H);
  const names = ['t', 'raised', 'mask', 'hold', 'recipe', 'ground', 'lane', 'pathtop', 'topfree', 'wutile'];
  for (const k of [...names, 'forest', 'rock', 'wet', 'scrub', 'push', 'shore']) assert.equal(win[k].length, WIN_N, k);
  assert.equal(win.K.t, win.t);
  assert.equal(win.K.gate.length, WIN_N);
  assert.ok(win.forest instanceof Float32Array, 'the fields are singles, as the reference stores them');
});

test('the origin puts the corner three cells left of and four above the cell, and the terrain is all grass', () => {
  const win = land_window_new(3);
  win.t[5] = 9;
  land_win_origin(win, 40, 50);
  assert.equal(win.gx0, 37 * CW);
  assert.equal(win.gy0, 46 * CH);
  assert.equal(win.K.gx0, win.gx0);
  assert.ok(win.t.every((v) => v === TV_GRASS));
});

test('a list is made with its count at 0 and fixed cells', () => {
  const win = land_window_new(3);
  assert.equal(win.wayups.n, 0);
  assert.equal(win.falls.n, 0);
  assert.equal(win.runs.n, 0);
  assert.ok(win.wayups.x instanceof Int32Array);
});
