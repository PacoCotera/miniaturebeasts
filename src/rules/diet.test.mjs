// Unit tests of the diet line's form and the act tag's form (rules/diet.mjs); the words are checked against
// the reference by parity/check-words-diet.mjs. Run: node --test src/rules/diet.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { diet_code, act_code } from './diet.mjs';
import { CAP } from '../data/hold.mjs';
import { DIET_UNKNOWN, DIET_EATS_FRUIT, DIET_DEW, DIET_NO_FRUIT, DIET_DEW_SETTLES, DIET_DEW_FOG, DIET_FORM } from '../data/diet.mjs';
import { TAG_NONE, TAG_DATA, TAG_FULL } from '../data/diet.mjs';
import { SP_SETTLE, SETTLE_NONE, SETTLE_BURROW, SETTLE_ANY, SETTLE_FOG } from '../data/species.mjs';

test('the diet line: unknown until identified; a kind that eats says so; a drinker settles in the long form only', () => {
  assert.equal(diet_code(0, 0, 1), DIET_UNKNOWN);
  assert.equal(diet_code(0, 1, 0), DIET_UNKNOWN);
  assert.equal(diet_code(1, 0, 0), DIET_EATS_FRUIT);   // Loika
  assert.equal(diet_code(1, 0, 1), DIET_EATS_FRUIT);
  assert.equal(diet_code(1, 1, 0), DIET_DEW);          // Tuikis
  assert.equal(diet_code(1, 1, 1), DIET_DEW_SETTLES);
  assert.equal(diet_code(1, 16, 1), DIET_DEW_SETTLES); // Wickle
  assert.equal(diet_code(1, 19, 1), DIET_EATS_FRUIT);  // Tuliko
});

test('Peplos settles in fog only; a kind out of the table has no line', () => {
  assert.equal(diet_code(1, 11, 0), DIET_DEW);
  assert.equal(diet_code(1, 11, 1), DIET_DEW_FOG);
  assert.equal(diet_code(1, 20, 1), DIET_UNKNOWN);
  assert.equal(diet_code(1, -1, 1), DIET_UNKNOWN);
  assert.equal(DIET_FORM[0], DIET_NO_FRUIT);           // a kind that neither eats nor drinks: no kind has it yet
});

// The forms below were written down from a run at the start commit, before the species table: a burrow and anywhere give one "settles" form.
test('the settle code: a burrow (1), anywhere (16), fog (11) and never (0) give the line\'s forms as before the table', () => {
  assert.equal(SP_SETTLE[1], SETTLE_BURROW);
  assert.equal(SP_SETTLE[16], SETTLE_ANY);
  assert.equal(SP_SETTLE[11], SETTLE_FOG);
  assert.equal(SP_SETTLE[3], SETTLE_NONE);
  assert.equal(diet_code(1, 1, 1), DIET_DEW_SETTLES);
  assert.equal(diet_code(1, 16, 1), DIET_DEW_SETTLES);
  assert.equal(diet_code(1, 11, 1), DIET_DEW_FOG);
  assert.equal(diet_code(1, 11, 0), DIET_DEW);
  assert.equal(diet_code(1, 3, 1), DIET_EATS_FRUIT);   // a kind that never settles and eats
  assert.equal(act_code(1, 1, 0, 0), TAG_DATA);
  assert.equal(act_code(1, 16, 0, 0), TAG_DATA);
  assert.equal(act_code(1, 3, 0, 0), TAG_NONE);
});

test('the act tag: +1 Data while the act is open and the hold has room, the full line at the cap, nothing once paid', () => {
  assert.equal(act_code(1, 1, 0, 0), TAG_DATA);
  assert.equal(act_code(1, 1, 0, CAP - 1), TAG_DATA);
  assert.equal(act_code(1, 1, 0, CAP), TAG_FULL);
  assert.equal(act_code(1, 1, 1, 0), TAG_NONE);
  assert.equal(act_code(1, 1, 1, CAP), TAG_NONE);
  assert.equal(act_code(1, 11, 0, 3), TAG_DATA);
});

test('the act tag says nothing for an unidentified kind, a kind that eats (it pays no Data) or a kind with no act', () => {
  assert.equal(act_code(0, 1, 0, 0), TAG_NONE);
  assert.equal(act_code(1, 0, 0, 0), TAG_NONE);
  assert.equal(act_code(1, 3, 0, CAP), TAG_NONE);
  assert.equal(act_code(1, 25, 0, 0), TAG_NONE);
});
