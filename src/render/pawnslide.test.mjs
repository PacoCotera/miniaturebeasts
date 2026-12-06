import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pawn_slide_new, pawn_sync, pawn_sliding, pawn_step_frame } from './pawnslide.mjs';
import { PAWN_TWEEN_MS, PAWN_WALK_TWEEN_MS } from '../data/effects.mjs';
import { TILE, APRON } from '../data/walk.mjs';

const g = { cell: 5, x: 3, y: 4 };
const px = (t) => (t + APRON) * TILE;

test('a new place starts on the tile, no slide', () => {
  const s = pawn_slide_new();
  pawn_sync(s, g, 1000, 1, 0);
  assert.equal(s.x, px(3));
  assert.equal(s.y, px(4));
  assert.equal(pawn_sliding(s, 1000 + PAWN_TWEEN_MS), 0);
});

test('a tapped step slides linearly over 110 ms and settles on the tile', () => {
  const s = pawn_slide_new();
  pawn_sync(s, g, 1000, 1, 0);
  g.x = 4;
  pawn_sync(s, g, 2000, 1, 0);
  assert.equal(s.x, px(3));
  assert.equal(pawn_sliding(s, 2000), 1);
  pawn_sync(s, g, 2000 + PAWN_TWEEN_MS / 2, 1, 0);
  assert.equal(s.x, px(3) + TILE / 2);
  assert.equal(pawn_sliding(s, 2055), 1);
  pawn_sync(s, g, 2000 + PAWN_TWEEN_MS, 1, 0);
  assert.equal(s.x, px(4));
  assert.equal(pawn_sliding(s, 2200), 0);
  g.x = 3;
});

test('a held arrow slides in 150 ms with the stand and step frames in turn every 75 ms', () => {
  const s = pawn_slide_new();
  pawn_sync(s, g, 1000, 1, 1);
  g.y = 5;
  pawn_sync(s, g, 3000, 1, 1);
  assert.equal(s.dur, PAWN_WALK_TWEEN_MS);
  assert.equal(pawn_step_frame(s, 3000, 1), 0);
  assert.equal(pawn_step_frame(s, 3074, 1), 0);
  assert.equal(pawn_step_frame(s, 3075, 1), 1);
  assert.equal(pawn_step_frame(s, 3150, 1), 0);
  g.y = 4;
});

test('less motion: no slide', () => {
  const s = pawn_slide_new();
  pawn_sync(s, g, 1000, 0, 0);
  g.x = 6;
  pawn_sync(s, g, 2000, 0, 0);
  assert.equal(s.x, px(6));
  assert.equal(pawn_sliding(s, 2000), 0);
  g.x = 3;
});

test('a step taken mid-slide starts from where he is drawn', () => {
  const s = pawn_slide_new();
  pawn_sync(s, g, 1000, 1, 0);
  g.x = 4;
  pawn_sync(s, g, 2000, 1, 0);
  g.x = 5;
  pawn_sync(s, g, 2055, 1, 0);
  assert.equal(s.x, px(3) + TILE / 2);
  pawn_sync(s, g, 2055 + PAWN_TWEEN_MS, 1, 0);
  assert.equal(s.x, px(5));
  g.x = 3;
});
