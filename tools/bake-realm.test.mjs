import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { realm_new, realm_text, home_region } from '../parity/bake-realm.mjs';
import { SET_LAND_VERSION } from '../src/data/sets.mjs';
import { fixture, SEED } from '../src/land/ctx-fixture.test.mjs';

const BAKED = new URL(`../baked/land/${SET_LAND_VERSION}/seeds/${SEED}/realm.json`, import.meta.url);

// The page's answers a realm.json holds that the port does not make (reach, named, range), read from the baked file itself: the keys
// the port makes are then the file's whole text.
function answers_of(record) {
  const starts = record.start_places;
  return { starts, reach: starts.map((cell) => record.reach[cell]), named: starts.map((cell) => record.named[cell]), range: record.range };
}

test('seed 1: the realm file the port makes is the baked file, byte for byte', () => {
  const text = readFileSync(BAKED, 'utf8');
  assert.equal(realm_text(fixture(), SEED, realm_new(), answers_of(JSON.parse(text))), text);
});

test('the start places are the home region\'s spawns, and a page answer for other starts stops the bake', () => {
  const ctx = fixture();
  const record = JSON.parse(readFileSync(BAKED, 'utf8'));
  const answers = answers_of(record);
  assert.deepEqual(Array.from(home_region(ctx).spawns.subarray(0, home_region(ctx).nsp)), record.start_places);
  answers.starts = answers.starts.slice().reverse();
  assert.throws(() => realm_text(ctx, SEED, realm_new(), answers), /start places/);
});
