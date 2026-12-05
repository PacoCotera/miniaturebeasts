import test from 'node:test';
import assert from 'node:assert/strict';
import { paintMapVeil } from '../src/veil.mjs';

// a recording 2D context: each drawImage with the transform it was drawn under
function rec() {
  let cur = null;
  const calls = [], g = { save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, setTransform: (...m) => { cur = m; }, drawImage: (img, ...a) => calls.push([img, ...a, cur]), imageSmoothingEnabled: true };
  return { g, calls };
}

test('the map veil: a veiled west or east side is covered row by row over the map\'s full height, the strip wrapping at its period; north and south draw nothing', () => {
  const W = 26 * 10, H = 26 * 12;
  const { g, calls } = rec(); paintMapVeil(g, 'm', 5, 7, W, H, { N: true, E: true, S: true, W: true });
  const sides = new Map();   // the transform's x offset names the side: west starts at the map's left, east at its right (mirrored)
  for (const [img, , sy, band, sh, , dy, , dh, m] of calls) { assert.equal(img, 'm'); assert.equal(band, 78); assert.equal(sh, dh); const k = m[4]; if (!sides.has(k)) sides.set(k, new Int32Array(H).fill(-1)); const rows = sides.get(k); for (let i = 0; i < dh; i++) { assert.equal(rows[dy + i], -1, 'no row is drawn twice'); rows[dy + i] = sy + i; } }
  assert.deepEqual([...sides.keys()].sort((a, b) => a - b), [5, 5 + W], 'two bands: west from the left edge, east from the right');
  for (const rows of sides.values()) { assert.ok(rows.every((v) => v >= 0), 'every row of the side is covered'); assert.equal(rows[0], 0); assert.equal(rows[131], 1, 'the strip wraps at 130'); }
  const none = rec(); paintMapVeil(none.g, 'm', 0, 0, W, H, { N: true, E: false, S: true, W: false });
  assert.equal(none.calls.length, 0, 'north and south alone draw no band');
});
