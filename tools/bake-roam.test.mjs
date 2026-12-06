import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { roam_new, roam_rows, roam_text, ROAM_FORMAT } from './bake-roam.mjs';
import { SET_LAND_VERSION } from '../src/data/sets.mjs';
import { fixture, SEED } from '../src/land/ctx-fixture.test.mjs';

const BAKED = new URL(`../baked/land/${SET_LAND_VERSION}/seeds/${SEED}/roam.json`, import.meta.url);

test('seed 1: the roam file the port makes is the baked file, byte for byte', () => {
  assert.equal(roam_text(fixture(), SEED, roam_new()), readFileSync(BAKED, 'utf8'));
});

test('the creature list: ids from 1 in the list\'s order, bold in hundredths, none a young one and none with a stage', () => {
  const rows = roam_rows(fixture(), SEED, roam_new());
  assert.ok(rows.length > 100);
  rows.forEach((row, at) => {
    assert.equal(row[0], at + 1);
    assert.ok(row[4] >= 0 && row[4] < 100);
    assert.equal(row[5], 0);
    assert.equal(row[6], 0);
  });
  assert.equal(JSON.parse(roam_text(fixture(), SEED, roam_new())).format, ROAM_FORMAT);
});

test('the list is made again the same from the same record', () => {
  const rec = roam_new();
  assert.deepEqual(roam_rows(fixture(), SEED, rec), roam_rows(fixture(), SEED, rec));
});
