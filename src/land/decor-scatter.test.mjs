import test from 'node:test';
import assert from 'node:assert/strict';
import { make_decor } from '../../tools/rigs/decor-fixture.mjs';
import { scatter_in, grass_tile, decal_push } from './decor-scatter.mjs';
import { decals_list } from './decor-out.mjs';

function scatter(D, x0, y0, x1, y1) {
  const out = decals_list(20000);
  scatter_in(D, x0, y0, x1, y1, out);
  return out;
}

test('the meadow scatter lies on plain grass inside the rectangle, each piece with a foot pixel in its tile', () => {
  const D = make_decor(), out = scatter(D, 0, 0, 63, 63);
  assert.ok(out.n > 100);
  assert.equal(out.lost, 0);
  for (let i = 0; i < out.n; i++) {
    assert.ok(out.x[i] >= 0 && out.x[i] <= 63 && out.y[i] >= 0 && out.y[i] <= 63);
    assert.ok(grass_tile(D, out.x[i], out.y[i]));
    assert.ok(out.mx[i] >= 0 && out.mx[i] < 48 && out.my[i] >= 0 && out.my[i] < 48);
    assert.equal(out.px[i], 1);
  }
});

test('a rectangle asked alone gets the pieces the whole map gives it (a cell and its neighbour agree)', () => {
  const D = make_decor(), all = scatter(D, 0, 0, 63, 63), part = scatter(D, 0, 0, 20, 20);
  const key = (o, i) => [o.kind[i], o.x[i], o.y[i], o.mx[i], o.my[i]].join();
  const whole = new Set();
  for (let i = 0; i < all.n; i++) whole.add(key(all, i));
  assert.ok(part.n > 0);
  for (let i = 0; i < part.n; i++) assert.ok(whole.has(key(part, i)));
  let inside = 0;
  for (let i = 0; i < all.n; i++) if (all.x[i] <= 20 && all.y[i] <= 20) inside++;
  assert.equal(inside, part.n);
});

test('the scatter is a function of the seed, and none lies on water, path or the cliff', () => {
  const a = scatter(make_decor(7), 0, 0, 63, 63), b = scatter(make_decor(7), 0, 0, 63, 63), c = scatter(make_decor(8), 0, 0, 63, 63);
  assert.equal(a.n, b.n);
  assert.deepEqual(a.kind.slice(0, a.n), b.kind.slice(0, b.n));
  assert.ok(c.n !== a.n || !a.x.slice(0, a.n).every((v, i) => v === c.x[i]));
  const D = make_decor(7);
  // a raised block's top is grass ground, dressed like the low grass
  for (let i = 0; i < a.n; i++) assert.equal(D.L.g(D.L.rec, a.x[i], a.y[i]), 6);
});

test('a decal past the list\'s capacity is counted, not kept', () => {
  const out = decals_list(2);
  for (let i = 0; i < 5; i++) decal_push(out, 3, i, i, 1, 2, 1);
  assert.equal(out.n, 2);
  assert.equal(out.lost, 3);
  assert.equal(out.kind[1], 3);
});
