// Unit tests of the words of the end of an expedition. Run: node --test src/ui/end-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { end_lines_hint, end_lines_preview, end_lines_mend, end_lines_gave, end_lines_outcome, end_lines_tally_word, end_lines_hold, end_lines_turn, end_lines_crate_has, end_lines_home_outcome } from './end-lines.mjs';
import { END_NOTHING, END_FULL, END_EMPTY, END_SEAL, END_NIGHT, REP_SEALED, REP_WAITED, REP_BREAK, REP_BREAK_WAITED } from '../data/end.mjs';
import { REP_KEPT } from '../data/end.mjs';


test('where the start lies: by the way in a place, by the cells on the map', () => {
  assert.equal(end_lines_hint(3, 0), 'Start · east');
  assert.equal(end_lines_hint(0, 1), 'Start · about 1 cell');
  assert.equal(end_lines_hint(0, 4), 'Start · about 4 cells');
});

test('what End will do is said as the reference says it', () => {
  const out = [];
  end_lines_preview(END_NOTHING, { pods: 0 }, 0, '', out);
  assert.deepEqual(out, ['Nothing explored · the world waits', 'your finds stay in the hold']);
  end_lines_preview(END_SEAL, { pods: 0 }, 0, '', out);
  assert.deepEqual(out, ['Seals the supplies · crate 1 of 3', 'The Station takes it when you dock']);
  end_lines_preview(END_SEAL, { pods: 2 }, 1, '', out);
  assert.equal(out[0], 'Seals two pods + supplies · crate 2 of 3');
  end_lines_preview(END_NIGHT, { pods: 2 }, 0, 'Gale', out);
  assert.deepEqual(out, ['Seals Gale, asleep + one pod + supplies · crate 1 of 3', 'She wakes at the Station']);
  end_lines_preview(END_FULL, { pods: 1 }, 3, 'Gale', out);
  assert.deepEqual(out, ['Bay full · Gale wakes here at first light · dock to empty the bay']);
  end_lines_preview(END_EMPTY, { pods: 0 }, 0, '', out);
  assert.deepEqual(out, []);
});

test('a lost plate adds "Docking mends the Shield" after what End does, except where End waits', () => {
  const out = [];
  end_lines_preview(END_EMPTY, { pods: 0 }, 0, '', out);
  end_lines_mend(END_EMPTY, out);
  assert.deepEqual(out, ['Docking mends the Shield']);
  end_lines_preview(END_NOTHING, { pods: 0 }, 0, '', out);
  end_lines_mend(END_NOTHING, out);
  assert.equal(out.includes('Docking mends the Shield'), false);
});

test('the sealed screen says what the days gave and what the crate holds', () => {
  assert.equal(end_lines_gave({ days: 1, places: 3 }), '1 day · 3 places walked');
  assert.equal(end_lines_gave({ days: 2, places: 1 }), '2 days · 1 place walked');
  assert.equal(end_lines_gave({ days: 0, places: 2 }), 'days not known · 2 places walked');
  const out = { head: '', gave: '', lines: [] };
  end_lines_outcome({ kind: REP_SEALED, number: 1, days: 1, places: 1, tier: 1, data: 0, acts: 1 }, 1, out, null);
  assert.equal(out.head, 'Sealed');
  assert.deepEqual(out.lines, ['Expedition 1 · one pod and supplies', '+0 Data · starter place · 1 creature act']);
  end_lines_outcome({ kind: REP_WAITED, number: 1, days: 1, places: 0, tier: 0, data: 0, acts: 0 }, 0, out, null);
  assert.equal(out.head, 'Nothing explored');
  // the break's card, letter for letter (index.html :7375-7378)
  const rep = { kind: REP_BREAK, number: 1, days: 1, places: 2, tier: 1, data: 0, acts: 0 };
  end_lines_outcome(rep, 0, out, { dark_pods: 2, dark_mat: [3, 0, 2] });
  assert.equal(out.head, 'The Probe broke');
  assert.equal(out.gave, '');
  assert.deepEqual(out.lines, ['Two pods lie where it broke.', 'Lost: 3 Energy, 2 Essence', 'Docking mends the Probe for free.']);
  end_lines_outcome(rep, 0, out, { dark_pods: 1, dark_mat: [0, 0, 0] });
  assert.deepEqual(out.lines, ['One pod lies where it broke.', 'Lost: nothing', 'Docking mends the Probe for free.']);
  end_lines_outcome({ ...rep, kind: REP_BREAK_WAITED }, 0, out, { dark_pods: 0, dark_mat: [0, 1, 0] });
  assert.deepEqual(out.lines, ['Nothing was in the hold.', 'Lost: 1 Data', 'Docking mends the Probe for free.']);
  assert.equal(end_lines_hold(0, ' and ', 'supplies'), 'supplies');
  assert.equal(end_lines_tally_word(0, 1), 'pod');
  assert.equal(end_lines_tally_word(2, 0), 'pages');
  assert.equal(end_lines_turn(0), 'World turn 1');
});

test('a crate with a cassette says it: the preview, the card, the Case\'s label and the card after the dock; a crate with none is as it was', () => {
  const out = [];
  end_lines_preview(END_SEAL, { pods: 0, cass: 2, supplies: 0 }, 0, '', out);
  assert.deepEqual(out, ['Seals 2 cassettes · crate 1 of 3', 'The Station takes it when you dock']);
  end_lines_preview(END_SEAL, { pods: 0, cass: 2, supplies: 1 }, 0, '', out);
  assert.equal(out[0], 'Seals the supplies + 2 cassettes · crate 1 of 3');
  end_lines_preview(END_SEAL, { pods: 1, cass: 1, supplies: 0 }, 0, '', out);
  assert.equal(out[0], 'Seals one pod + supplies + 1 cassette · crate 1 of 3');
  const alone = { kind: REP_SEALED, number: 1, days: 1, places: 2, tier: 1, data: 0, acts: 0, cass: 1 };
  const card = { head: '', lines: [] };
  end_lines_outcome(alone, 0, card, null);
  assert.deepEqual([card.head, card.lines[0]], ['Sealed', 'Expedition 1 · 1 cassette']);
  end_lines_outcome({ ...alone, cass: 0 }, 0, card, null);
  assert.equal(card.lines[0], 'Expedition 1 · supplies');
  end_lines_outcome({ ...alone, data: 3, cass: 2 }, 1, card, null);
  assert.deepEqual(card.lines.slice(0, 2), ['Expedition 1 · one pod and supplies', '+ 2 cassettes']);
  end_lines_outcome({ ...alone, cass: 2 }, 0, card, null, { supplies: 1 });
  assert.deepEqual(card.lines.slice(0, 2), ['Expedition 1 · supplies', '+ 2 cassettes']);
  const dark = { ...alone, kind: REP_BREAK, cass: 0 };
  end_lines_outcome(dark, 0, card, { dark_pods: 0, dark_mat: [0, 0, 0] }, { satchel: 3 });
  assert.equal(card.lines[0], '3 cassettes ride in the satchel.');
  end_lines_outcome({ ...alone, kind: REP_KEPT, cass: 0 }, 0, card, null, { satchel: 1 });
  assert.equal(card.lines[card.lines.length - 1], '1 cassette rides in the satchel.');
  const bay = { pod_n: [0], mat: [0, 0, 0], cass_n: [3], num: [1] };
  assert.equal(end_lines_crate_has(bay, 0), '3 cassettes');
  end_lines_home_outcome(alone, card);
  assert.deepEqual(card.lines, ['Your crate is at the Station.', 'Expedition 1 · 1 cassette']);
});
