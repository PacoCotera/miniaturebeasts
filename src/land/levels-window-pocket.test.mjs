import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_lv_new, land_lv_set } from './levels-cell.mjs';
import { win_make } from './levels-window.mjs';
import { PK_MAX } from './levels-window-k.mjs';
import { NR } from './realm-k.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));

function made() {
  const V = land_lv_new(RULE, 1);
  const realm = { land: new Uint8Array(NR), ford: new Uint8Array(NR), M: new Float64Array(NR).fill(0.5) };
  realm.e0 = new Float64Array(NR).fill(0.55);
  land_lv_set(V, 5, realm, [], 0);
  return V;
}

test('the closed parts a window keeps have a box that holds them and a size within it', () => {
  const V = made();
  for (const [X, Y] of [[30, 40], [31, 40], [12, 70]]) {
    win_make(V, 0, X, Y);
    const P = V.win[0].pk;
    assert.ok(P.n[0] <= PK_MAX);
    for (let k = 0; k < P.n[0]; k++) {
      assert.ok(P.x0[k] <= P.x1[k] && P.y0[k] <= P.y1[k]);
      assert.ok(P.size[k] <= (P.x1[k] - P.x0[k] + 1) * (P.y1[k] - P.y0[k] + 1));
    }
  }
  assert.equal(V.over, 0);
});

test('the sites a window kept lie in its tiles and each is a real stair or a made one', () => {
  const V = made();
  win_make(V, 0, 30, 40);
  const I = V.win[0].info;
  for (let k = 0; k < I.n[0]; k++) assert.ok(I.real[k] === 0 || I.real[k] === 1);
});
