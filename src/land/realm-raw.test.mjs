import test from 'node:test';
import assert from 'node:assert/strict';
import { land_raw_new, land_raw } from './realm-raw.mjs';

// The expected values were printed once from the reference's rawRealm(1) (f901589): the FNV of each array's 32-bit words, and its cells
// 0, 4050 and 7999.
const DOUBLES = {
  E: [2857445331, 0.7, 0.5094901694253015, 0.4725968956397701],
  Ee: [3259064783, 0.7452367493302718, 0.5212782511591454, 0.4910036637337649],
  M: [2929756893, 0.8375, 0.5648645997485274, 0.2695894277938695],
  T: [1302797879, 0.475, 0.7358065321697956, 0.273778468259156],
  F: [2221835548, 0.685625, 0.6114571631738546, 0.21446714259027277],
  K: [1042087944, 1, 0.47366461434326723, 0.29661219183257165],
  Z: [218918060, 0.7, 0.5094901694253015, 0.4725968956397701],
  acc: [1746641800, 1.2375, 6.495756162604055, 0.6695894277938695],
};

function fnv(a) {
  const u = new Uint32Array(Float64Array.from(a).buffer);
  let h = 2166136261;
  for (const v of u) h = Math.imul(h ^ v, 16777619);
  return h >>> 0;
}

test('the raw realm of seed 1 equals rawRealm(1)', () => {
  const r = land_raw_new();
  land_raw(r, 1);
  assert.equal(r.seed, 1);
  for (const [k, [sum, a, b, c]] of Object.entries(DOUBLES)) {
    assert.equal(fnv(r[k]), sum, k);
    assert.deepEqual([r[k][0], r[k][4050], r[k][7999]], [a, b, c], k);
  }
  assert.deepEqual([r.down[4050], r.down[4051], r.down[100]], [4130, 4131, 180]);
});

test('the rim drains off the realm and every other drain goes to a lower filled cell', () => {
  const r = land_raw_new();
  land_raw(r, 1);
  for (let c = 0; c < 8000; c++) {
    const x = c % 80;
    const y = (c / 80) | 0;
    if (x === 0 || y === 0 || x === 79 || y === 99) assert.equal(r.down[c], -1);
    else if (r.down[c] >= 0) assert.ok(r.Z[r.down[c]] < r.Z[c]);
  }
});
