import test from 'node:test';
import assert from 'node:assert/strict';
import { shape_ws_new, shape_drainage, shape_accumulate, shape_erode, shape_wind_grid } from './realm-shape.mjs';
import { shape_grid_at, shape_spine } from './realm-shape.mjs';

// The expected values were printed once from the reference's shape.mjs (f901589) on these inputs.
const W = 10;
const H = 10;
const N = 100;

function fnv_ints(a) {
  let h = 2166136261;
  for (const v of a) {
    h = Math.imul(h ^ (v & 0xffff), 16777619);
    h = Math.imul(h ^ (v >> 16), 16777619);
  }
  return h >>> 0;
}

function fnv_doubles(a) {
  const u = new Uint32Array(Float64Array.from(a).buffer);
  let h = 2166136261;
  for (const v of u) h = Math.imul(h ^ v, 16777619);
  return h >>> 0;
}

function pit() {
  const g = new Float64Array(N).fill(1);
  g[55] = 0.1;
  return g;
}

function two_equal() {
  const g = new Float64Array(N);
  for (let c = 0; c < N; c++) g[c] = 0.5 + (c % W < 5 ? 0.1 : 0.2) + ((c / W) | 0) * 0.001;
  g[44] = 0.4;
  g[45] = 0.4;
  return g;
}

function run_drain(g) {
  const ws = shape_ws_new(N);
  shape_drainage(ws, g, W, H);
  const acc = new Float64Array(N);
  shape_accumulate(ws.order, ws.down, new Float64Array(N).fill(1), N, acc);
  return { ws, acc };
}

test('a pit is filled to the rim and drains out; a flat gives the same order as the pit', () => {
  const { ws, acc } = run_drain(pit());
  assert.equal(ws.z[55], 1.0000039999999997);
  assert.deepEqual(Array.from(ws.order.slice(0, 14)), [0, 99, 98, 97, 1, 3, 7, 39, 95, 96, 40, 8, 49, 50]);
  assert.equal(fnv_ints(ws.order), 3771559381);
  assert.equal(fnv_ints(ws.down), 3300596813);
  assert.deepEqual([acc[55], acc[44], acc[45], acc[0], acc[11]], [1, 1, 1, 1, 1]);
  const flat = run_drain(new Float64Array(N).fill(0.5));
  assert.equal(flat.ws.z[55], 0.5000040000000001);
  assert.deepEqual(Array.from(flat.ws.order), Array.from(ws.order));
});

test('two equal heights: the drainage and the accumulation follow the reference', () => {
  const { ws, acc } = run_drain(two_equal());
  assert.deepEqual(Array.from(ws.order.slice(0, 14)), [0, 1, 3, 4, 2, 11, 13, 14, 12, 10, 21, 23, 24, 22]);
  assert.equal(fnv_ints(ws.order), 3279440973);
  assert.equal(fnv_ints(ws.down), 2496548195);
  assert.equal(ws.z[44], 0.603001);
  assert.equal(ws.z[45], 0.603002);
  assert.deepEqual([acc[44], acc[45], acc[0], acc[11]], [15, 7, 1, 8]);
});

test('the erosion and the wind grid on a 10 x 10 grid', () => {
  const ws = shape_ws_new(N);
  const M0 = new Float64Array(N);
  for (let c = 0; c < N; c++) M0[c] = 0.3 + 0.05 * ((c * 7) % 11);
  const er = new Float64Array(N);
  shape_erode(ws, two_equal(), Float64Array.from(M0, (v) => 0.4 + v), W, H, er);
  assert.equal(fnv_doubles(er), 599900708);
  assert.equal(er[44], 0.3937912796817214);
  assert.equal(er[55], 0.6819184996379508);
  const g = new Float64Array(N);
  shape_wind_grid(ws, two_equal(), M0, W, H, g);
  assert.equal(fnv_doubles(g), 3795653847);
  assert.deepEqual([g[0], g[55], g[99]], [0.8761664469140189, 0.6228981154894837, 0.31894114224256137]);
  assert.equal(shape_grid_at(g, W, H, 3.25, 4.5), 0.5175279666797112);
  assert.equal(shape_grid_at(g, W, H, -2, 12), 0.8856921608970691);
  assert.equal(shape_grid_at(g, W, H, 8.9, 0.1), 0.33008581817246213);
});

test('a belt of raised cells is drawn as a spine with spurs', () => {
  const SW = 40;
  const SH = 40;
  const SN = 1600;
  const E = new Float64Array(SN);
  for (let y = 0; y < SH; y++) {
    for (let x = 0; x < SW; x++) E[y * SW + x] = 0.5 + (x >= 10 && x < 30 && y >= 15 && y < 22 ? 0.4 : 0.02 * ((x * 3 + y) % 5));
  }
  const out = new Float64Array(SN);
  shape_spine(shape_ws_new(SN), E, new Float64Array(SN).fill(0.5), new Uint8Array(SN), SW, SH, out);
  assert.equal(fnv_doubles(out), 3846670392);
  assert.deepEqual([out[20 * 40 + 20], out[16 * 40 + 12], out[17 * 40 + 35]], [0.9, 0.9, 0.8710526315789474]);
});
