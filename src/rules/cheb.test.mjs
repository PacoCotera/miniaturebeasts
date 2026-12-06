// Unit test of rules/cheb.mjs: the larger of the two differences, either way round. Run: node --test src/rules/cheb.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cheb } from './cheb.mjs';

test('the distance is the larger of the two differences, whichever point comes first', () => {
  assert.equal(cheb(5, 5, 5, 5), 0);
  assert.equal(cheb(5, 5, 6, 6), 1, 'a diagonal step is one tile');
  assert.equal(cheb(5, 5, 9, 6), 4);
  assert.equal(cheb(9, 6, 5, 5), 4);
  assert.equal(cheb(2, 8, 4, 3), 5);
  assert.equal(cheb(4, 3, 2, 8), 5);
});
