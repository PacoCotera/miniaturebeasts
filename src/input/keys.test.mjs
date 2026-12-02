// The key codes and their actions: every key the page sends has its action, the Dock control's two included, and a code no key has is none.
// Run: node --test src/input/keys.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM, KEY_CASE, KEY_BACK, KEY_DOCK, KEY_LIFT } from './keys.mjs';
import { ACT_NONE, ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM, ACT_CASE, ACT_BACK, ACT_DOCK, ACT_LIFT } from '../data/codes.mjs';

test('each key is its action, the Dock control\'s two included', () => {
  const pairs = [[KEY_UP, ACT_UP], [KEY_DOWN, ACT_DOWN], [KEY_LEFT, ACT_LEFT], [KEY_RIGHT, ACT_RIGHT], [KEY_CALL, ACT_CALL], [KEY_CONFIRM, ACT_CONFIRM], [KEY_CASE, ACT_CASE], [KEY_BACK, ACT_BACK], [KEY_DOCK, ACT_DOCK], [KEY_LIFT, ACT_LIFT]];
  for (const [key, action] of pairs) assert.equal(keys_action(key), action);
});

test('a code no key has is no action', () => {
  for (const key of [0, 7, 29, 34, 255, -1]) assert.equal(keys_action(key), ACT_NONE);
});
