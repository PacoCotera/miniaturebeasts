import test from 'node:test';
import assert from 'node:assert/strict';
import { make_decor } from '../../tools/rigs/decor-fixture.mjs';
import { stands, masked_near, pocket, pocket_make } from './decor-stands.mjs';
import { flags_of } from './decor-class.mjs';
import { seed_new } from './decor-seeds.mjs';

test('nothing stands in water, on the path, off the map, or beside a lip', () => {
  const D = make_decor();
  for (let fi = 0; fi < 5; fi++) {
    assert.ok(!stands(D, fi, 22, 22, true));
    assert.ok(!stands(D, fi, 30, 10, true));
    assert.ok(!stands(D, fi, -2, 5, true));
    assert.ok(!stands(D, fi, 42, 48, true));
  }
});

test('open grass holds trees and tall grass; a tile that stands is clear of every solid tile round it', () => {
  const D = make_decor();
  let trees = 0, sweeps = 0;
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      if (stands(D, 0, x, y, true)) {
        trees++;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) assert.equal(flags_of(D, x + dx, y + dy) & 3, 0);
      }
      if (stands(D, 4, x, y, true)) sweeps++;
    }
  }
  assert.ok(trees > 100 && sweeps >= trees);
});

test('rocks may stand on sand and scree where trees may not', () => {
  const D = make_decor();
  let onScree = 0, treeOnScree = 0;
  for (let y = 50; y <= 58; y++) {
    for (let x = 20; x <= 28; x++) {
      if (stands(D, 1, x, y, true)) onScree++;
      if (stands(D, 0, x, y, true)) treeOnScree++;
    }
  }
  assert.ok(onScree > 0);
  assert.equal(treeOnScree, 0);
});

test('the places\' rings: none in the fixture, so no cluster is cut by one', () => {
  const D = make_decor(), s = seed_new();
  s.x = 30;
  s.y = 30;
  s.rmax = 4;
  assert.equal(masked_near(D, s), false);
  D.L.mask = (r, x, y) => (x === 32 && y === 31 ? 1 : 0);
  assert.equal(masked_near(D, s), true);
  assert.equal(stands(D, 0, 32, 31, true), false);
  assert.equal(stands(D, 4, 32, 31, true), false);
  assert.equal(stands(D, 1, 32, 31, true), true);
});

test('a tile that would shut a free tile in is a pocket', () => {
  const D = make_decor(), cx = 30, cy = 30;
  assert.equal(pocket(D, Int32Array.of(), Int32Array.of(), 0, cx, cy), false);
  const mx = Int32Array.of(30, 31, 32, 31), my = Int32Array.of(31, 30, 31, 32);
  assert.equal(pocket(D, mx, my, 4, cx, cy), true);
  assert.equal(pocket(D, mx, my, 3, cx, cy), false);
  assert.equal(pocket_make().blocked.length, 121);
});
