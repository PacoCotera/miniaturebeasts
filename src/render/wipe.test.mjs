// The sweeps painted on the cover (render/wipe.mjs): the wipe's void dither thins with its level, and the ripple's two bands are cream
// where the page's Bayer matrix puts them and nowhere else.
// Run: node --test src/render/wipe.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { VIEW_W, VIEW_H, BAR_H, COVER_CLEAR } from '../data/walk.mjs';
import { COLOUR_CREAM } from '../data/hold.mjs';
import { cover_clear } from './end.mjs';
import { wipe_draw, ripple_draw, RIPPLE_BAND_H } from './wipe.mjs';

const fresh = () => {
  const cover = new Uint8Array(VIEW_W * VIEW_H);
  cover_clear(cover);
  return cover;
};
const painted = (cover, from = 0, to = VIEW_H) => cover.subarray(from * VIEW_W, to * VIEW_W).filter((n) => n !== COVER_CLEAR).length;

test('a wipe at level n paints n of every 16 pixels, over the whole view', () => {
  for (const level of [16, 8, 1]) {
    const cover = fresh();
    wipe_draw(cover, level);
    const want = (VIEW_W * VIEW_H * level) / 16;   // 450 is not a whole number of 4 x 4s, so the edge column is a little off
    assert.ok(Math.abs(painted(cover) - want) < want / 100, `level ${level}: ${painted(cover)} of ${want}`);
  }
});

test('a wipe at level 0 paints nothing', () => {
  const cover = fresh();
  wipe_draw(cover, 0);
  assert.equal(painted(cover), 0);
});

test('the ripple paints cream in its band only, the denser middle in the band', () => {
  const cover = fresh();
  const top = BAR_H + 100;
  ripple_draw(cover, top);
  const row = top - BAR_H;
  assert.equal(painted(cover, 0, row), 0, 'nothing above it');
  assert.equal(painted(cover, row + RIPPLE_BAND_H), 0, 'nothing below it');
  assert.ok(cover.subarray(row * VIEW_W, (row + RIPPLE_BAND_H) * VIEW_W).every((n) => n === COVER_CLEAR || n === COLOUR_CREAM));
  assert.ok(painted(cover, row + 6, row + 18) > painted(cover, row, row + 6), 'the middle is denser than the edge');
});
