// The key trays' geometry (platform/frame-plan.mjs): the one measure the keys are a family of, the step a panel's width allows, and
// the boxes every key stands in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EDGE, sizes, pick_a, tray_h, tray_keys } from './frame-plan.mjs';

const inside = (box, width, height) => box[0] >= 0 && box[1] >= 0 && box[0] + box[2] <= width && box[1] + box[3] <= height;
const apart = (one, other) =>
  one[0] + one[2] <= other[0] || other[0] + other[2] <= one[0] || one[1] + one[3] <= other[1] || other[1] + other[3] <= one[1];

test('every size is a whole multiple of four or of the step, so the keys are one family', () => {
  const sized = sizes(48);
  assert.equal(sized.cross, 3 * 48);
  for (const length of [sized.mid, sized.big, sized.group, sized.rowGap]) assert.equal(length % 4, 0);
  assert.equal(sized.clusterW, sized.mid + sized.gap + sized.big);
  assert.equal(sized.roomsRowW, 4 * sized.mid + 3 * sized.gap);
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

test('the Station tray is the Companion tray with the row of rooms above it', () => {
  const step = 48;
  const sized = sizes(step);
  assert.equal(tray_h(true, step) - tray_h(false, step), sized.rowGap + sized.mid);
});

test('the Companion tray holds the pad and the three round keys inside its panel, apart from each other', () => {
  const width = 402;
  const tray = tray_keys(false, 48, width);
  assert.deepEqual(Object.keys(tray.keys).sort(), ['back', 'call', 'confirm', 'down', 'left', 'right', 'up']);
  const boxes = Object.values(tray.keys);
  for (const box of boxes) assert.ok(inside(box, width, tray.h));
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) assert.ok(apart(boxes[i], boxes[j]));
  assert.equal(tray.h, tray_h(false, 48));
});

test('the Station tray adds its four room keys on one row at the top, centred, and the hub sits on the pad\'s middle', () => {
  const width = 402;
  const tray = tray_keys(true, 48, width);
  const rooms = ['home', 'research', 'vivarium', 'library'].map((name) => tray.keys[name]);
  for (const box of rooms) {
    assert.equal(box[1], EDGE);
    assert.ok(inside(box, width, tray.h));
  }
  const left = rooms[0][0];
  const right = rooms[3][0] + rooms[3][2];
  assert.ok(Math.abs(left - (width - right)) <= 1);
  assert.deepEqual(tray.hub, [tray.keys.left[0] + 48, tray.keys.left[1], 48, 48]);
});
