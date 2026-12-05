// The package's id carries a hash of the tile set files: places baked before a tile-set change are another package, never read after it (owner bugs #127-#129).
import test from 'node:test';
import assert from 'node:assert/strict';
import { placesTag } from '../src/store/place-store.mjs';
import { packageId } from '../src/store/package-store.mjs';

const ts = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), ter = new Uint8Array([9, 9, 9]), lay = new Uint8Array([7, 7]);
const id = tag => packageId({ seed: 12345, slot: [2, 3], v: 4, tag });

test('a changed tile set changes the id: the old package is not found, the region is baked again', () => {
  const kept = new Map();                                    // stands in for the browser's store
  kept.set(id(''), 'baked with no hash');
  assert.equal(kept.get(id(placesTag(ts, ter, lay))), undefined, 'a package from before the hash is not reused');
  const tweaked = ts.slice(); tweaked[3] ^= 1;               // one changed byte in one tile
  kept.set(id(placesTag(ts, ter, lay)), 'baked with this tile set');
  assert.equal(kept.get(id(placesTag(tweaked, ter, lay))), undefined, 'a modified tile set does not meet the older package');
});

test('the same tile set gives the same id: a normal load finds its package', () => {
  assert.equal(id(placesTag(ts.slice(), ter.slice(), lay.slice())), id(placesTag(ts, ter, lay)));
});

test('each file counts, and where one ends and the next begins', () => {
  const t = (...p) => placesTag(...p);
  assert.notEqual(t(ts, ter, lay), t(ts, ter, new Uint8Array([7, 8])));
  assert.notEqual(t(ts, ter, lay), t(ts, new Uint8Array([9, 9, 8]), lay));
  assert.notEqual(t(new Uint8Array([1, 2]), new Uint8Array([3])), t(new Uint8Array([1]), new Uint8Array([2, 3])));
});
