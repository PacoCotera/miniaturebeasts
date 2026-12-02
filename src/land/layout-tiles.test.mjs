import test from 'node:test';
import assert from 'node:assert/strict';
import { land_layout, land_cover_at } from './layout.mjs';
import { RULES, mk_place, mk_ir, mk_o, at, prop } from './layout-test-k.mjs';
import { T_ROCK, T_TRUNK, T_TALL, T_WATER, T_SCREE, T_WADE, T_GRASS, LAND_W } from './layout-k.mjs';

test('tiles: terrain, wade mud, props, a steep edge', () => {
  const place = mk_place({ props: [prop('bush', 3, 3), prop('tree-oak', 5, 3), prop('tall-grass', 7, 3)] });
  place.terrain[at(4, 8)] = 1;
  place.terrain[at(9, 9)] = 1;
  place.terrain[at(20, 20)] = 2;
  place.blockMask[at(20, 20) >> 3] |= 1 << (at(20, 20) & 7);
  const lay = land_layout(place, mk_ir({ soft: { wade: [[10, 10]], scree: [] } }), RULES, mk_o());
  const t = (x, y) => lay.tiles[y * LAND_W + x];
  assert.equal(t(4, 8), T_WATER);
  assert.equal(t(8, 8), T_GRASS);
  assert.equal(t(9, 9), T_WADE);
  assert.equal(t(3, 3), T_ROCK);
  assert.equal(lay.press[3 * LAND_W + 3], 0);
  assert.equal(t(5, 3), T_TRUNK);
  assert.equal(lay.press[3 * LAND_W + 5], 2);
  assert.equal(t(7, 3), T_TALL);
  assert.equal(t(20, 20), T_ROCK);
  assert.equal(lay.press[20 * LAND_W + 20], 1);
  assert.equal(lay.steep[20 * LAND_W + 20], 1);
  assert.deepEqual(lay.rim, [9 * LAND_W + 9]);
});

test('tiles: scree runs two lines over steep rock from the border', () => {
  const place = mk_place();
  for (const y of [0, 1]) for (const x of [4, 5]) {
    place.terrain[at(x, y)] = 2;
    place.blockMask[at(x, y) >> 3] |= 1 << (at(x, y) & 7);
  }
  const ir = mk_ir({ soft: { wade: [], scree: [{ side: 'N', s: 5, ei: 77 }] } });
  const lay = land_layout(place, ir, RULES, mk_o());
  assert.equal(lay.tiles[0 * LAND_W + 4], T_SCREE);
  assert.equal(lay.tiles[1 * LAND_W + 5], T_SCREE);
  assert.deepEqual(lay.cross, [{ dir: 'up', kind: 'scree', s: 4, ei: 77, off: 0, entry: { x: 4, y: 2 } }]);
});

test('tiles: a shelter tile that walks is kept, one that blocks is not', () => {
  const place = mk_place();
  place.terrain[at(6, 6)] = 1;
  const lay = land_layout(place, mk_ir({ shelter: [[7, 7], [9, 9]] }), RULES, mk_o());
  assert.equal(lay.shelter[6 * LAND_W + 6], 0);
  assert.equal(lay.shelter[8 * LAND_W + 8], 1);
  assert.equal(lay.sdist[8 * LAND_W + 10], 2);
});

test('cover: a tile under a crown is not clear, a tile a prop covers is covered', () => {
  const lay = land_layout(mk_place({ props: [prop('tree-oak', 10, 10)] }), mk_ir(), RULES, mk_o());
  assert.equal(lay.clear[9 * LAND_W + 10], 0);
  assert.equal(lay.covered[10 * LAND_W + 10], 1);
  assert.equal(land_cover_at(lay, 10, 10), true);
  assert.equal(land_cover_at(lay, 2, 20), false);
  assert.equal(land_cover_at(lay, -1, 0), true);
});
