// The start map's first place: for each of the 48 seeds, the index baked in data/first-start.mjs is the one the order of
// tools/bake-first-start.mjs picks from the baked land: a Loika and an Untuva within one move of it in all 48, a landmark in reach in 33.
// Run: node --test src/data/first-start.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIRST_START } from './first-start.mjs';
import { SET_SEEDS } from './sets.mjs';
import { first_start_all } from '../../tools/bake-first-start.mjs';

test('each seed starts on the offered place with the home kinds nearest', () => {
  const all = first_start_all(new URL('../../baked/land', import.meta.url).pathname);
  assert.equal(FIRST_START.length, SET_SEEDS.length);
  const rows = [];
  let within = 0, landmarks = 0;
  all.forEach((row, i) => {
    assert.equal(FIRST_START[i], row.best, 'seed ' + row.seed);
    const start = row.starts[row.best];
    if (Math.max(start.loika, start.untuva) <= 1) within++;
    if (start.landmark) landmarks++;
    rows.push([row.seed, row.starts[0].cell, start.cell, start.loika, start.untuva, start.peplos, start.rupar].join('\t'));
  });
  console.log('seed\told\tnew\tL\tU\tP\tR\n' + rows.join('\n'));
  assert.equal(within, 48);
  assert.equal(landmarks, 33);
});
