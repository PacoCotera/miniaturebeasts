import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_lv_new, land_lv_set } from './levels-cell.mjs';
import { win_make } from './levels-window.mjs';
import { NR } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));

function made() {
  const V = land_lv_new(RULE, 1);
  const realm = { land: new Uint8Array(NR), ford: new Uint8Array(NR), M: new Float64Array(NR).fill(0.5) };
  realm.e0 = new Float64Array(NR).fill(0.55);
  land_lv_set(V, 5, realm, [{ X: 30, Y: 40, port: 9 }], 1);
  return V;
}

test('a window is (2 * window + 1) cells a side and holds only the levels 0 and above', () => {
  const V = made();
  win_make(V, 0, 30, 40);
  const w = V.win[0];
  assert.equal(w.W, (2 * RULE.window + 1) * CW);
  assert.equal(w.H, (2 * RULE.window + 1) * CH);
  let max = 0;
  for (let i = 0; i < w.W * w.H; i++) if (w.out[i] > max) max = w.out[i];
  assert.ok(max <= RULE.levels.length);
});

test('the window made again is the same; one made with no banks is a second window and leaves the first alone', () => {
  const V = made();
  win_make(V, 0, 30, 40);
  const first = V.win[0].out.slice();
  win_make(V, 1, 31, 40);
  assert.deepEqual(V.win[0].out, first);
  win_make(V, 0, 30, 40);
  assert.deepEqual(V.win[0].out, first);
  assert.equal(V.win[1].skip, 1);
});
