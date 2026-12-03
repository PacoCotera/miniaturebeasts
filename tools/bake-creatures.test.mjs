import test from 'node:test';
import assert from 'node:assert/strict';
import { loika_by_cell, creature_row, creatures_text, rows_of_places, CREATURES_FORMAT } from './bake-creatures.mjs';
import { side_code, SIDE_ANSWERS, CLOSED_CODES } from './bake-page-ref.mjs';

test('every answer of the page has its code, a cliff answer by its start, and an unknown answer stops the bake', () => {
  for (const [code, text] of SIDE_ANSWERS) assert.equal(side_code(text), code);
  assert.equal(side_code('Cliff · too steep to climb'), 4);
  assert.throws(() => side_code('a new answer'), /no code/);
});

test('the Loikas of a cell: the ids of the kind-0 rows by their cell, in the list\'s order', () => {
  const rows = [[1, 0, 5, 0, 10, 0, 0], [2, 3, 5, 0, 10, 0, 0], [3, 0, 5, 0, 10, 0, 0], [4, 0, 9, 0, 10, 0, 0]];
  const by_cell = loika_by_cell(rows);
  assert.deepEqual(by_cell[5], [1, 3]);
  assert.deepEqual(by_cell[9], [4]);
  assert.equal(by_cell[6], undefined);
});

test('a way is an opening whose side is not closed: open, range and gate sides are ways in', () => {
  const openings = [{ side: 'N' }, { side: 'S' }, { side: 'W' }, { side: 'E' }];
  const row = creature_row(7, undefined, openings, [0, 1, 7, 2]);
  assert.deepEqual(row, { cell: 7, loika: [], ways: [1, 1, 1, 0], sides: [0, 1, 7, 2] });
  for (const code of CLOSED_CODES) assert.equal(creature_row(0, [], [{ side: 'E' }], [0, 0, 0, code]).ways[0], 0);
});

test('the file lists the places in the order of their cells, one key a line', () => {
  const sides = new Uint8Array(8 * 4);
  const places = [{ id: 'g7-b', cell: 4, openings: [] }, { id: 'g7-a', cell: 2, openings: [{ side: 'N' }] }];
  const text = creatures_text(3, rows_of_places(places, [[1, 0, 2, 0, 5, 0, 0]], { sides }));
  const file = JSON.parse(text);
  assert.equal(file.format, CREATURES_FORMAT);
  assert.deepEqual(Object.keys(file.places), ['g7-a', 'g7-b']);
  assert.deepEqual(file.places['g7-a'].loika, [1]);
  assert.ok(text.endsWith('}\n') && text.includes('\n "places": {'));
});
