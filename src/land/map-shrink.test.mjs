import test from 'node:test';
import assert from 'node:assert/strict';
import { shrink_new, shrink_level, survey_make } from './map-shrink.mjs';
import { MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_TILE_PX, MAPFILE_SURVEY_N } from '../data/mapfile.mjs';

const RULES = { format: 1, props: { percent: 25, px: [2, 1] }, keep: [{ colours: [136, 141], percent: { 3: 15, 2: 15, 1: 12 } }] };
const W = MAPFILE_TILES_W * MAPFILE_TILE_PX;
const H = MAPFILE_TILES_H * MAPFILE_TILE_PX;

// A place whose ground is colour 10 everywhere; the tests paint into it. Returns the picture and its props layer.
function place_make() {
  return { pic: new Uint8Array(W * H).fill(10), props: new Uint8Array(W * H) };
}

function rect(p, x0, y0, w, h, colour, is_prop) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { p.pic[y * W + x] = colour; if (is_prop) p.props[y * W + x] = 1; }
}

function level_of(sh, level, p) {
  const px = [3, 2, 1][level];
  const out = new Uint8Array(MAPFILE_TILES_W * px * MAPFILE_TILES_H * px);
  shrink_level(sh, level, p.pic, p.props, W, H, out);
  return out;
}

test('the commonest colour takes a block, a tie goes to the lowest number', () => {
  const sh = shrink_new(RULES);
  const p = place_make();
  rect(p, 0, 0, 8, 16, 30, false);   // the first 16 x 16 block: half colour 30, half colour 10
  assert.equal(level_of(sh, 0, p)[0], 10);
  rect(p, 0, 0, 9, 16, 30, false);   // 144 against 112
  assert.equal(level_of(sh, 0, p)[0], 30);
});

test('a colour of the keep list keeps its block at its percent, not below', () => {
  const sh = shrink_new(RULES);
  const p = place_make();
  rect(p, 0, 0, 16, 3, 136, false);   // 48 of 256 pixels is 18.75 %: over 15 %
  assert.equal(level_of(sh, 0, p)[0], 136);
  const q = place_make();
  rect(q, 0, 0, 16, 2, 136, false);   // 32 of 256 is 12.5 %: under 15 % at 3 px
  assert.equal(level_of(sh, 0, q)[0], 10);
  rect(q, 0, 0, 48, 6, 136, false);   // at 1 px a block is 48 x 48 = 2304 pixels; 288 of them is exactly 12.5 %: over 12 %
  assert.equal(level_of(sh, 2, q)[0], 136);
  const r = place_make();
  rect(r, 0, 0, 48, 5, 141, false);   // 240 of 2304 is 10.4 %: under 12 %
  assert.equal(level_of(sh, 2, r)[0], 10);
});

test('the keep list takes the commoner of its colours, a tie to the lower', () => {
  const sh = shrink_new(RULES);
  const p = place_make();
  rect(p, 0, 0, 16, 2, 141, false);
  rect(p, 0, 2, 16, 2, 136, false);
  assert.equal(level_of(sh, 0, p)[0], 136);
  rect(p, 0, 0, 16, 3, 141, false);
  assert.equal(level_of(sh, 0, p)[0], 141);
});

test('props win their block at 2 px and 1 px at a quarter, and never at 3 px', () => {
  const sh = shrink_new(RULES);
  const p = place_make();
  rect(p, 0, 0, 12, 12, 77, true);   // 144 of the 576 pixels of a 24 x 24 block: exactly a quarter
  assert.equal(level_of(sh, 1, p)[0], 77);
  const q = place_make();
  rect(q, 0, 0, 12, 11, 77, true);   // 132 of 576: under a quarter
  assert.equal(level_of(sh, 1, q)[0], 10);
  const r = place_make();
  rect(r, 0, 0, 16, 6, 77, true);   // at 3 px 96 of the block's 256 pixels are props, over a quarter, and the commonest colour is 10 still
  assert.equal(level_of(sh, 0, r)[0], 10);
});

test('props win with their own commonest colour, over a keep colour of the ground', () => {
  const sh = shrink_new(RULES);
  const p = place_make();
  rect(p, 0, 0, 24, 24, 136, false);
  rect(p, 0, 0, 12, 12, 88, true);
  rect(p, 12, 0, 12, 3, 91, true);
  assert.equal(level_of(sh, 1, p)[0], 88);
});

test('the survey takes the commonest colour of each 6 x 7 block of the 1 px picture, a tie to the lowest', () => {
  const sh = shrink_new(RULES);
  const small = new Uint8Array(MAPFILE_TILES_W * MAPFILE_TILES_H).fill(5);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 6; x++) small[y * MAPFILE_TILES_W + x] = x < 3 ? 9 : 4;   // block 0: half 9, half 4
  for (let y = 0; y < 7; y++) for (let x = 6; x < 12; x++) small[y * MAPFILE_TILES_W + x] = y < 4 ? 20 : 6;   // block 1: 24 of 42 are 20
  const out = new Uint8Array(MAPFILE_SURVEY_N);
  survey_make(sh, small, out);
  assert.equal(out[0], 4);
  assert.equal(out[1], 20);
  assert.equal(out[2], 5);
  assert.equal(out[15], 5);
});
