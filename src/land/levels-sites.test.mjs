import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_lv_new, land_lv_set } from './levels-cell.mjs';
import { site_find, site_of, site_raisable, site_wet } from './levels-sites.mjs';
import { NR } from './realm-k.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));

function made(stairs) {
  const V = land_lv_new(RULE, 1);
  const realm = { land: new Uint8Array(NR), ford: new Uint8Array(NR), M: new Float64Array(NR).fill(0.5) };
  realm.e0 = new Float64Array(NR).fill(0.55);
  land_lv_set(V, 5, realm, stairs, stairs.length);
  return V;
}

test('a stair is found by its cell; another cell has none', () => {
  const V = made([{ X: 30, Y: 40, port: 9 }, { X: 12, Y: 12, port: 7 }]);
  assert.ok(site_find(V, 30, 40) >= 0);
  assert.ok(site_find(V, 12, 12) >= 0);
  assert.equal(site_find(V, 31, 40), -1);
});

test('the site of a stair is the same on every ask and its lip is a row of the cell edge', () => {
  const V = made([{ X: 30, Y: 40, port: 9 }]);
  const i = site_find(V, 30, 40);
  site_of(V, i);
  const x0 = V.st_x0[i];
  const lip = V.st_lip[i];
  site_of(V, i);
  assert.equal(V.st_x0[i], x0);
  assert.equal(V.st_lip[i], lip);
  assert.ok(lip >= 40 * 28 - 8 && lip <= 41 * 28 + 8);
});

test('a tile is raisable unless the mask forbids it', () => {
  const no = new Uint8Array(30 * 30);
  assert.equal(site_raisable(no, 30, 5, 5), true);
  no[5 * 30 + 5] = 1;
  assert.equal(site_raisable(no, 30, 5, 5), false);
  assert.ok(site_wet(made([]), 100, 100) === 0 || site_wet(made([]), 100, 100) === 1);
});
