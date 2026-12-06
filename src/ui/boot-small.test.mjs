// The small type and the failure line's wrapping, against the reference's own numbers (render/font.mjs textW at 1, play/src/breakline.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { small_w, small_picture, SMALL_H } from './boot-small.mjs';
import { break_lines, build_tag } from './boot-break.mjs';

test('a line is a glyph and a pixel a letter, less the last pixel', () => {
  assert.equal(small_w(''), 0);
  assert.equal(small_w('A'), 5);
  assert.equal(small_w('AB'), 11);
  assert.equal(small_w('A B'), 5 + 1 + 3 + 1 + 5);
});

test('a picture lights the glyph pixels and nothing else', () => {
  const picture = small_picture('I', 0x112233);
  assert.equal(picture.height, SMALL_H);
  assert.equal(picture.width, 3);
  assert.equal(picture.bgra.length, 3 * SMALL_H * 4);
  assert.deepEqual(Array.from(picture.bgra.slice(0, 4)), [0x33, 0x22, 0x11, 255]);   // the top row of the I is lit across
  assert.deepEqual(Array.from(picture.bgra.slice((3 + 1) * 4, (3 + 1) * 4 + 4)), [0x33, 0x22, 0x11, 255]);   // the next row's middle
  assert.equal(picture.bgra[3 * 4 + 3], 0);   // the next row's side stays clear
});

test('an unknown character is drawn as the reference draws it: its stand-in, else a question mark', () => {
  assert.equal(small_w('’'), small_w("'"));
  assert.equal(small_w('é'), small_w('?'));
});

test('the build tag says local where the page has no build', () => {
  assert.equal(build_tag(null), 'build local');
  assert.equal(build_tag({ short: 'abc1234' }), 'build abc1234');
});

test('the detail line: the part, why and the build, wrapped into two lines and the build kept whole', () => {
  const out = break_lines('tile set', 'Failed to fetch tiles.pack', null, small_w, 420);
  assert.deepEqual(out, ['tile set · Failed to fetch tiles.pack · build local']);
  const long = break_lines('part', 'x'.repeat(300), { short: 'abc1234' }, small_w, 420);
  assert.ok(long.length <= 2);
  assert.ok(long[long.length - 1].endsWith('build abc1234'));
  assert.ok(long.every((line) => small_w(line) <= 420));
});
