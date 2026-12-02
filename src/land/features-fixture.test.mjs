// Hand-made realms of 20 x 20 cells for the tests of the features modules (not a module of the layer: its one test checks the builder).
import test from 'node:test';
import assert from 'node:assert/strict';

export const RW = 20;
export const RH = 20;
export const NR = RW * RH;
export const WATER = 4;

export function at(x, y) {
  return y * RW + x;
}

// An empty realm: meadow, level 0, the rim ring on the coast, a stair seat everywhere, no flow, no height. walk and comp are absent.
export function realm() {
  const J = {
    RW, RH, level: new Uint8Array(NR), land: new Uint8Array(NR), ford: new Uint8Array(NR), wkind: new Uint8Array(NR),
    acc: new Int32Array(NR), down: new Int32Array(NR).fill(-1), coast: new Uint8Array(NR), slot: new Uint8Array(NR),
    lift: new Int32Array(NR), seat: new Uint8Array(NR).fill(1), E: new Int32Array(NR), e0: new Int32Array(NR),
    stair: new Uint8Array(NR), walk: null, comp: null,
  };
  for (let c = 0; c < NR; c++) if (c % RW === 0 || c % RW === RW - 1 || c < RW || c >= NR - RW) J.coast[c] = 1;
  return J;
}

// Sets arr to v over the cells x0..x1, y0..y1 (inclusive).
export function rect(arr, x0, y0, x1, y1, v) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) arr[at(x, y)] = v;
}

// A flow along the cells in order, each cell with flow acc, the last one running on to cell `end` (-1 for nowhere).
export function flow(J, cells, acc, end = -1) {
  for (let i = 0; i < cells.length; i++) {
    J.acc[cells[i]] = acc;
    J.down[cells[i]] = i + 1 < cells.length ? cells[i + 1] : end;
  }
}

// The cells of a straight run of n cells from (x, y) by (dx, dy).
export function line(x, y, dx, dy, n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(at(x + dx * i, y + dy * i));
  return out;
}

test('the builder makes a 20 x 20 realm with the rim on the coast', () => {
  const J = realm();
  assert.equal(J.level.length, NR);
  assert.equal(J.coast[at(0, 5)], 1);
  assert.equal(J.coast[at(5, 5)], 0);
  assert.deepEqual(line(2, 3, 1, 0, 3), [at(2, 3), at(3, 3), at(4, 3)]);
  const D = realm();
  flow(D, line(1, 1, 0, 1, 3), 30, at(1, 9));
  assert.deepEqual(Array.from(D.down.subarray(at(1, 1), at(1, 1) + 1)), [at(1, 2)]);
  assert.equal(D.down[at(1, 3)], at(1, 9));
});
