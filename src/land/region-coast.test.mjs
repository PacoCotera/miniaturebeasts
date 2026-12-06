import test from 'node:test';
import assert from 'node:assert/strict';
import { coast_taper } from './region-coast.mjs';
import { seed_world } from './region-fixture.test.mjs';
import { RW, RH } from './realm-k.mjs';

test('the taper lowers the plateau beside the ring and leaves the inland alone; no step of two levels is made', () => {
  const level = new Uint8Array(RW * RH).fill(1);
  coast_taper({ seed: 5, level });
  assert.equal(level[1 * RW + 1], 0);
  assert.equal(level[50 * RW + 1], 0);
  assert.equal(level[40 * RW + 40], 1);
  assert.equal(level[10 * RW + 10], 1);
  for (let c = 0; c < RW * RH - RW - 1; c++) assert.ok(Math.abs(level[c] - level[c + 1]) <= 1 && Math.abs(level[c] - level[c + RW]) <= 1);
});

test('the taper varies along a side: the plateau\'s edge wanders by the seed', () => {
  const a = new Uint8Array(RW * RH).fill(1);
  const b = new Uint8Array(RW * RH).fill(1);
  coast_taper({ seed: 5, level: a });
  coast_taper({ seed: 6, level: b });
  let depth_a = 0;
  let depth_b = 0;
  for (let x = 4; x < 76; x++) {
    for (let y = 1; y < 6; y++) {
      depth_a += a[y * RW + x] === 0 ? 1 : 0;
      depth_b += b[y * RW + x] === 0 ? 1 : 0;
    }
  }
  assert.ok(depth_a > 72 && depth_b > 72);
  assert.notEqual(depth_a, depth_b);
});

test('the realm of the first seed has its coast: the ring is water, low, no ford; the rim regions kept their pieces', () => {
  const W = seed_world();
  const r = W.realm;
  assert.equal(r.coast_on, 1);
  for (let c = 0; c < RW * RH; c++) {
    if (r.coast[c] === 0) continue;
    assert.equal(r.land[c], 4);
    assert.equal(r.level[c], 0);
    assert.equal(r.ford[c], 0);
    assert.equal(r.wkind[c], 2);
  }
  for (let s = 0; s < 25; s++) {
    const G = W.regions[s];
    const rim = G.ax === 0 || G.ax === 4 || G.ay === 0 || G.ay === 4;
    assert.equal(G.coast.some((v) => v === 1), rim);
    assert.equal(G.nsp, 5);
    assert.equal(G.nfails, 0);
  }
});
