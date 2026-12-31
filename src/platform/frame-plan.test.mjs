// The key tray's geometry (platform/frame-plan.mjs): the one measure the keys are a family of, the step a panel's width allows, and
// the boxes every key stands in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sizes, pick_a, tray_h, tray_keys, side_cols, side_h, side_keys } from './frame-plan.mjs';

const inside = (box, width, height) => box[0] >= 0 && box[1] >= 0 && box[0] + box[2] <= width && box[1] + box[3] <= height;
const apart = (one, other) =>
  one[0] + one[2] <= other[0] || other[0] + other[2] <= one[0] || one[1] + one[3] <= other[1] || other[1] + other[3] <= one[1];

test('every size is a whole multiple of four or of the step, so the keys are one family', () => {
  const sized = sizes(48);
  assert.equal(sized.cross, 3 * 48);
  for (const length of [sized.mid, sized.big, sized.group]) assert.equal(length % 4, 0);
  assert.equal(sized.clusterW, sized.mid + sized.gap + sized.big);
});

test('a wider panel never takes a smaller step, and a narrow one takes the smallest', () => {
  assert.equal(pick_a(200), 44);
  let before = 0;
  for (let width = 200; width <= 600; width += 4) {
    const step = pick_a(width);
    assert.ok(step >= before);
    before = step;
  }
  assert.equal(pick_a(600), 56);
});

test('the tray holds the pad and the three round keys inside its panel, apart from each other', () => {
  const width = 402;
  const tray = tray_keys(48, width);
  assert.deepEqual(Object.keys(tray.keys).sort(), ['back', 'call', 'confirm', 'down', 'left', 'right', 'up']);
  const boxes = Object.values(tray.keys);
  for (const box of boxes) assert.ok(inside(box, width, tray.h));
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) assert.ok(apart(boxes[i], boxes[j]));
  assert.equal(tray.h, tray_h(48));
});

test('the Station\'s upright tray adds the four rooms in a row above the D-pad row, all apart and inside', () => {
  const width = 402;
  const tray = tray_keys(48, width, true);
  assert.equal(Object.keys(tray.keys).length, 11);
  assert.equal(tray.h, tray_h(48, true));
  const boxes = Object.values(tray.keys);
  for (const box of boxes) assert.ok(inside(box, width, tray.h));
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) assert.ok(apart(boxes[i], boxes[j]));
  assert.ok(tray.keys.home[1] + tray.keys.home[3] <= tray.keys.up[1]);
});

test('the Station\'s wide tray keeps the D-pad and rooms in the left column and the actions in the right, apart and inside', () => {
  const cols = side_cols(44);
  const height = side_h(44) + 24;
  const width = cols.left + 600 + cols.right;
  const tray = side_keys(44, width, height);
  const boxes = Object.values(tray.keys);
  assert.equal(boxes.length, 11);
  for (const box of boxes) assert.ok(inside(box, width, height));
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) assert.ok(apart(boxes[i], boxes[j]));
  for (const id of ['up', 'left', 'right', 'down', 'home', 'research', 'vivarium', 'library']) {
    assert.ok(tray.keys[id][0] + tray.keys[id][2] <= cols.left);
  }
  for (const id of ['call', 'back', 'confirm']) assert.ok(tray.keys[id][0] >= width - cols.right);
});

test('a phone held sideways takes narrower columns whose keys are all at least 44 px, apart and inside', () => {
  const cols = side_cols(44, true);
  assert.ok(cols.left + cols.right < side_cols(44).left + side_cols(44).right);
  const height = side_h(44, true) + 12;
  const width = cols.left + 500 + cols.right;
  const tray = side_keys(44, width, height, true);
  const boxes = Object.values(tray.keys);
  assert.equal(boxes.length, 11);
  for (const box of boxes) {
    assert.ok(inside(box, width, height));
    assert.ok(box[2] >= 44 && box[3] >= 44);
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) assert.ok(apart(boxes[i], boxes[j]));
  for (const id of ['up', 'left', 'right', 'down', 'home', 'research', 'vivarium', 'library']) {
    assert.ok(tray.keys[id][0] + tray.keys[id][2] <= cols.left);
  }
  for (const id of ['call', 'back', 'confirm']) assert.ok(tray.keys[id][0] >= width - cols.right);
});

test('the hub sits on the pad\'s middle', () => {
  const tray = tray_keys(48, 402);
  assert.deepEqual(tray.hub, [tray.keys.left[0] + 48, tray.keys.left[1], 48, 48]);
});
