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

test('every message code but none has a line, a text or a composer, never both', () => {
  for (const name of Object.keys(codes).filter((key) => key.startsWith('MSG_') && key !== 'MSG_COUNT')) {
    const code = codes[name];
    const st = { ...status_new(), msg_kind: code, msg_a: 1, msg_b: 3 };   // one thing of the first kind in sight, the place explored: every line has a word to say
    if (code === codes.MSG_NONE) { assert.equal(lines_message(st, 'meadow'), '', name); continue; }
    assert.notEqual(lines_message(st, 'meadow'), '', name);
    assert.ok(MSG_TEXT[code] === '' || MSG_COMPOSE[code] === null, name + ' has both a text and a composer');
  }
});
