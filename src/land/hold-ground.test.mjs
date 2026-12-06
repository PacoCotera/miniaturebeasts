import test from 'node:test';
import assert from 'node:assert/strict';
import { env, held } from './hold-fixture.test.mjs';
import { ground_free, near_reed, pool_add, pool_remove_at_xy, pools_new, ground_new, bare_new } from './hold-ground.mjs';
import { CW, CH } from './levels-k.mjs';
import { CELL_TILES, FIND_KINDS, FIND_FRUIT } from './hold-k.mjs';

test('the records are made to the size of a cell', () => {
  const g = ground_new();
  assert.equal(g.main.length, CELL_TILES);
  assert.equal(pools_new().length, FIND_KINDS);
  assert.equal(bare_new().x.length, CELL_TILES);
});

test('the main ground is the free tiles in reading order, and ground_free agrees with its list', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  const g = S.ground;
  assert.ok(g.tn > 0);
  assert.equal(S.grounds >= 1, true);
  let free = 0;
  for (let y = 1; y <= CH; y++) for (let x = 1; x <= CW; x++) free += ground_free(S, x, y);
  assert.equal(free, g.tn);
  for (let i = 1; i < g.tn; i++) assert.ok(g.ty[i] > g.ty[i - 1] || (g.ty[i] === g.ty[i - 1] && g.tx[i] > g.tx[i - 1]));
  assert.equal(ground_free(S, 0, 1), 0);
  assert.equal(ground_free(S, CW + 1, 1), 0);
});

test('a pool takes entries up to its cap, counting what is past it, and drops every entry at a tile', () => {
  const E = env();
  const S = E.S;
  const over = S.over;
  const P = S.pools[FIND_FRUIT];
  P.n = 0;
  pool_add(S, FIND_FRUIT, 3, 4, 1);
  pool_add(S, FIND_FRUIT, 3, 4, 0.5);
  pool_add(S, FIND_FRUIT, 5, 6, 1);
  assert.equal(P.n, 3);
  pool_remove_at_xy(P, 3, 4);
  assert.equal(P.n, 1);
  assert.equal(P.x[0], 5);
  assert.equal(S.over, over);
});

test('near_reed is true within a tile of a bank and false far from them', () => {
  const S = { reeds: { n: 1, x: Int32Array.of(10), y: Int32Array.of(10), w: Int32Array.of(3), h: Int32Array.of(3) } };
  assert.equal(near_reed(S, 9, 9), true);
  assert.equal(near_reed(S, 13, 13), true);
  assert.equal(near_reed(S, 14, 14), false);
});
