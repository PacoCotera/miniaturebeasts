import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_lv_new, land_lv_set } from './levels-cell.mjs';
import { win_make } from './levels-window.mjs';
import { pipe_run } from './levels-window-pipe.mjs';
import { NR } from './realm-k.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));

function made() {
  const V = land_lv_new(RULE, 1);
  const realm = { land: new Uint8Array(NR), ford: new Uint8Array(NR), M: new Float64Array(NR).fill(0.5) };
  realm.e0 = new Float64Array(NR).fill(0.55);
  land_lv_set(V, 5, realm, [{ X: 30, Y: 40, port: 9 }], 1);
  return V;
}

test('the pipeline run again on the same inputs gives the same raster, sites and closed parts', () => {
  const V = made();
  win_make(V, 0, 30, 40);
  const w = V.win[0];
  const r = w.r.slice();
  const n = w.info.n[0];
  const sx = w.info.x.slice(0, n);
  const pk = w.pk.n[0];
  w.info.n[0] = 0;
  w.pk.n[0] = 0;
  pipe_run(V, w);
  assert.deepEqual(w.r, r);
  assert.equal(w.info.n[0], n);
  assert.deepEqual(w.info.x.slice(0, n), sx);
  assert.equal(w.pk.n[0], pk);
});

test('the raster holds only 0 and 1 and no table overflowed', () => {
  const V = made();
  win_make(V, 0, 31, 41);
  for (const v of V.win[0].r) assert.ok(v === 0 || v === 1);
  assert.equal(V.over, 0);
});
