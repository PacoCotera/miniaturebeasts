// Bug #57 ("i don't see any earth bank"): a place's banks are in its layout whether the region's list was made on the spot or came made (presetBanks: the package's region record, read with its cells).
//   node --test prototypes/exploration/tests/bank-wire.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

test('a place with a bank holds it in its IR whether the region list was made on the spot or came made', async () => {
  const place = await import('../src/gen7/place.mjs');
  const seed = 93, X = 40, Y = 56, want = [{ x: 10, y: 5, w: 2, h: 1 }];   // seed 93, cell 40,56 (region 2,2, page cell 264): the bank at tile 967,1572 of the realm
  place.presetBanks(seed, [{ ra: 2, rb: 2, banks: [{ x0: 967, lip: 1572, part: 1, n: 1327, loose: false }] }]);   // the list arrives with the package before the place is laid out
  assert.deepEqual(place.cellIR(seed, X, Y, 0).banks, want, 'the arrived list: the bank is in the place');
  const made = place.madeBanks(seed).find(r => r.ra === 2 && r.rb === 2);
  assert.deepEqual(made.banks.map(b => [b.x0, b.lip]), [[967, 1572]], 'the page keeps the list as it came');
});
