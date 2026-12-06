import test from 'node:test';
import assert from 'node:assert/strict';
import { kind_of, ground_of, under_of, species_of, key_unknown } from './place-words.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { FEAT_SLAB, UNDER_NONE, UNDER_POD, UNDER_MAT, UNDER_FIND, GROUND_MEADOW, GROUND_POND, GROUND_ROCK, GROUND_WOOD, GROUND_CAVE } from '../data/hold.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK, FEAT_BURROW, FEAT_CRACK, FEAT_HOLE } from '../data/pieces.mjs';

test('a piece letter is its kind, the three of the cave are a kind each, and an unknown letter is 0', () => {
  assert.deepEqual(['b', 's', 'k', 'u', 'g', 'd', 'n', 'x'].map(kind_of), [
    FEAT_BUSH, FEAT_SLAB, FEAT_STONE, FEAT_CUP, FEAT_BURROW, FEAT_CRACK, FEAT_HOLE, 0,
  ]);
});

test('a ground name is its code, and any other word is meadow', () => {
  assert.deepEqual(['pond', 'rock', 'wood', 'cave', 'meadow', '', 'Reed Bank'].map(ground_of),
    [GROUND_POND, GROUND_ROCK, GROUND_WOOD, GROUND_CAVE, GROUND_MEADOW, GROUND_MEADOW, GROUND_MEADOW]);
});

test('a slab\'s under is its code, none for no word and -1 for a word with no code', () => {
  assert.deepEqual([undefined, 'pod', 'mat', 'find', 'gold'].map(under_of), [UNDER_NONE, UNDER_POD, UNDER_MAT, UNDER_FIND, -1]);
});

test('a species word is its number in the game\'s order, and -1 for no species', () => {
  assert.deepEqual(['loika', 'tuikis', 'untuva', 'dragon'].map(species_of), [0, 1, 2, -1]);
});

test('a key the kind does not own is the one named, and a key it owns or all kinds own is not', () => {
  assert.equal(key_unknown(FEAT_BUSH, { id: 'b1', kind: 'b', x: 1, y: 2 }), '');
  assert.equal(key_unknown(FEAT_BUSH, { id: 'b1', tree: 'hollow' }), 'tree');
  assert.equal(key_unknown(FEAT_STONE, { id: 'k1', ch: 2 }), '');
  assert.equal(key_unknown(FEAT_BUSH, { id: 'b1', ch: 2 }), 'ch');
  assert.equal(key_unknown(FEAT_MARK, { id: 'm1', age: 1, glass: true }), '');
});
