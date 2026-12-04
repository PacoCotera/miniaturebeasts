// The wipe's and the ripple's clock (ui/wipe.mjs): the wipe thins from level 16 to 1 in 200 ms and is gone at 200; the ripple goes from
// the view's top to a band above its foot in 220 ms; the view is asked for again while a sweep runs and once after it ends.
// Run: node --test src/ui/wipe.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BAR_H, VIEW_H } from '../data/walk.mjs';
import { RIPPLE_BAND_H } from '../render/wipe.mjs';
import { wipe_start, ripple_start, wipe_level, ripple_top, wipe_frame } from './wipe.mjs';

test('nothing runs before a sweep is started, or before its start time', () => {
  assert.equal(wipe_level(1000), 0);
  assert.equal(ripple_top(1000), -1);
  wipe_start(5000);
  assert.equal(wipe_level(4999), 0);
});

test('the wipe thins from level 16 at its start to 1 at its last 13 ms and is over at 200 ms', () => {
  wipe_start(1000);
  assert.equal(wipe_level(1000), 16);
  assert.equal(wipe_level(1100), 8);
  assert.equal(wipe_level(1199), 1);
  assert.equal(wipe_level(1200), 0);
  const levels = [];
  for (let ms = 0; ms < 200; ms++) levels.push(wipe_level(1000 + ms));
  assert.ok(levels.every((level, i) => i === 0 || level <= levels[i - 1]), 'it only thins');
});

test('the ripple goes from the view top to a band above the view foot in 220 ms', () => {
  ripple_start(2000);
  assert.equal(ripple_top(2000), BAR_H);
  assert.equal(ripple_top(2110), BAR_H + Math.round((VIEW_H - RIPPLE_BAND_H) / 2));
  assert.ok(ripple_top(2219) <= BAR_H + VIEW_H - RIPPLE_BAND_H);
  assert.equal(ripple_top(2220), -1);
});

test('a new Wait starts the ripple again from the top', () => {
  ripple_start(3000);
  assert.ok(ripple_top(3200) > BAR_H);
  ripple_start(3200);
  assert.equal(ripple_top(3200), BAR_H);
});

test('the view is drawn again while a sweep runs and once after, then not', () => {
  wipe_start(10000);
  assert.equal(wipe_frame(10050), 1);
  assert.equal(wipe_frame(10150), 1);
  assert.equal(wipe_frame(10250), 1, 'the frame after it ended takes its last pixels off');
  assert.equal(wipe_frame(10300), 0);
});
