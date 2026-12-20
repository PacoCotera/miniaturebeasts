// The start map's first place: for each of the 48 seeds, the index baked in data/first-start.mjs is the one the order of
// tools/bake-first-start.mjs picks from the baked land, and three of the kinds are within one move of it in 45 of the 48.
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
  let within = 0;
  all.forEach((r, i) => {
    assert.equal(FIRST_START[i], r.best, 'seed ' + r.seed);
    const s = r.starts[r.best];
    if (Math.max(s.l, s.t, s.u) <= 1) within++;
    rows.push([r.seed, r.starts[0].cell, s.cell, s.l, s.t, s.u, s.a].join('\t'));
  });
  console.log('seed\told\tnew\tL\tT\tU\tA\n' + rows.join('\n'));
  assert.equal(within, 45);
});
