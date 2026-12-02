import test from 'node:test';
import assert from 'node:assert/strict';
import { make_bridges } from './roads-bridges.mjs';
import { record, fixture, at, probe_pred } from './roads-fixture.test.mjs';

test('a river two cells wide with no way round is bridged straight, east to west', () => {
  const R = record();
  make_bridges(R);
  assert.equal(R.nbridges, 1);
  assert.equal(R.br_n[0], 2);
  assert.equal(R.br_axis[0], 1);
  const y = (R.br_cells[0] / 16) | 0;
  assert.deepEqual([R.br_a[0], R.br_cells[0], R.br_cells[1], R.br_b[0]], [at(6, y), at(7, y), at(8, y), at(9, y)]);
  assert.equal(R.baxis[at(7, y)], 1);
  assert.equal(R.baxis[at(7, y + 1)], 0);
  assert.equal(R.br_around[0], 9999);
  assert.equal(R.stats.bridges, 1);
});

test('a river with a land bridge beside the span has no bridge near it, where the way round is short', () => {
  const I = fixture();
  for (let x = 7; x <= 8; x++) {
    I.land[at(x, 10)] = 0;
    I.walk[at(x, 10)] = 1;
    I.comp[at(x, 10)] = 1;
  }
  const R = record(I);
  make_bridges(R);
  assert.equal(R.nbridges, 1);
  const y = (R.br_cells[0] / 16) | 0;
  assert.ok(Math.abs(y - 10) * 2 + 2 >= 12 - 1, 'row ' + y);
  assert.ok(R.br_around[0] < 9999);
});

test('a bridge the bank probe refuses is counted and the next candidate is tried', () => {
  const first = record();
  make_bridges(first);
  const refused = first.br_a[0];
  const rec = { asked: 0, pred: (a) => a !== refused };
  const probes = { edge_fn: null, edge_rec: null, bank_fn: probe_pred, bank_rec: rec };
  const R = record(fixture(), probes);
  make_bridges(R);
  assert.equal(R.nbridges, 1);
  assert.equal(R.stats.bridgesMoved, 1);
  assert.notEqual(R.br_a[0], refused);
});

test('a probe that refuses everything leaves no bridge and counts each refusal', () => {
  const rec = { asked: 0, pred: () => false };
  const R = record(fixture(), { edge_fn: null, edge_rec: null, bank_fn: probe_pred, bank_rec: rec });
  make_bridges(R);
  assert.equal(R.nbridges, 0);
  assert.equal(R.stats.bridgesMoved, rec.asked);
});
