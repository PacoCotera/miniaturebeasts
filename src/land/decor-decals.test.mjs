import test from 'node:test';
import assert from 'node:assert/strict';
import { make_decor, make_rules } from '../../tools/rigs/decor-fixture.mjs';
import { ground_decals, pebbles_pads, biome_row, decals_make } from './decor-decals.mjs';
import { decals_list } from './decor-out.mjs';
import { K_PEBBLE, K_LILY } from './decor-k.mjs';

test('pebbles lie on sand: with the share at one, every free sand tile has one of the three', () => {
  const R = make_rules();
  R.pebbles.fill(1);
  const D = make_decor(7, R), out = decals_list(512);
  pebbles_pads(D, 18, 18, 27, 27, out);
  assert.ok(out.n > 10);
  for (let i = 0; i < out.n; i++) {
    if (out.kind[i] < K_PEBBLE || out.kind[i] > K_PEBBLE + 2) continue;
    assert.equal(D.L.g(D.L.rec, out.x[i], out.y[i]), 3);
    assert.equal(out.px[i], 0);
  }
  assert.ok(Array.from(out.kind.slice(0, out.n)).some((k) => k >= K_PEBBLE && k <= K_PEBBLE + 2));
});

test('lily pads float on open water only (water with water all round), a quarter with the flower', () => {
  const R = make_rules();
  R.pads.fill(1);
  const D = make_decor(7, R), out = decals_list(512);
  pebbles_pads(D, 18, 18, 27, 27, out);
  let pads = 0;
  for (let i = 0; i < out.n; i++) {
    if (out.kind[i] !== K_LILY && out.kind[i] !== K_LILY + 1) continue;
    pads++;
    assert.ok(out.x[i] >= 21 && out.x[i] <= 24 && out.y[i] >= 21 && out.y[i] <= 24);
  }
  assert.equal(pads, 16);
});

test('the ground\'s flat pieces lie wholly inside their tile', () => {
  const D = make_decor(), out = decals_list(512);
  ground_decals(D, 0, 38, 20, 63, out);
  assert.ok(out.n > 0);
  for (let i = 0; i < out.n; i++) {
    const k = out.kind[i];
    assert.ok(out.mx[i] - D.R.decals.ax[k] >= 1 && out.mx[i] - D.R.decals.ax[k] + D.R.decals.w[k] <= 47);
    assert.ok(out.my[i] - D.R.decals.ay[k] >= 1 && out.my[i] - D.R.decals.ay[k] + D.R.decals.h[k] <= 47);
  }
});

test('the biome row of a tile, and the mixed row for a biome the rules do not hold', () => {
  const D = make_decor();
  assert.equal(biome_row(D, 5, 5), D.R.biomeWords.indexOf('woods'));
  assert.equal(biome_row(D, 40, 5), 0);
  D.L.biome = () => -1;
  assert.equal(biome_row(D, 5, 5), D.R.mixed);
  assert.equal(decals_make().n, 0);
});
