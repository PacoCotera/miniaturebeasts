import test from 'node:test';
import assert from 'node:assert/strict';
import { land_roads } from './roads.mjs';
import { ring_dist_into, graph_make, graph_build } from './roads-graph.mjs';
import { LK_BRIDGE, LK_TREE, DK_BRIDGE, P } from './roads-k.mjs';
import { fixture, no_probes, run, probe_pred, NR } from './roads-fixture.test.mjs';

test('the realm is one trail network: a tree over the hubs, a bridge over the river, branches to every destination', () => {
  const R = run();
  assert.equal(R.over, 0);
  assert.equal(R.heap.refused, 0);
  assert.equal(R.nbridges, 1);
  assert.equal(R.stats.hubs, R.nh);
  assert.equal(R.ls_kind[0], LK_TREE);
  let bridge = -1;
  for (let i = 0; i < R.nlists; i++) if (R.ls_kind[i] === LK_BRIDGE) bridge = i;
  assert.equal(R.ls_count[bridge], 4);
  assert.equal(R.ls_cells[R.ls_start[bridge] + 1], R.br_cells[0]);
  let bridge_dest = 0;
  for (let d = 0; d < R.nd; d++) if (R.d_kind[d] === DK_BRIDGE) bridge_dest++;
  assert.equal(bridge_dest, 1);
});

test('every walkable place is within REACH_FILL places of a destination on its own side of the river', () => {
  const R = run();
  const d0 = ring_dist_into(new Int16Array(NR), new Int32Array(NR), R.g.on, 16, 20);
  assert.equal(d0.length, NR);
  assert.equal(R.g.on[R.br_cells[0]], 1);
  for (let i = 0; i < R.nplaces; i++) assert.ok(R.reach[R.places[i]] <= P.REACH_FILL);
});

test('the ends and forks are the graph\'s cells of one neighbour and of three or more, in order', () => {
  const R = run();
  const g = graph_build(graph_make(NR), 16, R.nlists, R.ls_start, R.ls_count, R.ls_cells);
  const ends = [];
  const forks = [];
  for (let i = 0; i < g.nkeys; i++) {
    if (g.deg[g.keys[i]] === 1) ends.push(g.keys[i]);
    if (g.deg[g.keys[i]] >= 3) forks.push(g.keys[i]);
  }
  assert.deepEqual(Array.from(R.ends.subarray(0, R.nends)), ends);
  assert.deepEqual(Array.from(R.forks.subarray(0, R.nforks)), forks);
  assert.ok(ends.length >= 2);
});

test('the same realm gives the same network, and the edge probe is asked only about edges a trail uses', () => {
  const a = run();
  const b = run();
  assert.deepEqual(Array.from(a.ls_cells.subarray(0, a.ncells)), Array.from(b.ls_cells.subarray(0, b.ncells)));
  const rec = { asked: 0, pred: () => true };
  const c = land_roads(fixture(), { edge_fn: probe_pred, edge_rec: rec, bank_fn: probe_pred, bank_rec: rec });
  assert.deepEqual(Array.from(c.ls_cells.subarray(0, c.ncells)), Array.from(a.ls_cells.subarray(0, a.ncells)));
  assert.ok(rec.asked > 0);
  assert.ok(c.stats.edgesProbed <= c.nprobed);
  assert.ok(c.nprobed < rec.asked);
  assert.equal(no_probes().edge_fn, null);
});
