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

// The check button held while it is a rest (input/rest-hold.mjs, owner idea 232): the gaps shrink to about 12 a second, and the hold
// goes on only while nothing is new; a tap is one press (the platform repeats only while the key is down).
import { rest_gap, rest_sig } from './rest-hold.mjs';
import { CHECK_STILL, CHECK_KEEP_TO, CHECK_TAKE_FIND, MSG_NOTHING_MOVING, MSG_WAIT_WORDS, MSG_HAB_TELL, MSG_KEPT, MSG_EASE_SAY, MSG_PUSH_FIND,
  MSG_STRUCK_AGAIN } from '../data/codes.mjs';
import { KEEP_TELL, KEEP_WARN, EASE_SAY_STAYED, EASE_SAY_SETTLED } from '../data/ease.mjs';

const rest_fixture = () => ({
  status: { check: CHECK_STILL, part: 4, wx: { lvl: 3 }, msg_kind: MSG_NOTHING_MOVING },
  game: { dock: { exp_shield: 3 }, hold: { mat: [7, 0, 0] }, rest: { on: 0 } },
});

test('a held rest repeats quicker and quicker down to about 12 a second', () => {
  assert.ok(rest_gap(1) > rest_gap(2) && rest_gap(2) > rest_gap(3));
  assert.equal(rest_gap(50), rest_gap(20));
  assert.ok(Math.abs(1000 / rest_gap(50) - 12) < 1);
});

test('a held rest goes on while the press changes nothing but the clock', () => {
  const { status, game } = rest_fixture();
  const was = rest_sig(status, game, 0);
  assert.ok(was >= 0);
  assert.equal(rest_sig(status, game, 1), was);
  status.check = CHECK_KEEP_TO;
  assert.ok(rest_sig(status, game, 0) >= 0, 'Keep still until a part is a rest too');
});

test('a held rest goes on through what a wait says of the weather and the creatures in sight', () => {
  const f = rest_fixture();
  const was = rest_sig(f.status, f.game, 0);
  f.status.msg_kind = MSG_WAIT_WORDS;
  assert.equal(rest_sig(f.status, f.game, 1), was);
});

test('a held rest goes on through a rest at camp and through the lines of what creatures and the weather do', () => {
  const f = rest_fixture();
  const was = rest_sig(f.status, f.game, 0);
  f.game.rest.on = 1;
  assert.equal(rest_sig(f.status, f.game, 1), was, 'the camp rest the hold began does not end it');
  const quiet = [[MSG_HAB_TELL, 0, 0], [MSG_KEPT, KEEP_TELL, 0], [MSG_EASE_SAY, 0, EASE_SAY_SETTLED]];
  for (const [kind, a, b] of quiet) {
    Object.assign(f.status, { msg_kind: kind, msg_a: a, msg_b: b });
    assert.equal(rest_sig(f.status, f.game, 1), was);
  }
});

test('a held rest stops on a line that gives or warns, a part turning, the weather level changing, a changed button, the Shield or the Energy', () => {
  const stops = [
    (f) => { f.status.msg_kind = MSG_PUSH_FIND; },
    (f) => { f.status.msg_kind = MSG_STRUCK_AGAIN; },
    (f) => { Object.assign(f.status, { msg_kind: MSG_KEPT, msg_a: KEEP_WARN }); },
    (f) => { Object.assign(f.status, { msg_kind: MSG_EASE_SAY, msg_b: EASE_SAY_STAYED }); },
    (f) => { f.status.part = 5; },
    (f) => { f.status.wx.lvl = 2; },
    (f) => { f.status.check = CHECK_TAKE_FIND; },
    (f) => { f.game.dock.exp_shield = 2; },
    (f) => { f.game.hold.mat[0] = 8; },
  ];
  for (const change of stops) {
    const f = rest_fixture();
    const was = rest_sig(f.status, f.game, 0);
    change(f);
    assert.notEqual(rest_sig(f.status, f.game, 1), was);
  }
});

test('a button that is not a rest is no rest to hold', () => {
  assert.equal(rest_sig({ check: CHECK_TAKE_FIND, part: 0, msg_kind: 0 }, rest_fixture().game, 0), -1);
});
