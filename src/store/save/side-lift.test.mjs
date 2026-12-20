// Unit tests of the one-time lift of the two keys kept beside the save before format 17 (side-lift.mjs): the Log's rows and her met rows
// come into the record, as the places' lands; an entry of another game,
// a broken text or a row with a code the game has no word for leaves the record's rows empty. Run: node --test
// src/store/save/side-lift.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { pages_new } from './record-pages.mjs';
import { side_lift } from './side-lift.mjs';
import { MAP_CELLS } from '../../data/save-limits.mjs';
import { ID_MAX } from '../../data/night.mjs';
import { BOOK_MET, FROM_EAST } from '../../data/log.mjs';

const BEGAN = 1790000000000;
const realm = { land: Uint8Array.from({ length: MAP_CELLS }, (_, c) => c % 4) };
const book_text = (rows, began = BEGAN) => JSON.stringify({ v: 1, began, rows });
const her_text = (rows, began = BEGAN) => JSON.stringify({ v: 1, began, rows });
const fresh = () => { const rec = save_new(); rec.began = BEGAN; return rec; };

test('the Log\'s rows and her met rows of the game come into the record, the cell of each as its land', () => {
  const rec = fresh();
  const taken = side_lift(rec, realm, book_text([[BOOK_MET, 2, 7, 1, 197, FROM_EAST, 94], [BOOK_MET, 2, 9, 3, 198, 0, 95]]), her_text([[94, 2, 7, 1, 197, FROM_EAST]]));
  assert.equal(taken, 2);
  assert.equal(rec.book_n, 2);
  assert.deepEqual([rec.book_kind[0], rec.book_day[0], rec.book_turn[0], rec.book_part[0], rec.book_land[0], rec.book_from[0], rec.book_who[0]], [BOOK_MET, 2, 7, 1, 197 % 4, FROM_EAST, 94]);
  assert.equal(rec.book_land[1], 198 % 4);
  assert.deepEqual([rec.her_day[94], rec.her_turn[94], rec.her_part[94], rec.her_land[94], rec.her_from[94]], [2, 7, 1, 197 % 4, FROM_EAST]);
  assert.equal(rec.her_day[95], 0);
});

test('a key that was not there lifts nothing', () => {
  const rec = fresh();
  assert.equal(side_lift(rec, realm, null, null), 0);
  assert.deepEqual(rec, fresh());
});

test('an entry of another game, a broken text, a row of the wrong shape or a cell off the map is not lifted', () => {
  const row = [BOOK_MET, 1, 1, 0, 5, 0, 9];
  for (const text of [book_text([row], BEGAN + 1), 'not json', 'null', book_text([row.slice(1)]), book_text([[...row.slice(0, 4), 1.5, 0, 9]]), book_text([[...row.slice(0, 4), MAP_CELLS, 0, 9]]), JSON.stringify({ v: 2, began: BEGAN, rows: [row] })]) {
    const rec = fresh();
    assert.equal(side_lift(rec, realm, text, null), 0, text);
    assert.equal(rec.book_n, 0);
  }
  const rec = fresh();
  assert.equal(side_lift(rec, realm, null, her_text([[ID_MAX, 1, 1, 0, 5, 0]])), 0);
  assert.ok(rec.her_day.every((v) => v === 0));
});

test('a row with a kind, a part of day or a flag the game has no word for leaves both empty', () => {
  for (const bad of [[9, 1, 1, 0, 5, 0, 9], [BOOK_MET, 1, 1, 7, 5, 0, 9], [BOOK_MET, 1, 1, 0, 5, 9, 9]]) {
    const rec = fresh();
    assert.equal(side_lift(rec, realm, book_text([bad]), her_text([[9, 1, 1, 0, 5, 0]])), 0);
    assert.deepEqual({ book_n: rec.book_n, her: Array.from(rec.her_day).some((v) => v !== 0) }, { book_n: 0, her: false });
    assert.deepEqual({ ...rec, ...pages_new() }, rec);
  }
});
