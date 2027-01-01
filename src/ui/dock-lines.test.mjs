// The words of the dock, the reference's own: the Station's line when it has taken the crates, and the freeze's.
// Run: node --test src/ui/dock-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { status_new } from '../rules/status.mjs';
import { lines_message } from './lines.mjs';
import { MSG_STATION_HAS, MSG_DOCK_TEACH, MSG_DOCKED } from '../data/codes.mjs';

const say = (kind, arg) => lines_message({ ...status_new(), msg_kind: kind, msg_a: arg, msg_b: 0 }, 'meadow');

test('the Station has them: pods in the crates, one pod, or the supplies alone', () => {
  assert.equal(say(MSG_STATION_HAS, 2), 'The Station has them · 2 pods');
  assert.equal(say(MSG_STATION_HAS, 1), 'The Station has them · 1 pod');
  assert.equal(say(MSG_STATION_HAS, 0), 'The Station has them · the supplies');
});

test('the start map points at the Dock key when a crate waits, and the freeze says why the field is paused', () => {
  assert.equal(say(MSG_DOCK_TEACH, 0), 'Below: Dock the Companion');
  assert.equal(say(MSG_DOCKED, 1), 'Docked · lift to go on');
});
