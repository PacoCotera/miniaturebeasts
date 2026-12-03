import test from 'node:test';
import assert from 'node:assert/strict';
import { land_lm_work_new, land_lm_place } from './landmarks-place.mjs';
import { LM_PLACED_CAP, LM_NAME_WORDS } from './landmarks-k.mjs';
import { ring_dist_into } from './roads-graph.mjs';
import { RW, RH, NR } from './realm-k.mjs';
import { land_fixture } from './landmarks-fixture.test.mjs';

function trail_distance(C) {
  return ring_dist_into(new Int16Array(NR), new Int32Array(NR), C.W.R.g.on, RW, RH);
}

test('a region\'s landmarks come named, by row then column, inside the work\'s room', () => {
  const { C, D } = land_fixture();
  const P = land_lm_work_new();
  const d0 = trail_distance(C);
  for (const G of C.W.regions.slice(0, 6)) {
    land_lm_place(C, D, P, G, d0);
    assert.ok(P.n <= LM_PLACED_CAP);
    assert.equal(P.over, 0);
    for (let j = 0; j < P.mn; j++) {
      const i = P.mine[j];
      assert.equal(P.ax[i], G.ax);
      assert.equal(P.ay[i], G.ay);
      assert.ok(P.name[i] >= 0 && P.name[i] < LM_NAME_WORDS[P.kind[i]].length);
      if (j > 0) assert.ok(P.Y[i] > P.Y[P.mine[j - 1]] || (P.Y[i] === P.Y[P.mine[j - 1]] && P.X[i] > P.X[P.mine[j - 1]]));
    }
  }
});

test('no name stands twice in a region for a kind', () => {
  const { C, D } = land_fixture();
  const P = land_lm_work_new();
  const d0 = trail_distance(C);
  land_lm_place(C, D, P, C.W.regions[12], d0);
  const seen = new Set();
  for (let j = 0; j < P.mn; j++) {
    const i = P.mine[j];
    const key = P.kind[i] * 100 + P.name[i];
    assert.ok(!seen.has(key));
    seen.add(key);
  }
});
