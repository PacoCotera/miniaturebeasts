import test from 'node:test';
import assert from 'node:assert/strict';
import { make_network } from './roads-net.mjs';
import { make_wander, make_side } from './roads-fields.mjs';
import { make_bridges } from './roads-bridges.mjs';
import { make_hubs } from './roads-hubs.mjs';
import { LK_TREE, LK_LOOP } from './roads-k.mjs';
import { record, fixture, probe_pred } from './roads-fixture.test.mjs';

function net_of(probes) {
  const R = record(fixture(), probes);
  make_wander(R);
  make_side(R);
  make_bridges(R);
  make_hubs(R);
  make_network(R);
  return R;
}

function path_of(R, i) {
  return Array.from(R.ls_cells.subarray(R.ls_start[i], R.ls_start[i] + R.ls_count[i]));
}

// The first edge of the paths between two meadow cells of one level: one the probe is asked about.
function open_edge(R) {
  for (let i = 0; i < R.nlists; i++) {
    const p = path_of(R, i);
    for (let j = 1; j < p.length; j++) {
      const meadow = R.land[p[j]] === 0 && R.land[p[j - 1]] === 0;
      if (meadow && R.level[p[j]] === R.level[p[j - 1]]) return [p[j - 1], p[j]];
    }
  }
  return null;
}

test('the tree joins every hub, one path a pair, from a hub to a hub', () => {
  const R = net_of({ edge_fn: null, edge_rec: null, bank_fn: null, bank_rec: null });
  assert.ok(R.nh >= 4);
  assert.equal(R.ntree, R.nh - 1);
  const hubs = new Set(Array.from(R.h_c.subarray(0, R.nh)));
  for (let i = 0; i < R.ntree; i++) {
    const p = path_of(R, i);
    assert.equal(R.ls_kind[i], LK_TREE);
    assert.ok(hubs.has(p[0]) && hubs.has(p[p.length - 1]));
    for (let j = 1; j < p.length; j++) assert.equal(Math.abs(p[j] - p[j - 1]) === 1 || Math.abs(p[j] - p[j - 1]) === 16, true);
  }
  assert.equal(R.nlists, R.ntree + R.nloops);
  for (let i = R.ntree; i < R.nlists; i++) assert.equal(R.ls_kind[i], LK_LOOP);
});

test('the only way across the river is the bridge', () => {
  const R = net_of({ edge_fn: null, edge_rec: null, bank_fn: null, bank_rec: null });
  let across = 0;
  for (let i = 0; i < R.nlists; i++) {
    const p = path_of(R, i);
    if (p.some((c) => c % 16 === 7) && p.some((c) => c % 16 === 8)) across++;
  }
  assert.ok(across >= 1);
  assert.equal(R.stats.edgeRounds, 0);
});

test('a crossing the edge probe refuses is closed and the network is made again without it', () => {
  const free = net_of({ edge_fn: null, edge_rec: null, bank_fn: null, bank_rec: null });
  const first = open_edge(free);
  const a = first[0] < first[1] ? first[0] : first[1];
  const b = first[0] < first[1] ? first[1] : first[0];
  const rec = { asked: 0, pred: (x, y) => !(x === a && y === b) };
  const R = net_of({ edge_fn: probe_pred, edge_rec: rec, bank_fn: null, bank_rec: null });
  assert.ok(R.stats.edgeRounds >= 1);
  assert.equal(R.stats.edgesBlocked, 1);
  assert.equal(R.stats.probedNet, R.nprobed);
  for (let i = 0; i < R.nlists; i++) {
    const p = path_of(R, i);
    for (let j = 1; j < p.length; j++) assert.equal(Math.min(p[j], p[j - 1]) === a && Math.max(p[j], p[j - 1]) === b, false);
  }
});
