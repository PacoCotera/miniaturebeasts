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

test('every key of the file but the grid is the kept one', () => {
  for (const key of Object.keys(MADE).filter((name) => name !== 'grid')) assert.equal(canon(MADE[key]), canon(KEPT[key]), key);
});

test('the grid is the kept one, and adds the fits the kept file was made before', () => {
  const { fits, ...grid } = MADE.grid;
  assert.equal(canon(grid), canon(KEPT.grid));
  assert.equal(fits.by.length, 16);
});
