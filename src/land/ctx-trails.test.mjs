import test from 'node:test';
import assert from 'node:assert/strict';
import { land_edge_idx, land_port_off, land_port_tiles } from './ctx-trails.mjs';
import { RW, NR } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { fixture } from './ctx-fixture.test.mjs';

test('an edge has one index from either side: 2 * the left or upper cell, + 1 for a south edge', () => {
  assert.equal(land_edge_idx(3, 4, 4, 4), 2 * (4 * RW + 3));
  assert.equal(land_edge_idx(4, 4, 3, 4), 2 * (4 * RW + 3));
  assert.equal(land_edge_idx(3, 4, 3, 5), 2 * (4 * RW + 3) + 1);
  assert.equal(land_edge_idx(3, 5, 3, 4), 2 * (4 * RW + 3) + 1);
});

test('the lists through a cell point back to it, in the order the lists run', () => {
  const C = fixture();
  assert.ok(C.tr_nl > 100);
  assert.equal(C.tr_by_start[0], 0);
  assert.equal(C.tr_by_start[NR], C.tr_start[C.tr_nl - 1] + C.tr_count[C.tr_nl - 1]);
  let seen = 0;
  for (let c = 0; c < NR; c++) {
    let last = -1;
    for (let j = C.tr_by_start[c]; j < C.tr_by_start[c + 1]; j++) {
      const t = C.tr_by_t[j];
      assert.equal(C.tr_cells[C.tr_start[t] + C.tr_by_k[j]], c);
      assert.ok(t >= last);
      last = t;
      seen++;
    }
  }
  assert.equal(seen, C.tr_by_start[NR]);
});

test('a bridge\'s banks are marked, and the far bank takes the near bank\'s port offset', () => {
  const C = fixture();
  assert.ok(C.tr_nb > 0);
  for (let b = 0; b < C.tr_nb; b++) {
    const a = C.tr_br_a[b];
    const z = C.tr_br_b[b];
    const first = C.tr_br_cells[b * 2];
    const last = C.tr_br_cells[b * 2 + C.tr_br_n[b] - 1];
    const e0 = land_edge_idx(a % RW, (a / RW) | 0, first % RW, (first / RW) | 0);
    const e1 = land_edge_idx(last % RW, (last / RW) | 0, z % RW, (z / RW) | 0);
    assert.equal(C.tr_bk[e0], 1);
    assert.equal(C.tr_bk[e1], 1);
    assert.equal(C.tr_bb_br[e0], b);
    assert.equal(C.tr_bb_end[e1], 1);
    assert.ok(C.tr_bp[e1] >= 6);
    const off = land_port_off(C, last % RW, (last / RW) | 0, z % RW, (z / RW) | 0);
    assert.equal(off, C.tr_bp[e1]);
  }
});

test('the port of an edge is the same from both sides, and its two tiles lie either side of the edge', () => {
  const C = fixture();
  const a = new Int32Array(4);
  const b = new Int32Array(4);
  assert.equal(land_port_off(C, 10, 10, 11, 10), land_port_off(C, 11, 10, 10, 10));
  land_port_tiles(C, 10, 10, 11, 10, 0, a);
  assert.equal(a[0], 11 * CW - 1);
  assert.equal(a[2], 11 * CW);
  assert.equal(a[1], a[3]);
  land_port_tiles(C, 11, 10, 10, 10, 0, b);
  assert.deepEqual([b[0], b[2]], [a[2], a[0]]);
  land_port_tiles(C, 10, 10, 10, 11, 2, a);
  assert.equal(a[1], 11 * CH - 1);
  assert.equal(a[3], 11 * CH);
  assert.equal(a[0], 10 * CW + land_port_off(C, 10, 10, 10, 11) + 2);
});
