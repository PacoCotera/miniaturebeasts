// Unit tests of the words her prints add (ui/prints-lines.mjs): the line of a read print, a bolted one, one that points to a haunt. Run: node --test src/ui/prints-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prints_read, prints_again } from './prints-lines.mjs';
import { PRINT_SAY_YDAY, PRINT_SAY_BOLTED, PRINT_SAY_WENT, PRINT_SAY_LEFT } from '../data/prints.mjs';
import { loika_name } from '../data/loika-names.mjs';
import { ID_MAX } from '../data/night.mjs';

const names = new Uint8Array(ID_MAX).fill(1);
const name = loika_name(names, 3);
const st = (msg_b) => ({ names, msg_a: 3, msg_b });

test('a print says when she was there, and a read one says her page has it', () => {
  assert.equal(prints_again(st(1)), name + ' was here this morning');
  assert.equal(prints_read(st(1)), name + ' was here this morning · her page has it');
});

test("yesterday's print says yesterday", () => {
  assert.equal(prints_again(st(3 | (1 << PRINT_SAY_YDAY))), name + ' was here yesterday afternoon');
});

test('a print she bolted from says so and nothing of when', () => {
  assert.equal(prints_again(st(2 | (1 << PRINT_SAY_BOLTED))), name + ' was here · she bolted');
});

test('a print that points to a haunt says where she left for and when', () => {
  const bits = 1 | (1 << PRINT_SAY_YDAY) | (1 << PRINT_SAY_WENT) | (1 << PRINT_SAY_LEFT);
  assert.equal(prints_again(st(bits)), name + ' was here yesterday morning and left for the reed bank in the morning');
});
