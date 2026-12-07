// Unit tests of the words her prints add (ui/prints-lines.mjs): the line of a read print, a bolted one, one that points to a haunt. Run: node --test src/ui/prints-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prints_text, prints_haunt, prints_trail } from './prints-lines.mjs';
import { HINT_BED, HINT_SHORE } from '../data/diet.mjs';
import { PRINT_SAY_YDAY, PRINT_SAY_BOLTED, PRINT_SAY_WENT, PRINT_SAY_LEFT, PRINT_SAY_FRESH } from '../data/prints.mjs';
import { loika_name } from '../data/loika-names.mjs';
import { ID_MAX } from '../data/night.mjs';

const names = new Uint8Array(ID_MAX).fill(1);
const name = loika_name(names, 3);
const again = (say) => prints_text(names, 3, say);

test('a print says when she was there, and a read one says her page has it', () => {
  assert.equal(again((1)), name + ' was here this morning');
  assert.equal(prints_text(names, 3, 1 | (1 << PRINT_SAY_FRESH)), name + ' was here this morning · her page has it');
});

test("yesterday's print says yesterday", () => {
  assert.equal(again((3 | (1 << PRINT_SAY_YDAY))), name + ' was here yesterday afternoon');
});

test('a print she bolted from says so and nothing of when', () => {
  assert.equal(again((2 | (1 << PRINT_SAY_BOLTED))), name + ' was here · she bolted');
});

test('a print that points to a haunt says where she left for and when', () => {
  const bits = 1 | (1 << PRINT_SAY_YDAY) | (1 << PRINT_SAY_WENT) | (1 << PRINT_SAY_LEFT);
  assert.equal(again((bits)), name + ' was here yesterday morning and left for the reed bank in the morning');
});

test('the haunt she left is named and empty', () => {
  assert.equal(prints_haunt(HINT_SHORE), 'The shore · empty');
  assert.equal(prints_haunt(HINT_BED), 'Her bed · empty');
  assert.equal(prints_haunt(0), 'Another haunt · empty');
});

test('the card\'s trail line says where her prints lead', () => {
  const bits = 1 | (1 << PRINT_SAY_WENT) | (1 << PRINT_SAY_LEFT);
  assert.equal(prints_trail(names, 3, bits), name + ' has her trail: toward the reed bank');
});
