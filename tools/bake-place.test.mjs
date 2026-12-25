// The port's baker (tools/bake-place.mjs) against a place file the reference's baker made and git keeps
// (baked/places/g7-45-41.json, seed 1 cell 29, made before the fits).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { portOpen, bakePlace, placeFile } from './bake-place.mjs';
import { canon } from './canon.mjs';

const KEPT = JSON.parse(readFileSync(new URL('../baked/places/g7-45-41.json', import.meta.url), 'utf8'));
const MADE = JSON.parse(placeFile(bakePlace(await portOpen(), KEPT.seed, KEPT.cell)));

test('the place file has the keys of the kept one but the hash and the size of the .mbplace bytes', () => {
  const kept = Object.keys(KEPT).filter((key) => key !== 'mbplaceSha256' && key !== 'mbplaceBytes');
  assert.deepEqual(Object.keys(MADE), kept);
});

// The reference has three home kinds (the Loika, the Tuikis, the Untuva); the port's are the Loika, the Peplos, the Untuva and the
// Rupar, so only the spawn areas of the kinds both have are compared: the kept place's Tuikis, the made place's Peplos and Rupar
// are left out of both.
const OWN = ['tuikis', 'peplos', 'rupar'];
const without_own = (place) => ({ ...place, spawns: place.spawns.filter((area) => !OWN.some((kind) => area.species.includes(kind))) });

// The drawn ground differs by design where grass meets water and dry ground in one tile (the mix pieces: docs/differences.md).
const without_drawn = (place) => ({ ...without_own(place), ground: null });

test('every key of the file but the grid is the kept one (the spawn areas of the home kinds and the drawn ground aside)', () => {
  for (const key of Object.keys(MADE).filter((name) => name !== 'grid')) {
    const made = key === 'place' ? without_drawn(MADE[key]) : MADE[key];
    assert.equal(canon(made), canon(key === 'place' ? without_drawn(KEPT[key]) : KEPT[key]), key);
  }
});

test('the grid is the kept one, and adds the fits the kept file was made before', () => {
  const { fits, ...grid } = without_own(MADE.grid);
  assert.equal(canon(grid), canon(KEPT.grid));
  assert.equal(fits.by.length, 16);
});
