import test from 'node:test';
import assert from 'node:assert/strict';
import { graph_make, graph_build, graph_other, edge_slot, ring_dist_into } from './roads-graph.mjs';

const RW = 6;
const lists = (ls) => {
  const start = [];
  const count = [];
  const cells = [];
  for (const l of ls) {
    start.push(cells.length);
    count.push(l.length);
    cells.push(...l);
  }
  return [ls.length, Int32Array.from(start), Int32Array.from(count), Int32Array.from(cells)];
};

test('an edge is marked once, in the order of first appearance, and the keys come in that order', () => {
  const g = graph_make(RW * 4);
  graph_build(g, RW, ...lists([[7, 8, 9], [9, 8], [8, 14]]));
  assert.equal(g.ne, 3);
  assert.deepEqual([g.ea[0], g.eb[0], g.ea[1], g.eb[1], g.ea[2], g.eb[2]], [7, 8, 8, 9, 8, 14]);
  assert.deepEqual(Array.from(g.keys.subarray(0, g.nkeys)), [7, 8, 9, 14]);
  assert.deepEqual(Array.from(g.nbr.subarray(8 * 4, 8 * 4 + g.deg[8])), [7, 9, 14]);
  assert.equal(g.on[14], 1);
  assert.equal(g.on[0], 0);
});

test('graph_other answers the first neighbour that is not the one given', () => {
  const g = graph_make(RW * 4);
  graph_build(g, RW, ...lists([[7, 8, 9]]));
  assert.equal(graph_other(g, 8, 7), 9);
  assert.equal(graph_other(g, 8, 9), 7);
  assert.equal(graph_other(g, 7, 8), -1);
});

test('the slot of an edge is the same from either end and tells east from south', () => {
  assert.equal(edge_slot(7, 8), edge_slot(8, 7));
  assert.equal(edge_slot(7, 8), 14);
  assert.equal(edge_slot(7, 7 + RW), 15);
});

test('a graph is built again from nothing', () => {
  const g = graph_make(RW * 4);
  graph_build(g, RW, ...lists([[7, 8, 9]]));
  graph_build(g, RW, ...lists([[0, 1]]));
  assert.equal(g.ne, 1);
  assert.equal(g.on[8], 0);
  assert.equal(g.nkeys, 2);
});

test('ring_dist counts rings of cells from the trail, 999 where there is none', () => {
  const on = new Uint8Array(RW * 4);
  on[RW + 1] = 1;
  const d = new Int16Array(RW * 4), q = new Int32Array(RW * 4);
  ring_dist_into(d, q, on, RW, 4);
  assert.equal(d[RW + 1], 0);
  assert.equal(d[0], 1);
  assert.equal(d[RW * 3 + 5], 4);
  assert.equal(ring_dist_into(d, q, new Uint8Array(RW * 4), RW, 4)[3], 999);
});
