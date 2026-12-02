import test from 'node:test';
import assert from 'node:assert/strict';
import { land_slot_biome, land_slot_biomes, BIOME_WORDS, BIOME_MIXED } from './biome.mjs';

// printed once from the reference (slotBiomes(seed) as codes in BIOMES order; slotBiome(seed, 0..3, 4, 1) as codes)
const TABLE = [
  [1, [0, 3, 0, 1, 3, 7, 1, 3, 4, 3, 2, 2, 0, 1, 3, 4, 2, 1, 7, 0, 7, 1, 3, 0, 4], [2, 0, 3, 1]],
  [2, [0, 8, 3, 1, 8, 7, 0, 3, 6, 8, 1, 3, 0, 2, 5, 3, 1, 1, 1, 1, 8, 0, 2, 7, 2], [0, 0, 0, 3]],
  [3, [1, 3, 8, 4, 1, 3, 3, 3, 4, 7, 8, 1, 0, 2, 5, 4, 2, 1, 0, 1, 2, 6, 3, 6, 2], [2, 3, 2, 0]],
];

test('the 25 slots of a seed equal the reference table', () => {
  for (const [seed, slots] of TABLE) {
    const out = new Int8Array(25);
    land_slot_biomes(seed, out);
    assert.deepEqual(Array.from(out), slots);
    for (let s = 0; s < 25; s++) assert.equal(land_slot_biome(seed, s % 5, (s / 5) | 0, 3), slots[s]);
  }
});

test('version 1 draws from the four older kinds; the centre is always mixed', () => {
  for (const [seed, , v1] of TABLE) {
    for (let ax = 0; ax < 4; ax++) assert.equal(land_slot_biome(seed, ax, 4, 1), v1[ax]);
    assert.equal(land_slot_biome(seed, 2, 2, 1), BIOME_MIXED);
  }
});

test('the words table is in the reference order', () => {
  assert.deepEqual(BIOME_WORDS, ['mixed', 'woods', 'fells', 'marsh', 'downs', 'thickets', 'tallwood', 'tarns', 'meres']);
});
