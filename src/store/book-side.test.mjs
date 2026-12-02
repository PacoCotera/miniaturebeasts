// Unit tests of the Log's rows beside the save: written and read back whole, read by the game they belong to only, a damaged entry reads as none. Run: node --test src/store/book-side.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { book_side_write, book_side_read } from './book-side.mjs';
import { book_new, book_add } from '../state/book.mjs';
import { BOOK_MET, BOOK_MAX, FROM_EAST } from '../data/log.mjs';

function sample() {
  const b = book_new();
  book_add(b, BOOK_MET, 1, 1, 0, 196, FROM_EAST, 94);
  book_add(b, BOOK_MET, 2, 3, 4, 197, 0, 95);
  return b;
}

test('the rows come back as they went', () => {
  const text = book_side_write(sample(), 1790000000000);
  const back = book_new();
  assert.equal(book_side_read(text, 1790000000000, back), 1);
  assert.equal(back.n, 2);
  assert.deepEqual([back.kind[1], back.day[1], back.turn[1], back.part[1], back.cell[1], back.from[1], back.who[1]], [BOOK_MET, 2, 3, 4, 197, 0, 95]);
});

test('a game that began another time reads none of it, and the book is left empty', () => {
  const text = book_side_write(sample(), 1790000000000);
  const back = sample();
  assert.equal(book_side_read(text, 1790000000001, back), 0);
  assert.equal(back.n, 0);
});

test('text that is not an entry reads as none', () => {
  for (const text of ['', 'nope', '{}', '{"v":2,"began":1,"rows":[]}', '{"v":1,"began":1,"rows":"x"}', '{"v":1,"began":1,"rows":[[1,2,3]]}', '{"v":1,"began":1,"rows":[[1,2,3,4,5,6,"a"]]}']) {
    const back = book_new();
    assert.equal(book_side_read(text, 1, back), 0, text);
    assert.equal(back.n, 0);
  }
});

test('an entry with more rows than the book holds reads as none', () => {
  const rows = Array.from({ length: BOOK_MAX + 1 }, () => [1, 1, 1, 0, 0, 0, 0]);
  const back = book_new();
  assert.equal(book_side_read(JSON.stringify({ v: 1, began: 5, rows }), 5, back), 0);
});
