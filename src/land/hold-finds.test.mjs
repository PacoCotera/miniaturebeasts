import test from 'node:test';
import assert from 'node:assert/strict';
import { env, held } from './hold-fixture.test.mjs';
import { find_count } from './hold-finds.mjs';
import { CW, CH } from './levels-k.mjs';
import { FIND_MIN, FIND_MAX, FIND_KINDS, FIND_CAP } from './hold-k.mjs';

test('the count of finds is between the least and the most, and no more than a tile in eight', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  for (const supply of [0, 260, 5000]) {
    const n = find_count(S, supply);
    assert.ok(n <= FIND_MAX);
    assert.ok(n >= FIND_MIN);
  }
  const tn = S.ground.tn;
  S.ground.tn = 8;
  assert.equal(find_count(S, 5000), FIND_MIN);
  S.ground.tn = tn;
});

test('a held cell has finds of known kinds on free tiles of its ground, apart from each other', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  const F = S.F;
  assert.ok(F.nfind > 0 && F.nfind <= FIND_CAP);
  for (let i = 0; i < F.nfind; i++) {
    assert.ok(F.find_kind[i] < FIND_KINDS);
    assert.ok(F.find_x[i] >= 1 && F.find_x[i] <= CW && F.find_y[i] >= 1 && F.find_y[i] <= CH);
    for (let j = 0; j < i; j++) assert.ok(F.find_x[i] !== F.find_x[j] || F.find_y[i] !== F.find_y[j]);
  }
  assert.equal(S.over, 0);
});
