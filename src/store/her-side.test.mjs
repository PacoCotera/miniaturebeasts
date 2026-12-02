// Unit tests of the entry beside the save that keeps when and where each Loika was met (step 11a): it round-trips, belongs to the game that began at its time, and a broken entry reads as none.
// Run: node --test src/store/her-side.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { her_side_write, her_side_read, HERSIDE_VERSION } from './her-side.mjs';
import { her_new, her_met_put } from '../state/her.mjs';

test('what is written reads back the same for the same game', () => {
  const a = her_new();
  her_met_put(a, 3, 2, 7, 1, 90, 2);
  her_met_put(a, 12, 1, 1, 0, 85, 0);
  const text = her_side_write(a, 1000);
  const b = her_new();
  assert.equal(her_side_read(text, 1000, b), 1);
  assert.deepEqual(Array.from(b.day), Array.from(a.day));
  assert.deepEqual(Array.from(b.turn), Array.from(a.turn));
  assert.deepEqual(Array.from(b.part), Array.from(a.part));
  assert.deepEqual(Array.from(b.cell), Array.from(a.cell));
  assert.deepEqual(Array.from(b.from), Array.from(a.from));
});

test('a game that began another time reads none of it', () => {
  const a = her_new();
  her_met_put(a, 3, 2, 7, 1, 90, 2);
  const b = her_new();
  her_met_put(b, 5, 1, 1, 1, 1, 1);
  assert.equal(her_side_read(her_side_write(a, 1000), 2000, b), 0);
  assert.equal(b.day[3], 0);
  assert.equal(b.day[5], 0);
});

test('a broken or foreign entry reads as none and leaves nothing half read', () => {
  const b = her_new();
  assert.equal(her_side_read('', 1, b), 0);
  assert.equal(her_side_read('not json', 1, b), 0);
  assert.equal(her_side_read('null', 1, b), 0);
  assert.equal(her_side_read(JSON.stringify({ v: HERSIDE_VERSION + 1, began: 1, rows: [] }), 1, b), 0);
  assert.equal(her_side_read(JSON.stringify({ v: HERSIDE_VERSION, began: 1, rows: [[3, 1, 1, 1, 1, 1], [3, 1.5, 1, 1, 1, 1]] }), 1, b), 0);
  assert.equal(b.day[3], 0);
  assert.equal(her_side_read(JSON.stringify({ v: HERSIDE_VERSION, began: 1, rows: [[999, 1, 1, 1, 1, 1]] }), 1, b), 0);
  assert.equal(her_side_read(JSON.stringify({ v: HERSIDE_VERSION, began: 1, rows: [[3, 1, 1]] }), 1, b), 0);
});
