// Unit tests of the gates (gates.mjs) on windows made by hand. Run: node --test src/land/gates.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_open_gates, land_gates_window } from './gates.mjs';
import { edge_of_step, port_offset } from './region-hash.mjs';
import { TV_GRASS, TV_THICKET, TV_PATH, TV_WATER, TV_DEEP, TV_CLIFF, TV_FORD } from './terrain-k.mjs';
import { GATE_DEPTH } from './gates-k.mjs';
import {
  X, Y, SEED, W, H, GX0, GY0, CW, CH, plain_ctx, cell_id, region_cell, gates_kit, window_of, at, fill_rect,
} from './gates-fixture.test.mjs';

const LINE_X = 40 * CW;   // the first tile of the cell (40, 50): the edge between it and (39, 50) runs along this line
const LINE_Y = 50 * CH;   // the first tile of (40, 50): the edge between it and (40, 49)
const OFF_EW = port_offset(SEED, 2, 2, edge_of_step(region_cell(39, 50), region_cell(40, 50)));
const OFF_NS = port_offset(SEED, 2, 2, edge_of_step(region_cell(40, 49), region_cell(40, 50)));

function run(C, t, ford = null) {
  const { K } = gates_kit();
  land_gates_window(K, t, GX0, GY0, ford);
  const gate = land_open_gates(C, K, X, Y);
  return { K, gate, t };
}

function count(a, v) {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (a[i] === v) n++;
  return n;
}

test('a window with ground that walks across every edge is left as it is', () => {
  const { gate, t } = run(plain_ctx(), window_of());
  assert.equal(count(t, TV_GRASS), W * H);
  assert.equal(count(gate, 1), 0);
});

test('a thicket wall across an east-west edge gets a gate 2 tiles wide at the port, as far in as the wall runs', () => {
  const t = window_of();
  fill_rect(t, LINE_X - 6, LINE_Y, LINE_X + 6, LINE_Y + CH, TV_THICKET);
  const { gate } = run(plain_ctx(), t);
  const row = LINE_Y + OFF_EW;
  for (let gx = LINE_X - 6; gx < LINE_X + 6; gx++) {
    for (let r = 0; r < 2; r++) {
      assert.equal(t[at(gx, row + r)], TV_GRASS, 'the gate tile ' + gx + ',' + (row + r));
      assert.equal(gate[at(gx, row + r)], 1);
    }
    assert.equal(t[at(gx, row - 1)], TV_THICKET);
    assert.equal(t[at(gx, row + 2)], TV_THICKET);
  }
  assert.equal(count(gate, 1), 24);
});

test('a thicket wall across a north-south edge gets its gate on the columns of the port', () => {
  const t = window_of();
  fill_rect(t, 40 * CW, LINE_Y - 5, 41 * CW, LINE_Y + 5, TV_THICKET);
  const { gate } = run(plain_ctx(), t);
  const col = 40 * CW + OFF_NS;
  for (let gy = LINE_Y - 5; gy < LINE_Y + 5; gy++) {
    assert.equal(t[at(col, gy)], TV_GRASS);
    assert.equal(t[at(col + 1, gy)], TV_GRASS);
    assert.equal(t[at(col + 2, gy)], TV_THICKET);
  }
  assert.equal(count(gate, 1), 20);
});

test('a gate runs at most GATE_DEPTH tiles into each cell', () => {
  const t = window_of();
  fill_rect(t, LINE_X - 20, LINE_Y, LINE_X + 20, LINE_Y + CH, TV_THICKET);
  const { gate } = run(plain_ctx(), t);
  assert.equal(count(gate, 1), 2 * 2 * GATE_DEPTH);
  assert.equal(t[at(LINE_X - GATE_DEPTH - 1, LINE_Y + OFF_EW)], TV_THICKET);
});

test('raised land and deep water are never cut; water becomes grass, or ford where a stream drew it', () => {
  const t = window_of();
  fill_rect(t, LINE_X - 4, LINE_Y, LINE_X + 4, LINE_Y + CH, TV_THICKET);
  const row = LINE_Y + OFF_EW;
  t[at(LINE_X - 1, row)] = TV_CLIFF;
  t[at(LINE_X, row)] = TV_DEEP;
  t[at(LINE_X + 1, row)] = TV_WATER;
  t[at(LINE_X + 2, row)] = TV_WATER;
  const ford = new Uint8Array(W * H);
  ford[at(LINE_X + 2, row)] = 1;
  run(plain_ctx(), t, ford);
  assert.equal(t[at(LINE_X - 1, row)], TV_CLIFF);
  assert.equal(t[at(LINE_X, row)], TV_DEEP);
  assert.equal(t[at(LINE_X + 1, row)], TV_GRASS);
  assert.equal(t[at(LINE_X + 2, row)], TV_FORD);
});

test('a trail across the edge makes the gate a path with a tile of grass each side', () => {
  const t = window_of();
  fill_rect(t, LINE_X - 3, LINE_Y, LINE_X + 3, LINE_Y + CH, TV_THICKET);
  run(plain_ctx([cell_id(39, 50), cell_id(40, 50)]), t);
  const row = LINE_Y + OFF_EW;
  for (let gx = LINE_X - 3; gx < LINE_X + 3; gx++) {
    assert.equal(t[at(gx, row)], TV_PATH);
    assert.equal(t[at(gx, row + 1)], TV_PATH);
    assert.equal(t[at(gx, row - 1)], TV_GRASS);
    assert.equal(t[at(gx, row + 2)], TV_GRASS);
  }
});

test('no gate is cut across wide water', () => {
  const t = window_of();
  fill_rect(t, LINE_X - 3, LINE_Y, LINE_X + 3, LINE_Y + CH, TV_THICKET);
  const C = plain_ctx();
  C.wideC[cell_id(39, 50)] = 1;
  const { gate } = run(C, t);
  assert.equal(count(gate, 1), 0);
  assert.equal(t[at(LINE_X, LINE_Y + OFF_EW)], TV_THICKET);
});

test('a window starts clear: the gate and gap records of an earlier window are cleared', () => {
  const { K } = gates_kit();
  K.gate.fill(1);
  K.gaps.fill(1);
  land_gates_window(K, window_of(), GX0, GY0, null);
  const gate = land_open_gates(plain_ctx(), K, X, Y);
  assert.equal(gate, K.gate);
  assert.equal(count(K.gate, 1), 0);
  assert.equal(count(K.gaps, 1), 0);
});
