// Unit tests of the words of the end of an expedition. Run: node --test src/ui/end-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { end_lines_hint, end_lines_preview, end_lines_gave, end_lines_outcome, end_lines_tally_word, end_lines_hold, end_lines_turn } from './end-lines.mjs';
import { END_NOTHING, END_FULL, END_EMPTY, END_SEAL, END_NIGHT, REP_SEALED, REP_WAITED } from '../data/end.mjs';

test('where the start lies: by the way in a place, by the cells on the map', () => {
  assert.equal(end_lines_hint(3, 0), 'Start · east');
  assert.equal(end_lines_hint(0, 1), 'Start · about 1 cell');
  assert.equal(end_lines_hint(0, 4), 'Start · about 4 cells');
});

test('what End will do is said as the reference says it', () => {
  const out = [];
  end_lines_preview(END_NOTHING, 0, 0, '', out);
  assert.deepEqual(out, ['Nothing explored · the world waits', 'your finds stay in the hold']);
  end_lines_preview(END_SEAL, 0, 0, '', out);
  assert.deepEqual(out, ['Seals the supplies · crate 1 of 3', 'The Station takes it when you dock']);
  end_lines_preview(END_SEAL, 2, 1, '', out);
  assert.equal(out[0], 'Seals two pods + supplies · crate 2 of 3');
  end_lines_preview(END_NIGHT, 2, 0, 'Gale', out);
  assert.deepEqual(out, ['Seals Gale, asleep + one pod + supplies · crate 1 of 3', 'She wakes at the Station']);
  end_lines_preview(END_FULL, 1, 3, 'Gale', out);
  assert.deepEqual(out, ['Bay full · Gale wakes here at first light · dock to empty the bay']);
  end_lines_preview(END_EMPTY, 0, 0, '', out);
  assert.deepEqual(out, []);
});

test('the sealed screen says what the days gave and what the crate holds', () => {
  assert.equal(end_lines_gave({ days: 1, places: 3, habits: 0 }), '1 day · 3 places walked');
  assert.equal(end_lines_gave({ days: 2, places: 1, habits: 1 }), '2 days · 1 place walked · 1 habit noted');
  const out = { head: '', gave: '', lines: [] };
  end_lines_outcome({ kind: REP_SEALED, n: 1, days: 1, places: 1, habits: 0, tier: 1, data: 0, acts: 1 }, 1, out);
  assert.equal(out.head, 'Sealed');
  assert.deepEqual(out.lines, ['Expedition 1 · one pod and supplies', '+0 Data · starter place · 1 creature act']);
  end_lines_outcome({ kind: REP_WAITED, n: 1, days: 1, places: 0, habits: 0, tier: 0, data: 0, acts: 0 }, 0, out);
  assert.equal(out.head, 'Nothing explored');
  assert.equal(end_lines_hold(0, ' and ', 'supplies'), 'supplies');
  assert.equal(end_lines_tally_word(0, 1), 'pod');
  assert.equal(end_lines_tally_word(2, 0), 'pages');
  assert.equal(end_lines_turn(0), 'World turn 1');
});
