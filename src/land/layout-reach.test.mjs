import test from 'node:test';
import assert from 'node:assert/strict';
import { land_layout, land_grid } from './layout.mjs';
import { pts_new, pts_add } from './layout-reach.mjs';
import { RULES, mk_place, mk_ir, mk_o, at } from './layout-test-k.mjs';
import { LAND_W, LAND_H } from './layout-k.mjs';

function walled() {
  const place = mk_place();
  for (let x = 0; x < 24; x++) place.terrain[at(x, 14)] = 1;
  return place;
}

test('reach: a wall splits the cell; a way in reaches its own side only', () => {
  const lay = land_layout(walled(), mk_ir(), RULES, mk_o());
  assert.equal(lay.compId[5 * LAND_W + 5], 1);
  assert.equal(lay.compId[20 * LAND_W + 5], 0);
  assert.equal(lay.reach[20 * LAND_W + 5], 0);
  assert.equal(lay.mainComp, 1);
  assert.deepEqual(lay.spawnPt, { x: 11, y: 0 });
  assert.deepEqual(land_grid(lay).compOfSide, { N: 1 });
});

test('reach: the IR names the main ground; a start on a closed-in strip moves to it', () => {
  const ir = mk_ir({ openings: [{ side: 'N', from: 10, to: 15 }, { side: 'S', from: 10, to: 15 }], ground: { x: 6, y: 25 } });
  const lay = land_layout(walled(), ir, RULES, mk_o());
  assert.equal(lay.mainComp, lay.compId[24 * LAND_W + 5]);
  assert.notEqual(lay.mainComp, lay.compId[5 * LAND_W + 5]);
  assert.equal(lay.spawnPt.y, LAND_H - 1);
  assert.deepEqual(land_grid(lay).compOfSide, { N: 1, S: 2 });
});

test('reach: a cell with no way in starts in its middle', () => {
  const lay = land_layout(mk_place(), mk_ir({ openings: [] }), RULES, mk_o());
  assert.deepEqual(lay.spawnPt, { x: 12, y: 14 });
  assert.equal(lay.mainComp, 1);
  assert.equal(lay.reach[14 * LAND_W + 12], 1);
});

test('reach: a rim line is not crossed by the walk', () => {
  const place = mk_place();
  for (let x = 0; x < 24; x++) place.rimSteps[at(x, 8)] = 2;
  const lay = land_layout(place, mk_ir(), RULES, mk_o());
  assert.equal(lay.compId[8 * LAND_W + 5], 1);
  assert.equal(lay.compId[9 * LAND_W + 5], 0);
  assert.equal(lay.rimSteps[8 * LAND_W + 5], 2);
});

test('points: a list with a count', () => {
  const p = pts_new(3);
  pts_add(p, 1, 2);
  pts_add(p, 3, 4);
  assert.equal(p.n, 2);
  assert.deepEqual([p.x[1], p.y[1]], [3, 4]);
});
