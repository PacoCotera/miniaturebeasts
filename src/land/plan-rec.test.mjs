// The plan's records (plan-rec.mjs): made once, with their tables at the sizes plan-k.mjs names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { plan_new, plan_work_new } from './plan-rec.mjs';
import { PN, ZW, ZH, SPOT_MAX, SPOT_CELLS, NODE_CAP } from './plan-k.mjs';

test('a plan record holds its tables', () => {
  const P = plan_new();
  assert.equal(P.cliff.length, PN);
  assert.equal(P.dent.constructor, Float32Array);
  assert.equal(P.zone.length, ZW * ZH);
  assert.equal(P.id.length, SPOT_MAX);
  assert.equal(P.c_k.length, SPOT_MAX * SPOT_CELLS);
  assert.equal(P.dest_kind, -1);
  assert.equal(P.cand, -1);
});

test('a work record holds the walk and its path tables', () => {
  const W = plan_work_new();
  assert.equal(W.par.length, NODE_CAP * PN);
  assert.equal(W.dm.length, PN);
  assert.equal(W.hc.n, 0);
});
