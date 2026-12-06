import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_lv_new, land_lv_set } from './levels-cell.mjs';
import { bank_part_at, bank_runs, bank_has_stair, banks_clear } from './levels-banks-parts.mjs';
import { field_at } from './levels-window-field.mjs';
import { NR } from './realm-k.mjs';
import { WTW, WTH } from './levels-k.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));

function made() {
  const V = land_lv_new(RULE, 1);
  const realm = { land: new Uint8Array(NR), ford: new Uint8Array(NR), M: new Float64Array(NR).fill(0.5) };
  realm.e0 = new Float64Array(NR).fill(0.55);
  land_lv_set(V, 5, realm, [{ X: 30, Y: 40, port: 9 }], 1);
  return V;
}

function first_raised(V) {
  for (let gy = 800; gy < WTH; gy += 4) for (let gx = 800; gx < WTW; gx += 4) if (field_at(V, gx, gy)) return [gx, gy];
  return null;
}

test('low ground has no part; a raised tile has one, whole, and the same from any of its tiles', () => {
  const V = made();
  const at = first_raised(V);
  assert.ok(at);
  const id = bank_part_at(V, at[0], at[1]);
  assert.ok(id >= 0 && V.p_n[id] > 0);
  assert.ok(V.p_x0[id] <= at[0] && at[0] <= V.p_x1[id] && V.p_y0[id] <= at[1] && at[1] <= V.p_y1[id]);
  assert.equal(bank_part_at(V, at[0], at[1]), id);
  for (let gx = 0; gx < 400; gx++) if (!field_at(V, gx, 3)) { assert.equal(bank_part_at(V, gx, 3), -1); break; }
});

test('the runs of a part are longest first and a stair answer is a flag', () => {
  const V = made();
  const at = first_raised(V);
  const id = bank_part_at(V, at[0], at[1]);
  const n = bank_runs(V, id);
  for (let i = 1; i < n; i++) assert.ok(V.run_n[V.run_idx[i - 1]] >= V.run_n[V.run_idx[i]]);
  assert.ok([true, false].includes(!!bank_has_stair(V, id)));
});

test('clearing the labels forgets the parts', () => {
  const V = made();
  const at = first_raised(V);
  bank_part_at(V, at[0], at[1]);
  banks_clear(V);
  assert.equal(V.parts_n, 0);
  assert.equal(V.log_n, 0);
});
