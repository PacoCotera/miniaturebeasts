import test from 'node:test';
import assert from 'node:assert/strict';
import { env, held } from './hold-fixture.test.mjs';
import { CW, CH } from './levels-k.mjs';
import { SPAWN_CAP } from './hold-k.mjs';
import { LIFE_LIST_MAX } from './life.mjs';
import { PLACE_AREA_MAX } from '../data/place-file.mjs';

test('every spawn area lies inside the cell, is one of two sizes, and names a kind of the region', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  const F = S.F;
  assert.ok(F.nspawn <= SPAWN_CAP && F.nspawn <= PLACE_AREA_MAX);
  const sizes = new Set();
  for (let i = 0; i < F.nspawn; i++) {
    assert.ok(F.sp_x[i] >= 1 && F.sp_x[i] + F.sp_w[i] - 1 <= CW);
    assert.ok(F.sp_y[i] >= 1 && F.sp_y[i] + F.sp_h[i] - 1 <= CH);
    sizes.add(F.sp_w[i] * 100 + F.sp_h[i]);
    assert.equal(S.LF.ksp.subarray(S.r * LIFE_LIST_MAX, (S.r + 1) * LIFE_LIST_MAX).includes(F.sp_kind[i]), true);
  }
  assert.ok(sizes.size <= 2);
});

test('a herd of three or more is kept for the pods and tracks, with its tile on the ground', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  for (let i = 0; i < S.nherd; i++) assert.ok(S.hd_x[i] >= 1 && S.hd_x[i] <= CW && S.hd_y[i] >= 1 && S.hd_y[i] <= CH);
});

test('a landmark of the cell has a tile inside it, and a cell without one has none', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  if (S.F.nlm === 1) {
    assert.ok(S.F.lm_x >= 0 && S.F.lm_y >= 0);
    assert.equal(S.lm_e >= 0, true);
  } else assert.equal(S.lm_tx < 0 || S.lm_e < 0, true);
});
