import test from 'node:test';
import assert from 'node:assert/strict';
import { spot_of, reach_add, reach_start, fill_holes } from './roads-holes.mjs';
import { make_side } from './roads-fields.mjs';
import { copy_dests } from './roads-dest.mjs';
import { HEART_OVERHANG, HEART_BED, HEART_HERD } from './features-k.mjs';
import { DK_REACH, P } from './roads-k.mjs';
import { record, fixture, at } from './roads-fixture.test.mjs';

test('a meadow cell beside a pond is a pond edge, a cell under a south face an overhang', () => {
  const I = fixture();
  I.land[at(12, 9)] = 1;
  const R = record(I);
  spot_of(R, at(12, 10));
  assert.equal(R.sp_sc, 50);
  assert.equal(R.sp_heart, HEART_HERD);
  spot_of(R, at(3, 8));
  assert.equal(R.sp_sc, 38);
  assert.equal(R.sp_heart, HEART_OVERHANG);
});

test('plain meadow scores 10, a hollow 36 and a lone tree on a rise 30; beside water adds 3', () => {
  const I = fixture();
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) I.e[at(12 + dx, 14 + dy)] = 50;
  I.land[at(11, 5)] = 3;
  for (let y = 4; y <= 6; y++) for (let x = 10; x <= 12; x++) I.level[at(x, y)] = 1;
  const R = record(I);
  make_side(R);
  spot_of(R, at(11, 11));
  assert.equal(R.sp_sc, 10);
  spot_of(R, at(12, 14));
  assert.equal(R.sp_sc, 36);
  assert.equal(R.sp_heart, HEART_BED);
  spot_of(R, at(11, 5));
  assert.equal(R.sp_sc, 30);
  spot_of(R, at(9, 11));
  assert.equal(R.sp_sc, 13);
});

test('the walk from a destination counts places, one level, stairs only where a stair stands', () => {
  const R = record();
  reach_start(R);
  R.one[0] = at(5, 12);
  reach_add(R, R.one, 1);
  assert.equal(R.reach[at(5, 12)], 0);
  assert.equal(R.reach[at(5, 14)], 2);
  assert.equal(R.reach[at(3, 6)], 8);
  R.one[0] = at(3, 9);
  reach_add(R, R.one, 1);
  assert.equal(R.reach[at(3, 8)], 1);
  assert.equal(R.reach[at(3, 6)], 3);
  const B = fixture();
  B.stair[at(3, 8)] = 0;
  const N = record(B);
  reach_start(N);
  N.one[0] = at(5, 12);
  reach_add(N, N.one, 1);
  assert.equal(N.reach[at(3, 6)], -1);
});

test('a hole farther than REACH_FILL from every destination gets a destination of its own', () => {
  const I = fixture();
  I.F.ds_c[0] = at(2, 14);
  I.F.ds_c[1] = at(2, 15);
  I.F.ds_c[2] = at(3, 15);
  const R = record(I);
  copy_dests(R);
  reach_start(R);
  fill_holes(R);
  assert.ok(R.stats.holesFilled >= 1);
  assert.equal(R.d_kind[R.nd - 1], DK_REACH);
  for (let i = 0; i < R.nplaces; i++) assert.ok(R.reach[R.places[i]] <= P.REACH_FILL);
});
