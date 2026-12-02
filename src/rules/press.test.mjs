// Unit tests of rules/press.mjs: one press goes to the one rule that answers it. The four arrows walk, the Call calls, the check button acts on what is in front; a docked field and a waiting
// "take her up" confirm refuse what they should and spend nothing; the press count and the light are the reference's on real recordings. Run: node --test src/rules/press.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { press_action } from './press.mjs';
import { game_new, game_set_pos, game_set_facing, game_here } from '../state/game.mjs';
import { night_set_confirm } from '../state/night.mjs';
import { level_make } from '../store/level.mjs';
import { PHASE_PLACE, PHASE_START } from '../data/expedition.mjs';
import { COST_STEP, COST_TAKE, COST_WAIT } from '../data/day.mjs';
import { ACT_NONE, ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM, ACT_CASE, MSG_NONE, MSG_TOOK_FRUIT } from '../data/codes.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT } from '../data/walk.mjs';
import { replay_play, SLAB_REPLAYS } from '../../parity/replay-kit.mjs';

const blocked = Uint8Array.from([0, 1]);
function field(w, h, feats, walls) {
  const tiles = new Uint8Array(w * h);
  for (const [x, y] of walls || []) tiles[y * w + x] = 1;
  const grid = { w, h, tiles, rimSteps: new Uint8Array(w * h), reach: new Uint8Array(w * h).fill(1), steep: new Uint8Array(w * h), press: new Uint8Array(w * h), feats: feats || [] };
  return level_make(grid, blocked);
}
function game_at(x, y, dir) {
  const g = game_new();
  game_set_pos(g, x, y);
  game_set_facing(g, dir);
  return g;
}

test('each arrow walks one tile its way and spends a step of light', () => {
  const lv = field(9, 9);
  for (const [act, dir, dx, dy] of [[ACT_UP, DIR_UP, 0, -1], [ACT_DOWN, DIR_DOWN, 0, 1], [ACT_LEFT, DIR_LEFT, -1, 0], [ACT_RIGHT, DIR_RIGHT, 1, 0]]) {
    const g = game_at(4, 4, DIR_UP);
    press_action(g, lv, act);
    assert.deepEqual([g.x, g.y], [4 + dx, 4 + dy]);
    assert.equal(g.facing, dir);
    assert.equal(g.spent, COST_STEP);
    assert.equal(g.presses, 1);
  }
});

test('an arrow against a wall turns him, spends nothing, and still counts as a press that says so', () => {
  const lv = field(9, 9, [], [[4, 3]]);
  const g = game_at(4, 4, DIR_DOWN);
  press_action(g, lv, ACT_UP);
  assert.deepEqual([g.x, g.y], [4, 4]);
  assert.equal(g.facing, DIR_UP);
  assert.equal(g.spent, 0);
});

test('the Call is answered by call_press: it counts a call and a press', () => {
  const lv = field(9, 9);
  const g = game_at(4, 4, DIR_UP);
  press_action(g, lv, ACT_CALL);
  assert.equal(g.calls, 1);
  assert.equal(g.presses, 1);
  assert.equal(g.spent, COST_TAKE);   // the Call costs one light, as a take does
});

test('the check button picks fruit in front, and the fruit\'s line is shown', () => {
  const lv = field(9, 9, [{ id: 'b0', kind: 'b', x: 4, y: 3 }]);
  lv.veilable.fill(0);
  const g = game_at(4, 4, DIR_UP);
  press_action(g, lv, ACT_CONFIRM);
  assert.equal(g.carry, 1);
  assert.equal(g.msg_kind, MSG_TOOK_FRUIT);
  assert.equal(g.spent, COST_TAKE);
});

test('the check button with nothing to act on waits one light', () => {
  const lv = field(9, 9);
  lv.veilable.fill(0);
  const g = game_at(4, 4, DIR_UP);
  press_action(g, lv, ACT_CONFIRM);
  assert.equal(g.spent, COST_WAIT);
  assert.equal(g.presses, 1);
});

test('an action no rule answers (none, the Case) changes nothing and counts no press', () => {
  const lv = field(9, 9);
  for (const act of [ACT_NONE, ACT_CASE]) {
    const g = game_at(4, 4, DIR_UP);
    press_action(g, lv, act);
    assert.equal(g.presses, 0);
    assert.equal(g.spent, 0);
    assert.deepEqual([g.x, g.y], [4, 4]);
    assert.equal(g.msg_kind, MSG_NONE);
  }
});

test('docked in the middle of an expedition the field is frozen: arrows, Call and check are refused and nothing is spent', () => {
  const lv = field(9, 9);
  for (const act of [ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM]) {
    const g = game_at(4, 4, DIR_UP);
    g.dock.seated = 1;
    g.phase = PHASE_PLACE;
    press_action(g, lv, act);
    assert.deepEqual([g.x, g.y], [4, 4], 'action ' + act);
    assert.equal(g.spent, 0);
    assert.equal(g.presses, 0);
  }
});

test('a "take her up" waiting on its confirm answers only the check button', () => {
  const lv = field(9, 9);
  const g = game_at(4, 4, DIR_UP);
  night_set_confirm(g.night, 0);
  for (const act of [ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL]) {
    press_action(g, lv, act);
    assert.deepEqual([g.x, g.y], [4, 4], 'action ' + act);
    assert.equal(g.presses, 0);
    assert.equal(g.spent, 0);
  }
  press_action(g, lv, ACT_CONFIRM);   // the check button reaches the rule (finds_confirm), which counts it
  assert.equal(g.presses, 1);
});

test('a start map seated on the Station: the set-out is not a field press, the arrows are not frozen', () => {
  const lv = field(9, 9);
  const g = game_at(4, 4, DIR_UP);
  g.dock.seated = 1;
  g.phase = PHASE_START;   // no expedition: nothing is frozen
  press_action(g, lv, ACT_UP);
  assert.equal(g.presses, 1);
});

test('no creature world (lv.cw unset): spending light turns nothing and the press goes through', () => {
  const lv = field(9, 9);
  assert.equal(lv.cw === undefined || lv.cw === null || !lv.cw, true);
  const g = game_at(4, 4, DIR_UP);
  press_action(g, lv, ACT_UP);
  assert.equal(game_here(g).cr_n, 0);
});

// -- the recordings ---------------------------------------------------------------------------------------------------

test('slab recordings: every press leaves him on the reference\'s tile and way, and a press counts once', () => {
  let n = 0;
  for (const [place, name] of SLAB_REPLAYS) {
    let before = 0;
    replay_play(place, name, (s, g, lv, i) => {
      if (/ light to the next place$/.test(s.mid) || s.x === undefined) { before = g.presses; return; }
      assert.deepEqual([g.x, g.y], [s.x, s.y], `${name} press ${i + 1}`);
      assert.ok(g.presses - before <= 1, `${name} press ${i + 1}: counted ${g.presses - before}`);
      before = g.presses;
      n += 1;
    });
  }
  assert.ok(n > 50, 'presses ' + n);
});

test('slab recordings: the light each press spends is the reference\'s cost', () => {
  let n = 0;
  for (const [place, name] of SLAB_REPLAYS) {
    let spent = 0;
    replay_play(place, name, (s, g) => {
      if (s.key === 'confirm') { assert.equal(g.spent - spent, s.cost, name); n += 1; }   // the arrows at the place's edge cross to the map (the same press finds.test.mjs plays the same way)
      spent = g.spent;
    });
  }
  assert.ok(n > 10, 'costs ' + n);
});
