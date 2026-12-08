// Unit tests of state/own-marks.mjs (docs/map.md): a mark stands where it was dropped, the newest last; a ninth takes the place of
// the oldest; a new shape on a tile that holds a mark replaces it; and what he keeps is saved and read back (format 42).
// Run: node --test src/state/own-marks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { own_marks_new, own_marks_put } from './own-marks.mjs';
import { load_map, write_map } from './restore-map.mjs';
import { game_new } from './game.mjs';
import { save_new } from '../store/save/record.mjs';
import { codec_write, codec_read } from '../store/save/codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../data/save-limits.mjs';
import { MARKS_MAX, MARK_DISC, MARK_SQUARE, MARK_TRIANGLE, MARK_CROSS } from '../data/map.mjs';

const stand = (marks) => Array.from({ length: marks.count }, (_, i) => [marks.cell[i], marks.tile_x[i], marks.tile_y[i], marks.shape[i]]);

test('marks stand oldest first, one slot each', () => {
  const marks = own_marks_new();
  assert.equal(own_marks_put(marks, 154, 3, 4, MARK_DISC), 0);
  assert.equal(own_marks_put(marks, 155, 5, 6, MARK_CROSS), 0);
  assert.deepEqual(stand(marks), [[154, 3, 4, MARK_DISC], [155, 5, 6, MARK_CROSS]]);
});

test('a ninth mark takes the place of the oldest, the order kept', () => {
  const marks = own_marks_new();
  for (let i = 0; i < MARKS_MAX; i++) assert.equal(own_marks_put(marks, 100 + i, i, i, i % 4), 0);
  assert.equal(marks.count, MARKS_MAX);
  assert.equal(own_marks_put(marks, 200, 9, 9, MARK_SQUARE), 1);
  assert.equal(marks.count, MARKS_MAX);
  assert.deepEqual(stand(marks)[0], [101, 1, 1, 1]);
  assert.deepEqual(stand(marks)[MARKS_MAX - 1], [200, 9, 9, MARK_SQUARE]);
  for (let i = 0; i < 5; i++) own_marks_put(marks, 300 + i, 0, 0, MARK_DISC);
  assert.deepEqual(stand(marks).map((mark) => mark[0]), [106, 107, 200, 300, 301, 302, 303, 304], 'five more: the five oldest went');
});

test('a new shape on a tile that holds a mark replaces it and takes nothing else away', () => {
  const marks = own_marks_new();
  for (let i = 0; i < MARKS_MAX; i++) own_marks_put(marks, 100 + i, i, i, MARK_DISC);
  assert.equal(own_marks_put(marks, 103, 3, 3, MARK_TRIANGLE), 0, 'room was made by the old mark on that tile');
  assert.equal(marks.count, MARKS_MAX);
  assert.deepEqual(stand(marks)[MARKS_MAX - 1], [103, 3, 3, MARK_TRIANGLE]);
  assert.equal(stand(marks).filter((mark) => mark[0] === 103).length, 1);
  assert.equal(stand(marks)[0][0], 100, 'the oldest still stands');
});

test('his marks go into the record and come back from it, and a text of the record round-trips them', () => {
  const game = game_new();
  own_marks_put(game.own_marks, 154, 3, 4, MARK_DISC);
  own_marks_put(game.own_marks, 155, 23, 27, MARK_CROSS);
  const rec = save_new();
  write_map(rec, game);
  assert.equal(rec.mark_count, 2);
  const text = codec_read(codec_write(rec));
  assert.equal(text.err, SAVE_OK);
  assert.equal(text.record.format, SAVE_FORMAT);
  const back = game_new();
  load_map(text.record, back);
  assert.deepEqual(stand(back.own_marks), stand(game.own_marks));
});

test('a record that holds a mark that is no place, no shape or no tile is refused', () => {
  const game = game_new();
  own_marks_put(game.own_marks, 154, 3, 4, MARK_DISC);
  const rec = save_new();
  write_map(rec, game);
  for (const [field, value] of [['mark_cell', 320], ['mark_shape', 4], ['mark_x', 28], ['mark_y', 32]]) {
    const bad = save_new();
    write_map(bad, game);
    bad[field][0] = value;
    assert.notEqual(codec_read(codec_write(bad)).err, SAVE_OK, field);
  }
});
