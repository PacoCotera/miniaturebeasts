import test from 'node:test';
import assert from 'node:assert/strict';
import { land_cuts } from './features-cuts.mjs';
import { land_features } from './features.mjs';
import { DK_PASS, HEART_POST_YARD } from './features-k.mjs';
import { realm, rect, at } from './features-fixture.test.mjs';

// A raised block from (3, 6) to (15, 13), every cell 400 over the raise line, with a saddle at (9, 9): higher to the west and east, lower north and south.
function ridge() {
  const J = realm();
  rect(J.level, 3, 6, 15, 13, 1);
  rect(J.E, 3, 6, 15, 13, 400);
  J.E[at(9, 9)] = 500;
  J.E[at(8, 9)] = 600;
  J.E[at(10, 9)] = 600;
  return J;
}

function run(J) {
  return land_features({ ...J, cuts: land_cuts(J) });
}

test('the raised cells well over the raise line make one range with its box and span', () => {
  const F = run(ridge());
  assert.equal(F.nranges, 1);
  assert.equal(F.rg_count[0], 13 * 8);
  assert.deepEqual(Array.from(F.rg_box.subarray(0, 4)), [3, 6, 15, 13]);
  assert.equal(F.rg_span[0], 13);
  assert.equal(F.rid[at(9, 9)], 0);
  assert.equal(F.rid[at(2, 9)], -1);
  const crest = Array.from(F.rg_crest.subarray(F.rg_crest_start[0], F.rg_crest_start[0] + F.rg_crest_count[0]));
  assert.ok(crest.includes(at(8, 9)));
});

test('a range under RANGE_MIN cells is not a range', () => {
  const J = realm();
  rect(J.level, 3, 6, 5, 8, 1);
  rect(J.E, 3, 6, 5, 8, 400);
  const F = run(J);
  assert.equal(F.nranges, 0);
  assert.equal(F.rid[at(4, 7)], -3);
});

test('a saddle with range on both sides across it is a pass, and its range lists it', () => {
  const F = run(ridge());
  assert.equal(F.ncand, 1);
  assert.equal(F.npasses, 1);
  assert.equal(F.ps_c[0], at(9, 9));
  assert.deepEqual(Array.from(F.ps_ranges.subarray(F.ps_rstart[0], F.ps_rstart[0] + F.ps_rcount[0])), [0]);
  assert.equal(F.rg_pass_count[0], 1);
  assert.equal(F.rg_passes[F.rg_pass_start[0]], 0);
  assert.equal(F.stats.passCands, 1);
  assert.equal(F.stats.passCandsDivide, 1);
  assert.equal(F.stats.passCandsValley2, 0);
});

test('the pass is a destination that asks for a post yard', () => {
  const F = run(ridge());
  assert.equal(F.ds_kind[0], DK_PASS);
  assert.equal(F.ds_c[0], at(9, 9));
  assert.equal(F.ds_heart[0], HEART_POST_YARD);
});

test('no pass where the ground is flat', () => {
  const J = ridge();
  J.E[at(9, 9)] = 400;
  J.E[at(8, 9)] = 400;
  J.E[at(10, 9)] = 400;
  assert.equal(run(J).npasses, 0);
});
