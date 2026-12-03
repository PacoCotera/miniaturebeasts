import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { grid_for_pack, place_json_bytes } from './place-pack.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../src/store/place.mjs';

// Two place files kept in git (baked/places/): both 24 x 28 with no `fits`; the first has no `raised` either.
const NO_RAISED = 'g7-35-52.json';
const WITH_RAISED = 'g7-35-50.json';
const rec_of = (name) => JSON.parse(readFileSync(new URL('../baked/places/' + name, import.meta.url), 'utf8'));

test('a place file with no raised land gets a layer of zeros, and one with it keeps its own', () => {
  assert.equal(rec_of(NO_RAISED).grid.raised, undefined);
  const grid = grid_for_pack(rec_of(NO_RAISED).grid);
  assert.equal(grid.raised.length, 24 * 28);
  assert.ok(grid.raised.every((v) => v === 0));
  const kept = rec_of(WITH_RAISED).grid;
  assert.equal(grid_for_pack(kept).raised, kept.raised);
});

test('a place file with no fits is one fit, the grid\'s own', () => {
  const grid = grid_for_pack(rec_of(NO_RAISED).grid);
  assert.equal(grid.fits.by.length, 16);
  assert.equal(grid.fits.list.length, 0);
});

test('place_json_bytes is the record in its own bytes, which place_view reads', () => {
  const rec = rec_of(NO_RAISED);
  const bytes = place_json_bytes(rec);
  assert.equal(bytes.byteOffset % 4, 0);
  const place = place_new();
  assert.equal(place_view(bytes, place), PLACE_VIEW_OK);
  assert.equal(place.cell, rec.cell);
  assert.equal(place.raised.length, 24 * 28);
});

test('place_json_bytes keeps no view of the writer\'s buffer: the next place does not change the last', () => {
  const first = place_json_bytes(rec_of(NO_RAISED));
  const copy = Uint8Array.from(first);
  place_json_bytes(rec_of(WITH_RAISED));
  assert.deepEqual(first, copy);
});

test('place_json_bytes throws an Error naming the place and the writer\'s field when the writer refuses', () => {
  const rec = rec_of(NO_RAISED);
  rec.grid.w = 20;
  assert.throws(() => place_json_bytes(rec), (e) => e instanceof Error && e.message.includes(rec.id) && e.message.includes('field'));
});
