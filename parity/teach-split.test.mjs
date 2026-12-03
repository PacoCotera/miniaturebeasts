import { test } from 'node:test';
import assert from 'node:assert/strict';
import { message_split, message_columns } from './teach-split.mjs';
import { MSG_TEACH_FRUIT, MSG_TEACH_GO, MSG_NONE } from '../src/data/codes.mjs';

// A made-up status record and words: the kind says which words the box shows.
const words = (st) => (st.msg_kind === MSG_TEACH_FRUIT ? 'Mallow eats fruit' : st.msg_kind === MSG_NONE ? '' : 'heard that');
const differing = (cols) => cols.filter(([, want, got]) => JSON.stringify(want) !== JSON.stringify(got)).map(([name]) => name);

test('a standing line on the rewrite side only is reported in teach and not in message', () => {
  const cols = message_columns('', '', message_split({ msg_kind: MSG_TEACH_FRUIT }, words));
  assert.deepEqual(differing(cols), ['teach']);
});

test('a standing line on the reference side only is reported in teach and not in message', () => {
  const cols = message_columns('', 'Mallow eats fruit', message_split({ msg_kind: MSG_NONE }, words));
  assert.deepEqual(differing(cols), ['teach']);
});

test('the same standing line on both sides matches in both columns', () => {
  const cols = message_columns('', 'Mallow eats fruit', message_split({ msg_kind: MSG_TEACH_FRUIT }, words));
  assert.deepEqual(differing(cols), []);
});

test('a press note is compared in message, and the line it covers is not in teach', () => {
  const cols = message_columns('heard that', '', message_split({ msg_kind: 3 }, words));
  assert.deepEqual(differing(cols), []);
  assert.deepEqual(differing(message_columns('settles again', '', message_split({ msg_kind: 3 }, words))), ['message']);
});

test('the reach view\'s "go in" line is a standing line too: reported in teach, not in message', () => {
  const go_words = (st) => (st.msg_kind === MSG_TEACH_GO ? 'Press to go in' : '');
  const cols = message_columns('', '', message_split({ msg_kind: MSG_TEACH_GO }, go_words));
  assert.deepEqual(differing(cols), ['teach']);
});

test('a recording made without a frame has no teach column', () => {
  const cols = message_columns('', undefined, message_split({ msg_kind: MSG_TEACH_FRUIT }, words));
  assert.deepEqual(cols.map(([name]) => name), ['message']);
  assert.deepEqual(differing(cols), []);
});
