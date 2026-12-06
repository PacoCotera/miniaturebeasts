import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_lv_new, land_lv_set } from './levels-cell.mjs';
import { field_block, field_jog, field_rf, field_rf0, field_at } from './levels-window-field.mjs';
import { NR } from './realm-k.mjs';
import { CELL_TILES, CW, CH } from './levels-k.mjs';
import { SB, BMIN, BMAX, JOG_X } from './levels-window-k.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));

function made() {
  const V = land_lv_new(RULE, 1);
  const realm = { land: new Uint8Array(NR), ford: new Uint8Array(NR), M: new Float64Array(NR).fill(0.5) };
  realm.e0 = new Float64Array(NR).fill(0.55);
  land_lv_set(V, 5, realm, [], 0);
  return V;
}

test('the blocks tile the columns: each is 4 to 7 wide and the next starts where one ends', () => {
  const V = made();
  let gx = 100;
  for (let k = 0; k < 40; k++) {
    field_block(V, gx);
    assert.ok(V.blk[0] <= gx && gx < V.blk[1]);
    assert.ok(V.blk[1] - V.blk[0] >= BMIN && V.blk[1] - V.blk[0] <= BMAX);
    gx = V.blk[1];
  }
  field_block(V, 100);
  const j = Math.floor((100 + V.k_to) / SB) * SB - V.k_to;
  assert.ok(V.blk[0] >= j && V.blk[0] < j + SB);
});

test('the jog is 0 or the jog width, in bands', () => {
  const V = made();
  const seen = new Set();
  for (let gy = 0; gy < 60; gy++) seen.add(field_jog(V, gy));
  assert.deepEqual([...seen].sort(), [0, JOG_X].sort());
});

test('the field of a cell and the field at its tiles agree; the cached cell is the same slot', () => {
  const V = made();
  const s = field_rf(V, 40, 50);
  const t = field_rf(V, 40, 50);
  assert.equal(s, t);
  for (let k = 0; k < CELL_TILES; k += 29) {
    const gx = 40 * CW + (k % CW);
    const gy = 50 * CH + Math.floor(k / CW);
    assert.equal(field_at(V, gx, gy), V.rf_r[s * CELL_TILES + k]);
  }
  assert.ok(field_rf0(V, 40, 50) >= 0);
});
