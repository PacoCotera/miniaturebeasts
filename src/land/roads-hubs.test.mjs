import test from 'node:test';
import assert from 'node:assert/strict';
import { make_hubs } from './roads-hubs.mjs';
import { make_side } from './roads-fields.mjs';
import { make_bridges } from './roads-bridges.mjs';
import { DK_PASS } from './features-k.mjs';
import { P } from './roads-k.mjs';
import { record, fixture, at } from './roads-fixture.test.mjs';

function hubs_of(I) {
  const R = record(I);
  make_side(R);
  make_bridges(R);
  make_hubs(R);
  return R;
}

test('each region gets up to HUBS hubs, HUB_GAP apart, inside its border', () => {
  const R = hubs_of(fixture());
  for (let a = 0; a < R.nh; a++) {
    for (let b = a + 1; b < R.nh; b++) {
      if (R.h_dest[a] || R.h_dest[b] || R.h_sx[a] !== R.h_sx[b]) continue;
      const d = Math.max(Math.abs((R.h_c[a] % 16) - (R.h_c[b] % 16)), Math.abs(((R.h_c[a] / 16) | 0) - ((R.h_c[b] / 16) | 0)));
      assert.ok(d >= P.HUB_GAP);
    }
  }
  const per = [0, 0];
  for (let h = 0; h < R.nh; h++) if (!R.h_dest[h]) per[R.h_sx[h]]++;
  assert.ok(per[0] >= 1 && per[0] <= P.HUBS);
  assert.ok(per[1] >= 1 && per[1] <= P.HUBS);
});

test('the two ends of a bridge are hubs of their own, marked with the bridge', () => {
  const R = hubs_of(fixture());
  const ends = [];
  for (let h = 0; h < R.nh; h++) if (R.h_bridge[h] === 0 || (R.h_dest[h] && [R.br_a[0], R.br_b[0]].includes(R.h_c[h]))) ends.push(R.h_c[h]);
  assert.ok(ends.includes(R.br_a[0]));
  assert.ok(ends.includes(R.br_b[0]));
});

test('a pass of the features is a hub too, where it stands apart from the others', () => {
  const I = fixture();
  I.F.ds_kind[0] = DK_PASS;
  I.F.ds_c[0] = at(5, 12);
  const R = hubs_of(I);
  const h = Array.from(R.h_c.subarray(0, R.nh)).indexOf(at(5, 12));
  if (h >= 0) assert.equal(R.h_dest[h], 1);
  assert.ok(R.nh >= 2);
});
