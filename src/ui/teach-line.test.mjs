// Unit test of the fruit teaching line's words: the long form while the line is at most 44 letters, else the short one.
// Run: node --test src/ui/teach-line.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { status_new } from '../rules/status.mjs';

// A status with a name table of its own (a new one holds none: status_fill points it at the game's).
function status_named() {
  const st = status_new();
  st.names = new Uint16Array(64);
  return st;
}

import { MSG_TEACH_FRUIT } from '../data/codes.mjs';
import { LOIKA_NAMES } from '../data/loika-names.mjs';
import { lines_message } from './lines.mjs';

function say(name) {
  const st = status_named();
  st.msg_kind = MSG_TEACH_FRUIT;
  st.msg_a = 1;
  st.names[1] = LOIKA_NAMES.indexOf(name) + 1;
  return lines_message(st, 'meadow');
}

test('a short name takes the long form, a longer one the short form', () => {
  assert.equal(say('Reed'), 'Fruit from a bush · Reed eats from your hand');
  assert.equal(say('Mallow'), 'Mallow eats fruit · pick it from a bush');
});
