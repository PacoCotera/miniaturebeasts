// The baked saddle table (src/data/coat.mjs) held to what the reference's own page answers on a fresh game
// (parity/fixtures/coat-page.json, made by parity/probe-coat-page.mjs): for every start seed, the saddle of every id 0..1023.
// Red if any seed or any id differs.
// Run: node --test tools/bake-coat.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SET_SEEDS } from '../src/data/sets.mjs';
import { COAT_ROW, COAT_SADDLE } from '../src/data/coat.mjs';
import { CR_MAX } from '../src/data/save-limits.mjs';

const PAGE = JSON.parse(readFileSync(new URL('../parity/fixtures/coat-page.json', import.meta.url), 'utf8'));

test('the table has one row of CR_MAX bits for each start seed', () => {
  assert.equal(COAT_ROW * 8, CR_MAX);
  assert.equal(COAT_SADDLE.length, SET_SEEDS.length * COAT_ROW);
});

test('the page answered for every start seed', () => {
  assert.deepEqual(SET_SEEDS.filter((seed) => !PAGE[seed]), []);
});

SET_SEEDS.forEach((seed, row) => {
  test('seed ' + seed + ': every id\'s saddle is the page\'s', () => {
    const wrong = [];
    for (let id = 0; id < CR_MAX; id++) {
      if (((COAT_SADDLE[row * COAT_ROW + (id >> 3)] >> (id & 7)) & 1) !== Number(PAGE[seed].bits[id])) wrong.push(id);
    }
    assert.deepEqual(wrong, []);
  });
});
