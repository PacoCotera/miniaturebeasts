import test from 'node:test';
import assert from 'node:assert/strict';
import { make_land, make_rules } from '../../tools/rigs/decor-fixture.mjs';
import { reed_clumps } from './reeds.mjs';
import { raw_clumps_list } from './decor-out.mjs';

function stretch(seed, x0, y0) {
  const R = make_rules(), L = make_land(R), out = raw_clumps_list(512);
  reed_clumps(L, seed, R, x0, y0, x0 + 3, y0 + 3, out);
  return { R, out };
}

test('a stretch of shore has shore clumps along its water sides, none of them water clumps', () => {
  const { R, out } = stretch(7, 16, 20);
  assert.ok(out.n > 4);
  for (let i = 0; i < out.n; i++) {
    assert.equal(out.water[i], 0);
    assert.ok(out.sprite[i] < R.re.looksN);
    assert.ok(out.x[i] >= 16 * 16 && out.x[i] < 20 * 16 + 16 && out.y[i] >= 20 * 16 - 4 && out.y[i] < 24 * 16 + 24);
  }
});

test('a stretch of water within two tiles of land has three to five water clumps, one a tile, shallow water only', () => {
  const { R, out } = stretch(7, 20, 20);
  assert.ok(out.n >= 3 && out.n <= 5);
  const tiles = new Set();
  for (let i = 0; i < out.n; i++) {
    assert.equal(out.water[i], 1);
    assert.ok(out.sprite[i] === R.re.looksN || out.sprite[i] === R.re.looksN + 1);
    tiles.add(Math.floor(out.x[i] / 16) + ',' + Math.floor(out.y[i] / 16));
  }
  assert.equal(tiles.size, out.n);
});

test('a stretch of plain grass has no reeds; the clumps are a function of the seed', () => {
  assert.equal(stretch(7, 0, 0).out.n, 0);
  const a = stretch(7, 16, 20).out, b = stretch(7, 16, 20).out, c = stretch(8, 16, 20).out;
  assert.deepEqual(a.x.slice(0, a.n), b.x.slice(0, b.n));
  assert.ok(c.n !== a.n || !a.x.slice(0, a.n).every((v, i) => v === c.x[i]));
});

test('clumps past the list\'s capacity are counted, not kept', () => {
  const R = make_rules(), L = make_land(R), out = raw_clumps_list(2);
  reed_clumps(L, 7, R, 16, 20, 19, 23, out);
  assert.equal(out.n, 2);
  assert.ok(out.lost > 0);
});
