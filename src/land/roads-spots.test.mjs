import test from 'node:test';
import assert from 'node:assert/strict';
import { spots_start, make_spots } from './roads-spots.mjs';
import { list_add } from './roads-lists.mjs';
import { make_side } from './roads-fields.mjs';
import { copy_dests } from './roads-dest.mjs';
import { reach_start } from './roads-holes.mjs';
import { LK_TREE, DK_REACH, DK_SHORE, SP_POND, FK_MARSH, P } from './roads-k.mjs';
import { record, fixture, at } from './roads-fixture.test.mjs';

function trail_run(I, x0, x1, y) {
  const R = record(I);
  make_side(R);
  copy_dests(R);
  const cells = [];
  for (let x = x0; x <= x1; x++) cells.push(at(x, y));
  list_add(R, Int32Array.from(cells), cells.length, false, LK_TREE);
  for (const c of cells) R.on_arr[c] = 1;
  reach_start(R);
  spots_start(R);
  return R;
}

test('a stretch of the trail with no destination beside it gets a spot of the land\'s own at its middle', () => {
  const I = fixture();
  I.F.ds_c[0] = at(2, 17);
  I.F.ds_c[1] = at(3, 17);
  I.F.ds_c[2] = at(4, 17);
  const R = trail_run(I, 9, 14, 3);
  const before = R.nd;
  make_spots(R);
  assert.equal(R.stats.trailSpots, 0);
  assert.equal(R.nd, before);
  const L = trail_run(I, 1, 6, 9);
  make_spots(L);
  assert.equal(L.stats.trailSpots, 0);
});

test('a longer stretch gets a destination along it, one cell off the trail or on it', () => {
  const I = fixture();
  I.F.ds_c[0] = at(2, 17);
  I.F.ds_c[1] = at(3, 17);
  I.F.ds_c[2] = at(4, 17);
  const R = trail_run(I, 9, 14, 3);
  const cells = [];
  for (let y = 4; y <= 12; y++) cells.push(at(14, y));
  list_add(R, Int32Array.from([at(14, 3), ...cells]), cells.length + 1, false, LK_TREE);
  make_spots(R);
  assert.ok(R.stats.trailSpots >= 1);
  const d = R.nd - 1;
  assert.equal(R.d_along[d], 1);
  assert.ok(R.d_kind[d] === DK_REACH || R.d_kind[d] >= DK_SHORE);
  assert.ok(Math.abs((R.d_c[d] % 16) - 14) <= 6);
});

test('a pond edge on the stretch is the spot, tied to the marsh', () => {
  const I = fixture();
  I.F.ds_c[0] = at(2, 17);
  I.F.ds_c[1] = at(3, 17);
  I.F.ds_c[2] = at(4, 17);
  I.land[at(12, 4)] = 1;
  const R = trail_run(I, 9, 14, 3);
  const cells = [];
  for (let y = 4; y <= 12; y++) cells.push(at(14, y));
  list_add(R, Int32Array.from([at(14, 3), ...cells]), cells.length + 1, false, LK_TREE);
  for (const c of cells) R.on_arr[c] = 1;
  make_spots(R);
  let pond = -1;
  for (let d = 0; d < R.nd; d++) if (R.d_spot[d] === SP_POND) pond = d;
  assert.ok(pond >= 0);
  assert.equal(R.d_kind[pond], DK_SHORE);
  assert.equal(R.d_fk[pond], FK_MARSH);
  assert.ok(P.TRAIL_RUN > 0);
});
