import test from 'node:test';
import assert from 'node:assert/strict';
import { env, held } from './hold-fixture.test.mjs';
import { cell_tt, cell_walks, cell_near, cell_near_terrain, cell_list_new } from './hold-cell.mjs';
import { CW, CH } from './levels-k.mjs';
import { TV_THICKET } from './terrain-k.mjs';
import { WALK_TERRAIN, SOLID_TERRAIN } from './hold-k.mjs';

test('beyond the area the terrain is thicket, and a tile walks when its terrain does', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  assert.equal(cell_tt(S, -1, 3), TV_THICKET);
  assert.equal(cell_tt(S, S.w, 0), TV_THICKET);
  for (let y = 1; y <= CH; y += 7) {
    for (let x = 1; x <= CW; x += 7) {
      const t = cell_tt(S, x, y);
      if (WALK_TERRAIN[t] === 1) assert.equal(cell_walks(S, x, y), 1);
      if (SOLID_TERRAIN[t] === 1 && WALK_TERRAIN[t] === 0) assert.equal(cell_walks(S, x, y), 0);
    }
  }
});

test('the props are sorted into the lists, and their tiles are taken', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  assert.equal(S.pics.n <= S.props.n, true);
  for (let i = 0; i < S.trees.n; i++) {
    const x = S.trees.x[i];
    const y = S.trees.y[i];
    if (x >= 0 && y >= 0 && x < S.w && y < S.h) assert.equal(S.occ[y * S.w + x], 1);
  }
});

test('cell_near counts the entries within a Chebyshev radius, and cell_near_terrain finds a terrain in it', () => {
  const L = cell_list_new(4);
  L.x.set([5, 6, 9]);
  L.y.set([5, 7, 5]);
  L.n = 3;
  assert.equal(cell_near(L, 5, 5, 1), 1);
  assert.equal(cell_near(L, 6, 6, 1), 2);
  assert.equal(cell_near(L, 6, 6, 3), 3);
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  const mask = new Uint8Array(32).fill(1);
  assert.equal(cell_near_terrain(S, 4, 4, 0, mask), 1);
});
