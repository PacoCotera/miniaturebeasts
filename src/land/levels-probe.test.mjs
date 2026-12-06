import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_levels_new, land_levels_set, land_levels_wet } from './levels-field.mjs';
import { land_wet_flag, land_edge_rows, land_bank_rows } from './levels-probe.mjs';
import { NR } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));

function made(e0) {
  const L = land_levels_new(8);
  land_levels_set(L, 5, new Float64Array(NR).fill(e0), [], 0, RULE);
  land_levels_wet(L, new Uint8Array(NR), new Uint8Array(NR), new Float64Array(NR).fill(0.5));
  return L;
}

test('a rim tile is never held water; an inland one on dry land is not either', () => {
  const L = made(0.5);
  assert.equal(land_wet_flag(L, 3, 3), false);
  assert.equal(land_wet_flag(L, 40 * CW + 5, 50 * CH + 5), false);
});

test('rows are counted by two and stop at the need; the two levels share the rows of an edge', () => {
  const L = made(0.5);
  for (const need of [6, 7, 10]) {
    const low = land_edge_rows(L, 40, 50, 41, 50, need, 2, 0);
    const high = land_edge_rows(L, 40, 50, 41, 50, need, 2, 1);
    assert.ok(low <= need + 1 && high <= need + 1);
    assert.ok(low % 2 === 0 && high % 2 === 0);
    assert.ok(land_bank_rows(L, 40, 50, 40, 51, need, 2) <= need);
  }
});

test('an edge is asked the same way round for a bridge: east and south forms agree on their own counts', () => {
  const L = made(0.5);
  const a = land_bank_rows(L, 40, 50, 41, 50, 10, 2);
  const b = land_bank_rows(L, 41, 50, 40, 50, 10, 2);
  assert.equal(a, b);
});
