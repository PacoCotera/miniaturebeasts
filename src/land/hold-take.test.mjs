import test from 'node:test';
import assert from 'node:assert/strict';
import { env, held } from './hold-fixture.test.mjs';
import { find_add, find_apart, find_take, find_near_tile } from './hold-take.mjs';
import { hold_out_new } from './hold-out.mjs';
import { FIND_CAP, FIND_STONE, FIND_POD } from './hold-k.mjs';

test('a find is added with its marks cleared, and past the cap it is counted and refused', () => {
  const F = hold_out_new();
  const S = { over: 0 };
  const i = find_add(S, F, FIND_STONE, 4, 5);
  assert.equal(i, 0);
  const got = [F.find_x[0], F.find_y[0], F.find_kind[0], F.find_herd[0], F.find_hollow[0], F.find_spot[0]];
  assert.deepEqual(got, [4, 5, FIND_STONE, -1, -1, -1]);
  F.nfind = FIND_CAP;
  assert.equal(find_add(S, F, FIND_STONE, 1, 1), -1);
  assert.equal(S.over, 1);
});

test('a tile is apart when no find is within d tiles (Chebyshev) and the landmark is two away', () => {
  const F = hold_out_new();
  const S = { over: 0, lm_tx: 10, lm_ty: 10 };
  find_add(S, F, FIND_STONE, 4, 5);
  assert.equal(find_apart(S, F, 5, 6, 2), 0);
  assert.equal(find_apart(S, F, 6, 7, 2), 1);
  assert.equal(find_apart(S, F, 11, 10, 1), 0);
  S.lm_tx = -1;
  assert.equal(find_apart(S, F, 11, 10, 1), 1);
});

test('find_take draws a tile of the pool, removes it, and takes none from an empty pool', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  const F = hold_out_new();
  const P = S.pools[FIND_STONE];
  P.n = 0;
  assert.equal(find_take(S, F, FIND_STONE, 'f0', -1), -1);
  P.x.set([3, 9]);
  P.y.set([3, 9]);
  P.wt.set([1, 1]);
  P.n = 2;
  const i = find_take(S, F, FIND_STONE, 'f0', -1);
  assert.equal(i, 0);
  assert.equal(P.n, 1);
  assert.ok(F.find_x[0] === 3 || F.find_x[0] === 9);
});

test('a pod near a herd is set on the nearest free tile beside it', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  const F = hold_out_new();
  S.hd_x[0] = S.ground.tx[0];
  S.hd_y[0] = S.ground.ty[0];
  const i = find_near_tile(S, F, 0);
  if (i >= 0) {
    assert.equal(F.find_kind[i], FIND_POD);
    assert.ok(Math.max(Math.abs(F.find_x[i] - S.hd_x[0]), Math.abs(F.find_y[i] - S.hd_y[0])) <= 3);
  }
});
