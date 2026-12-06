import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { VIEW_W, VIEW_H, BAR_H, BAYER4 } from '../data/walk.mjs';
import { CELL_CRATE, CELL_POD, CELL_SUPPLY, CELL_FRUIT } from '../data/cargo.mjs';
import { pic_of, rect } from './blit.mjs';
import { fill, cut, panel, dither, dashed, brackets, cargo_draw } from './cargo.mjs';

const blank = () => new Uint8Array(VIEW_W * VIEW_H);
const at = (view, x, y) => view[(y - BAR_H) * VIEW_W + x];
const hash_of = (view) => createHash('sha1').update(view).digest('hex');

test('rect keeps its four numbers', () => {
  assert.deepEqual(rect(1, 2, 3, 4), { x: 1, y: 2, w: 3, h: 4 });
});

test('fill paints the box in page coordinates and clips it to the view', () => {
  const view = blank();
  fill(view, rect(-2, BAR_H - 1, 4, 3), 5);
  assert.equal(at(view, 0, BAR_H), 5);
  assert.equal(at(view, 1, BAR_H + 1), 5);
  assert.equal(at(view, 2, BAR_H), 0);
  assert.equal(view.filter((c) => c === 5).length, 4);   // 2 columns of the 4 inside, 2 rows of the 3 below the bar
  fill(view, rect(VIEW_W - 1, BAR_H + VIEW_H - 1, 5, 5), 6);
  assert.equal(view.filter((c) => c === 6).length, 1);
});

test('cut takes the four corners off, and panel adds a border round a body', () => {
  const view = blank();
  cut(view, rect(10, 100, 6, 6), 3);
  assert.equal(at(view, 10, 100), 0);
  assert.equal(at(view, 12, 100), 3);
  assert.equal(at(view, 10, 102), 3);
  assert.equal(at(view, 15, 105), 0);
  const bordered = blank();
  panel(bordered, rect(10, 100, 8, 8), 9, 4);
  assert.equal(at(bordered, 14, 100), 4);
  assert.equal(at(bordered, 14, 104), 9);
  const plain = blank();
  panel(plain, rect(10, 100, 8, 8), 9, -1);
  assert.equal(at(plain, 14, 100), 9);
});

test('dither lays level of the 16 pixels of each 4 x 4 block', () => {
  const view = blank();
  dither(view, rect(0, BAR_H, 8, 8), 7, 4);
  assert.equal(view.filter((c) => c === 7).length, 4 * 4);   // 4 of 16 in each of the four blocks
  assert.equal(BAYER4.filter((n) => n < 4).length, 4);
});

test('dashed outlines the box with dashes of 2 every 4 and keeps the middle empty', () => {
  const view = blank();
  dashed(view, rect(20, 100, 9, 9), 8);
  assert.equal(at(view, 20, 100), 8);
  assert.equal(at(view, 21, 100), 8);
  assert.equal(at(view, 22, 100), 0);
  assert.equal(at(view, 24, 100), 8);
  assert.equal(at(view, 20, 101), 8);
  assert.equal(at(view, 24, 104), 0);
});

test('brackets mark the four corners with arms of 8, shorter on a narrow box', () => {
  const view = blank();
  brackets(view, rect(50, 100, 60, 40), 7);
  assert.equal(at(view, 50, 100), 7);
  assert.equal(at(view, 57, 100), 7);
  assert.equal(at(view, 58, 100), 0);
  assert.equal(at(view, 109, 139), 7);
  assert.equal(at(view, 80, 100), 0);
  const narrow = blank();
  brackets(narrow, rect(50, 100, 12, 12), 7);
  assert.equal(at(narrow, 53, 100), 7);   // the arm is a third of the width: 4
  assert.equal(at(narrow, 54, 100), 0);
});

// The Case with one of each place: the lid's empty crate and a sealed one, two pods, a supply and the fruit in the hand.
function case_model() {
  const cells = [
    [CELL_CRATE, 40, 90, 60, 50, 0, -1], [CELL_CRATE, 120, 90, 60, 50, 0, 1],
    [CELL_POD, 40, 300, 60, 60, 30, 0], [CELL_POD, 120, 300, 60, 60, 30, -1],
    [CELL_SUPPLY, 40, 380, 80, 24, 0, -1], [CELL_FRUIT, 200, 380, 80, 24, 0, -1],
  ];
  const cv = { cells: cells.length, sel: 2, carry: 1, end: 0, kind: [], idx: [], x: [], y: [], w: [], h: [], r: [], what: [] };
  cells.forEach(([kind, x, y, width, height, radius, what], i) => {
    cv.kind[i] = kind; cv.idx[i] = i; cv.x[i] = x; cv.y[i] = y; cv.w[i] = width; cv.h[i] = height; cv.r[i] = radius; cv.what[i] = what;
  });
  const pod = pic_of(new Uint8Array(16).fill(20), 4, 4, false);
  const hart = { crate_lid: pic_of(new Uint8Array(60 * 50).fill(21), 60, 50, false), pod_two: [pod, pod] };
  const art = { fruit: new Uint8Array(6 * 6).fill(22) };
  return { cv, hart, art };
}

test('cargo_draw paints the whole Case', () => {
  const { cv, hart, art } = case_model();
  const view = blank();
  cargo_draw(view, hart, art, cv);
  assert.equal(at(view, 130, 100), 21);                  // the sealed crate's picture
  assert.notEqual(at(view, 40, 94), 21);                 // the empty crate is a dashed outline, not the picture
  assert.equal(at(view, 36, 296), 39);                   // the brackets over the chosen cradle
  assert.equal(view.includes(22), true);                 // the fruit in his hand, in its hollow
});

test('cargo_draw from End expedition ties no string to the label', () => {
  const { cv, hart, art } = case_model();
  const strung = blank();
  cargo_draw(strung, hart, art, cv);
  cv.end = 1;
  const ended = blank();
  cargo_draw(ended, hart, art, cv);
  assert.notEqual(hash_of(strung), hash_of(ended));
  assert.equal(at(ended, 46, 428), at(ended, 47, 429));   // no clay marker on the label
});
