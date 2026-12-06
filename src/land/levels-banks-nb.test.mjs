import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_lv_new, land_lv_set } from './levels-cell.mjs';
import { nb_land, nb_pockets } from './levels-banks-nb.mjs';
import { NR } from './realm-k.mjs';
import { CELL_TILES } from './levels-k.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));

function made(small) {
  const V = land_lv_new(RULE, small);
  const realm = { land: new Uint8Array(NR), ford: new Uint8Array(NR), M: new Float64Array(NR).fill(0.5) };
  realm.e0 = new Float64Array(NR).fill(0.55);
  land_lv_set(V, 5, realm, [{ X: 30, Y: 40, port: 9 }], 1);
  return V;
}

test('the no-bank land of a cell is kept; outside the realm it is all low', () => {
  const V = made(0);
  const s = nb_land(V, 30, 40);
  assert.equal(nb_land(V, 30, 40), s);
  const out = nb_land(V, -1, -1);
  for (let k = 0; k < CELL_TILES; k++) assert.equal(V.nbl_r[out * CELL_TILES + k], 0);
});

test('the no-bank land is the same with small caches, and its closed parts are listed', () => {
  const big = made(0);
  const small = made(1);
  for (const [X, Y] of [[30, 40], [31, 40], [20, 20], [30, 40]]) {
    const a = nb_land(big, X, Y);
    const b = nb_land(small, X, Y);
    for (let k = 0; k < CELL_TILES; k++) assert.equal(big.nbl_r[a * CELL_TILES + k], small.nbl_r[b * CELL_TILES + k]);
    assert.equal(big.pkr_list.n[nb_pockets(big, X, Y)], small.pkr_list.n[nb_pockets(small, X, Y)]);
  }
});
