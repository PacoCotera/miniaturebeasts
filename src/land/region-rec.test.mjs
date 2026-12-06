import test from 'node:test';
import assert from 'node:assert/strict';
import { land_region_new, region_work_new, region_fail, region_swap } from './region-rec.mjs';
import { FAIL_STEP, FAIL_GATE, FAIL_RING } from './region-k.mjs';

test('a record holds a region of 320 cells and 640 edges, with the edge model\'s soft fields empty', () => {
  const G = land_region_new();
  assert.equal(G.land.length, 320);
  assert.equal(G.edge.length, 640);
  assert.equal(G.wade, null);
  assert.equal(G.scree, null);
  assert.equal(G.bank, null);
  assert.equal(G.gen, 7);
  assert.equal(G.gate, -1);
});

test('a fail is kept once, in the order it was first found', () => {
  const G = land_region_new();
  for (const f of [FAIL_GATE, FAIL_STEP, FAIL_GATE, FAIL_RING, FAIL_STEP]) region_fail(G, f);
  assert.equal(G.nfails, 3);
  assert.deepEqual(Array.from(G.fails.subarray(0, 3)), [FAIL_GATE, FAIL_STEP, FAIL_RING]);
});

test('the work record has room for the edges of a region', () => {
  const W = region_work_new();
  assert.equal(W.order.length, 640);
  assert.equal(W.Z.id.length, 320);
});

test('records swap places in their arrays', () => {
  const a = [land_region_new(), land_region_new()];
  const b = [land_region_new()];
  const x = a[1];
  const y = b[0];
  region_swap(a, 1, b, 0);
  assert.equal(a[1], y);
  assert.equal(b[0], x);
});
