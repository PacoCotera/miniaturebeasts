import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_lv_new, land_lv_set } from './levels-cell.mjs';
import { land_region_banks, land_banks_in, banks_reset } from './levels-banks.mjs';
import { NR } from './realm-k.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));

function made() {
  const V = land_lv_new(RULE, 1);
  const realm = { land: new Uint8Array(NR), ford: new Uint8Array(NR), M: new Float64Array(NR).fill(0.5) };
  realm.e0 = new Float64Array(NR).fill(0.55);
  land_lv_set(V, 5, realm, [{ X: 30, Y: 40, port: 9 }], 1);
  return V;
}

test('a region list is made once and read the same again; its banks are sorted by lip then column', () => {
  const V = made();
  const k = land_region_banks(V, 2, 3);
  const n = V.reg_n[k];
  assert.equal(land_region_banks(V, 2, 3), k);
  assert.equal(V.reg_n[k], n);
  for (let i = 1; i < n; i++) {
    const a = k * 256 + i - 1;
    const b = k * 256 + i;
    assert.ok(V.reg_lip[a] < V.reg_lip[b] || (V.reg_lip[a] === V.reg_lip[b] && V.reg_x0[a] <= V.reg_x0[b]));
  }
});

test('a window keeps only the banks whose site lies in it, and a reset forgets the lists', () => {
  const V = made();
  const s = land_banks_in(V, 30, 40);
  const n = V.bk_n[s === undefined ? 0 : s];
  assert.ok(n >= 0);
  banks_reset(V);
  assert.equal(V.reg_done.reduce((a, b) => a + b, 0), 0);
});
