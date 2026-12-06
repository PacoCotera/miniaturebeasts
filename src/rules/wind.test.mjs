// Unit test of the wind: the heading of a land through the six parts of the day, against what the reference's own windOf gave (seeds 1, 7 and 4242, six parts: dawn to night; N E S W).
// Run: node --test src/rules/wind.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { wind_at } from './wind.mjs';

const LETTER = 'NESW';
const ROWS = [
  [1, 0, 'SSSSSS'], [1, 7, 'EEEEEE'], [1, 14, 'WEENNE'], [1, 21, 'NNNNNN'], [1, 28, 'SEEEWW'],
  [7, 0, 'ENNNWE'], [7, 7, 'NEEEEE'], [7, 14, 'WSSSSS'], [7, 21, 'SEEEWW'], [7, 28, 'NNSSSN'],
  [4242, 0, 'EWWWSS'], [4242, 7, 'WWWWWW'], [4242, 14, 'NNNNNS'], [4242, 21, 'NNNNNN'], [4242, 28, 'EEWWWW'],
];

test('the wind of a land through the day is the reference\'s', () => {
  for (const [seed, cell, day] of ROWS) {
    let got = '';
    for (let part = 0; part < 6; part++) got += LETTER[wind_at(seed, cell, part)];
    assert.equal(got, day, 'seed ' + seed + ' cell ' + cell);
  }
});
