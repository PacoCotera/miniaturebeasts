import test from 'node:test';
import assert from 'node:assert/strict';
import { land_flow_width, land_falls_site } from './streams.mjs';
import { PORT_NONE } from './ctx-k.mjs';
import { NR } from './realm-k.mjs';
import { CW } from './levels-k.mjs';
import { fixture } from './ctx-fixture.test.mjs';

test('the flow terciles are in order and every width is 2, 3 or 4', () => {
  const C = fixture();
  assert.ok(C.fc_t1 > 0 && C.fc_t1 <= C.fc_t2);
  for (let c = 0; c < NR; c += 17) assert.ok([2, 3, 4].includes(land_flow_width(C, c)));
  assert.equal(C.fc_over, 0);
});

test('the pieces of a cell are those made for it, in order; the table by cell is complete', () => {
  const C = fixture();
  assert.ok(C.sp_n > 100);
  assert.equal(C.sp_by_start[NR], C.sp_n);
  for (let c = 0; c < NR; c++) {
    let last = -1;
    for (let j = C.sp_by_start[c]; j < C.sp_by_start[c + 1]; j++) {
      assert.equal(C.sp_c[C.sp_by[j]], c);
      assert.ok(C.sp_by[j] > last);
      last = C.sp_by[j];
    }
  }
});

test('a piece has a port in unless it is a source, a port out unless it is the last, and a bend inside the cell', () => {
  const C = fixture();
  let sources = 0;
  for (let p = 0; p < C.sp_n; p++) {
    if (C.sp_source[p]) assert.equal(C.sp_in_side[p], PORT_NONE);
    if (C.sp_in_side[p] !== PORT_NONE) assert.ok(C.sp_in_off[p] >= 6 && C.sp_in_off[p] < 22);
    assert.ok(C.sp_bend_x[p] >= 8 && C.sp_bend_x[p] <= 16 && C.sp_bend_y[p] >= 10 && C.sp_bend_y[p] <= 18);
    assert.ok(C.sp_w_in[p] >= 2 && C.sp_w_out[p] <= 4);
    sources += C.sp_source[p];
  }
  assert.ok(sources > 0);
});

test('the bridges of the realm each have a bank offset on their edge', () => {
  const C = fixture();
  assert.equal(C.bl_n, C.tr_nb);
  for (let b = 0; b < C.bl_n; b++) assert.ok(C.bl_off[b] >= 6);
});

// A window of 3 x 3 cells with raised land above the row 40 over x in [lo, hi) (a south face whose lip is the row 39).
function face_window(lo, hi) {
  const W = 3 * CW;
  const H = 90;
  const raised = new Uint8Array(W * H);
  for (let y = 0; y < 40; y++) for (let x = lo; x < hi; x++) raised[y * W + x] = 1;
  return { raised, W, H };
}

test('the falls\' site: a run of 6 or more lip tiles holds the pair nearest the port, 2 tiles in from the run\'s end at least', () => {
  const win = face_window(CW + 3, CW + 18);
  const out = new Float64Array(7);
  const none = { n: 0, x: new Int32Array(1), y: new Int32Array(1), w: new Int32Array(1) };
  assert.equal(land_falls_site(win, CW, 28, CW + 12, none, 0, 0, out), 1);
  assert.equal(out[1], 39);
  assert.equal(out[3], 0);
  assert.equal(out[4], 0);
  assert.ok(out[0] >= CW + 5 && out[0] <= CW + 14);
  assert.equal(out[0], CW + 11);
});

test('a way up beside the run rules a pair out; a run of 4 is held; no run answers none', () => {
  const out = new Float64Array(7);
  const near = { n: 1, x: Int32Array.of(CW + 11), y: Int32Array.of(36), w: Int32Array.of(2) };
  assert.equal(land_falls_site(face_window(CW + 3, CW + 18), CW, 28, CW + 12, near, 0, 0, out), 1);
  assert.notEqual(out[0], CW + 11);
  const none = { n: 0, x: new Int32Array(1), y: new Int32Array(1), w: new Int32Array(1) };
  assert.equal(land_falls_site(face_window(CW + 5, CW + 9), CW, 28, CW + 6, none, 0, 0, out), 1);
  assert.equal(out[3], 1);
  assert.equal(out[4], 1);
  assert.equal(land_falls_site(face_window(CW + 5, CW + 6), CW, 28, CW + 6, none, 0, 0, out), 0);
  assert.equal(out[6], 0);
});
