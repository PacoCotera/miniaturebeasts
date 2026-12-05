// Warming ahead (the Companion walk's cell boundary): what the page builds early must be exactly what it would build on the spot, and what it keeps must stay bounded.
//   the whole-place picture in steps equals the picture in one go; the ground ring serves a repeated animation frame without a render, within its bound;
//   a view keeps a light state per cell, and its grids can be opened ahead.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderHalfView, renderSmall, renderGround, PlaceGroundCache, FrameRing, lightState, GroundCache, wholeScale } from '../src/ground.mjs';
import { BakedView } from '../src/page.mjs';
import { ts, place } from './render-helpers.mjs';

const core = Array.from({ length: 48 }, (_, i) => [i, i, i]);
const mk = (w, h) => ({ width: w, height: h, getContext: () => ({ createImageData: (a, b) => ({ data: new Uint8ClampedArray(a * b * 4) }), putImageData() {} }) });
const view = (ring = null) => new BakedView(ts, place, { core, night: 2, ox: 0, oy: 0, mkCanvas: mk, ring });

test('the place drawn small is the whole view with every second pixel kept; the veil leaves its pixels out; a view keeps the picture while its light stands', () => {
  const s = wholeScale(place), t = s / 2, w = place.w * t, h = place.h * t, W = place.w * s;
  const whole = renderHalfView(ts, place, { clockMs: 0 }), small = renderSmall(ts, place, s, 2, {});
  let off = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (small[y * w + x] !== whole[(y * 2 + 1) * W + x * 2 + 1]) off++;
  assert.equal(off, 0, 'unlit: pixel (x, y) of the small picture is pixel (2x + 1, 2y + 1) of the whole view');
  // the west half veiled: four tiles in from the veil's edge its pixels are left out (a landmark may still stand there), and four tiles past it the picture is as it was
  const half = place.w >> 1, veil = new Uint8Array(place.w * place.h); for (let y = 0; y < place.h; y++) for (let x = 0; x < half; x++) veil[y * place.w + x] = 1;
  const lit = renderSmall(ts, place, s, 2, { light: lightState(place, { veil }), nightIndex: 2 });
  let out = 0, of = 0, kept = 0, seen = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const tx = (x / t) | 0;
    if (tx < half - 4) { of++; if (lit[y * w + x] === 0) out++; }
    if (tx >= half + 4) { seen++; if (lit[y * w + x] === small[y * w + x]) kept++; } }
  assert.ok(out > of * 0.97, `the veiled side is left out (${out} of ${of} pixels)`);
  assert.equal(kept, seen, 'the seen side, away from the edge, is the unlit picture');
  const v = view(), st = v.lightFor({ veiled: (x) => x < half, foggedFar: () => false, level: () => 0 }, 'a');
  assert.equal(v.hasSmall(t, st), false); const cv = v.small(t, st);
  assert.equal(v.small(t, st), cv, 'the same light: the same picture, not made again'); assert.equal(v.hasSmall(t, st), true);
  assert.notEqual(v.small(t, v.lightFor({ veiled: () => false, foggedFar: () => false, level: () => 0 }, 'a')), cv, 'another light: another picture');
  assert.equal(v.half.redone, 1, 'the whole-place ground was rendered once for the place, whatever the light');
});

test('the ground ring keeps each animation frame once, serves a repeat without a render, and holds to its bound', () => {
  const ring = new FrameRing(5);
  const a = new PlaceGroundCache(ts, place, 48, ring), plain = new PlaceGroundCache(ts, place, 48);
  const win = { x: 0, y: 0, w: 40, h: 40 }, clocks = a.frameClocks();
  assert.ok(clocks.length >= 2, 'the water has more than one frame: ' + clocks.length);
  assert.equal(new Set(clocks.map((c) => a.frameKey(c))).size, clocks.length, 'one clock for each frame');
  for (const c of clocks) a.get(win, c);
  assert.equal(a.redone, clocks.length, 'each frame rendered once');
  for (let round = 0; round < 3; round++) for (const c of clocks) {
    assert.deepEqual(Buffer.from(a.get(win, c)), Buffer.from(plain.get(win, c)), 'the kept frame is the frame a render gives');
  }
  assert.equal(a.redone, clocks.length, 'flipping back through the cycle costs no render');
  assert.ok(plain.redone > clocks.length, 'without a ring each flip is a render');
  // a second cache on the same ring: the ring never holds more than its bound across both
  const b = new PlaceGroundCache(ts, place, 48, ring);
  for (const c of clocks) { b.get(win, c); a.get(win, c); assert.ok(ring.list.length <= 5, 'bounded: ' + ring.list.length); }
  assert.ok(a.frames.size + b.frames.size <= 5);
});

test('a view keeps a light state per cell, rebuilt only when that cell\'s bits change, with at most eight kept', () => {
  const v = view();
  const fns = (veiled) => ({ veiled: (x, y) => veiled.has(y * place.w + x), foggedFar: () => false, level: () => 0 });
  const a = v.lightFor(fns(new Set([0, 1])), 'a'), b = v.lightFor(fns(new Set([0, 1, 2])), 'b');
  assert.notEqual(a, b);
  assert.equal(v.lightFor(fns(new Set([0, 1])), 'a'), a, 'cell a asked again with its own bits: the same state, though b was asked between');
  assert.notEqual(v.lightFor(fns(new Set([0])), 'a'), a, 'its bits changed: a new state');
  for (let i = 0; i < 12; i++) v.lightFor(fns(new Set([i])), 'k' + i);
  assert.ok(v.states.size <= 8, 'bounded: ' + v.states.size);
  // the window's mask is part of what a state is: the same bits under another mask, or at another place in it, are another state
  const m1 = { w: 1, h: 1, far: new Uint8Array(1), grid: new Uint8Array(16) }, m2 = { ...m1 }, withEdge = (edge) => ({ ...fns(new Set([3, 4])), edge });
  const e1 = v.lightFor(withEdge({ mask: m1, x0: 0, y0: 0 }), 'x');
  assert.equal(e1.edge.mask, m1, 'the state carries the mask it was asked with');
  assert.equal(v.lightFor(withEdge({ mask: m1, x0: 0, y0: 0 }), 'x'), e1, 'the same mask at the same place: the same state');
  const e2 = v.lightFor(withEdge({ mask: m2, x0: 0, y0: 0 }), 'x');
  assert.notEqual(e2, e1, 'another mask: a new state');
  assert.notEqual(v.lightFor(withEdge({ mask: m2, x0: 1, y0: 0 }), 'x'), e2, 'the mask at another place: a new state');
});

test('the half-scale ground cache is the ground at its scale', () => {
  const s = wholeScale(place), w = place.w * s, h = place.h * s;
  assert.deepEqual(Buffer.from(new GroundCache(ts, place, s).get({ x: 0, y: 0, w, h }, 0)), Buffer.from(renderGround(ts, place, s, { x: 0, y: 0, w, h }, 0)));
});
