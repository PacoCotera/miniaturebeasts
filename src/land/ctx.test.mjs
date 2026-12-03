import test from 'node:test';
import assert from 'node:assert/strict';
import { land_ctx } from './ctx.mjs';
import { land_wide_at, land_water_at } from './ctx-cells.mjs';
import { simplex_at } from './simplex.mjs';
import { NR, RW } from './realm-k.mjs';
import { L_WATER, L_WOOD, L_ROCK, L_POND, L_MEADOW } from './realm-level-k.mjs';
import { fixture, ctx_new, SEED } from './ctx-fixture.test.mjs';

test('the record holds a seed\'s realm and its cell values in the reference\'s single precision', () => {
  const C = fixture();
  assert.equal(C.seed, SEED);
  assert.equal(C.forestC.length, NR);
  for (const a of [C.forestC, C.wetC, C.rockC, C.wetL]) assert.ok(a instanceof Float32Array);
  assert.ok(C.lvC instanceof Int8Array);
  for (let c = 0; c < NR; c += 13) {
    const land = C.landC[c];
    if (land === L_WOOD) assert.ok(C.forestC[c] >= Math.fround(0.86));
    if (land === L_MEADOW) assert.ok(C.forestC[c] <= Math.fround(0.46));
    if (land === L_ROCK) assert.equal(C.rockC[c], Math.fround(1.05));
    if (land === L_POND) assert.equal(C.wetC[c], Math.fround(0.88));
    if (land === L_WATER) assert.ok(C.wetC[c] === Math.fround(0.8) || C.wetC[c] === Math.fround(1.05));
  }
});

test('a wide cell is water that is no ford, and every cell within one of it is near', () => {
  const C = fixture();
  let wide = 0;
  for (let c = 0; c < NR; c++) {
    assert.equal(C.wideC[c] === 1, C.landC[c] === L_WATER && C.fordC[c] === 0);
    assert.equal(land_wide_at(C, c % RW, (c / RW) | 0), C.wideC[c] === 1);
    assert.equal(land_water_at(C, c % RW, (c / RW) | 0), C.landC[c] === L_WATER);
    if (C.wideC[c]) {
      wide++;
      assert.equal(C.nearC[c], 1);
    }
  }
  assert.ok(wide > 0);
  assert.equal(C.any_near, 1);
});

test('a wide cell takes the mean wet of the dry land beside it; the other cells keep their own', () => {
  const C = fixture();
  let changed = 0;
  for (let c = 0; c < NR; c++) {
    if (!C.wideC[c]) assert.equal(C.wetL[c], C.wetC[c]);
    else if (C.wetL[c] !== C.wetC[c]) changed++;
  }
  assert.ok(changed > 0);
});

test('the ten noise fields are the tags of the reference at their frequencies', () => {
  const C = fixture();
  for (const k of ['nF', 'nW', 'nR', 'nS', 'nP', 'nE', 'nD', 'nC', 'nM', 'nG']) {
    const v = simplex_at(C[k], 100, 200);
    assert.ok(v > -1 && v < 1);
  }
  assert.equal(C.nS.octaves, 1);
  assert.equal(C.nC.octaves, 1);
  assert.equal(C.nF.octaves, 2);
  assert.equal(C.nG.freq, C.tone.scale);
  assert.equal(C.nG.octaves, C.tone.octaves);
  assert.equal(C.nF.freq, 1 / 10);
});

test('the record is made again for a second seed, and back to the first it answers as before', () => {
  const C = ctx_new();
  land_ctx(1, C);
  const stairs = C.st_n;
  const forest = C.forestC.slice();
  const trails = C.tr_nl;
  land_ctx(2, C);
  assert.equal(C.seed, 2);
  land_ctx(1, C);
  assert.equal(C.st_n, stairs);
  assert.equal(C.tr_nl, trails);
  assert.deepEqual(C.forestC, forest);
});
