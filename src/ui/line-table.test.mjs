// Every message and check code has its words: a text or a composer, and none says nothing but the codes that are meant to (none).
// Run: node --test src/ui/line-table.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as codes from '../data/codes.mjs';
import { status_new } from '../rules/status.mjs';
import { lines_check, lines_message } from './lines.mjs';
import { CHECK_TEXT, MSG_TEXT, MSG_COMPOSE } from './line-table.mjs';

test('the tables are as long as the codes', () => {
  assert.equal(CHECK_TEXT.length, codes.CHECK_COUNT);
  assert.equal(MSG_TEXT.length, codes.MSG_COUNT);
  assert.equal(MSG_COMPOSE.length, codes.MSG_COUNT);
});

test('every check code but none has a label, and none has none', () => {
  for (const name of Object.keys(codes).filter((key) => key.startsWith('CHECK_') && key !== 'CHECK_COUNT')) {
    const code = codes[name];
    const st = { ...status_new(), check: code };
    if (code === codes.CHECK_NONE) assert.equal(lines_check(st), '', name);
    else assert.notEqual(lines_check(st), '', name);
  }
});

test('a stone that is only warm says its Energy, a charged one its charge', () => {
  const st = { ...status_new(), check: codes.CHECK_TAKE_CHARGE };
  assert.equal(lines_check({ ...st, check_a: 0 }), 'Take the charge');
  assert.equal(lines_check({ ...st, check_a: 1 }), 'Take its Energy');
});

test('every message code but none has a line, a text or a composer, never both', () => {
  const live = (key) => key.startsWith('MSG_') && key !== 'MSG_COUNT' && key !== 'MSG_RETIRED_67';   // 67 says nothing
  const names = Object.keys(codes).filter(live);
  for (const name of names) {
    const code = codes[name];
    const st = { ...status_new(), msg_kind: code, msg_a: 1, msg_b: 3 };   // one thing of the first kind in sight, the place explored: every line has a word to say
    if (code === codes.MSG_NONE) { assert.equal(lines_message(st, 'meadow'), '', name); continue; }
    assert.notEqual(lines_message(st, 'meadow'), '', name);
    assert.ok(MSG_TEXT[code] === '' || MSG_COMPOSE[code] === null, name + ' has both a text and a composer');
  }
});

// Saves hold the message numbers (held_kind): they stay as they were, and the retired 67 says nothing.
test('the message numbers of saved games stay: 78 is still settled, the retired 67 says nothing', () => {
  const numbers = [codes.MSG_SETTLED, codes.MSG_LEE, codes.MSG_TEACH_WARM, codes.MSG_NO_WAY_BACK, codes.MSG_POD_OPENED, codes.MSG_COUNT];
  assert.deepEqual(numbers, [78, 113, 114, 133, 134, 135]);
  assert.equal(lines_message({ ...status_new(), msg_kind: codes.MSG_RETIRED_67, msg_a: 1, msg_b: 3 }, 'meadow'), '');
});
