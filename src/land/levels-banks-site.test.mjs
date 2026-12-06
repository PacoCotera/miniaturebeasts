import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_lv_new, land_lv_set } from './levels-cell.mjs';
import { bank_site_at } from './levels-banks-site.mjs';
import { NR } from './realm-k.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));

function made() {
  const V = land_lv_new(RULE, 1);
  const realm = { land: new Uint8Array(NR), ford: new Uint8Array(NR), M: new Float64Array(NR).fill(0.5) };
  realm.e0 = new Float64Array(NR).fill(0.55);
  land_lv_set(V, 5, realm, [{ X: 30, Y: 40, port: 9 }], 1);
  return V;
}

test('a site off the field is never a bank site, and the answer is the same on every ask', () => {
  const V = made();
  assert.equal(bank_site_at(V, -10, -10, false), false);
  for (let x = 900; x < 960; x += 5) {
    for (const loose of [false, true]) assert.equal(bank_site_at(V, x, 1100, loose), bank_site_at(V, x, 1100, loose));
  }
});

test('the stair of the cell (30, 40) keeps its own site clear of a bank site', () => {
  const V = made();
  assert.equal(bank_site_at(V, 30 * 24 + 10, 40 * 28 + 14, false) && bank_site_at(V, 30 * 24 + 10, 40 * 28 + 14, true), false);
});
