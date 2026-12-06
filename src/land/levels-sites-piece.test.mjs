import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_lv_new, land_lv_set } from './levels-cell.mjs';
import { piece_ways } from './levels-sites-piece.mjs';
import { PW_MAX } from './levels-window-k.mjs';
import { NR } from './realm-k.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));

function made() {
  const V = land_lv_new(RULE, 1);
  const realm = { land: new Uint8Array(NR), ford: new Uint8Array(NR), M: new Float64Array(NR).fill(0.5) };
  realm.e0 = new Float64Array(NR).fill(0.55);
  land_lv_set(V, 5, realm, [{ X: 30, Y: 40, port: 9 }], 1);
  return V;
}

test('a cell outside the realm has no pieces; a cell inside has at most the table holds, the same on every ask', () => {
  const V = made();
  assert.equal(V.pw_n[piece_ways(V, -1, 5)], 0);
  const s = piece_ways(V, 30, 40);
  const n = V.pw_n[s];
  assert.ok(n >= 0 && n <= PW_MAX);
  assert.equal(V.pw_n[piece_ways(V, 30, 40)], n);
});
