// Unit tests of the dark Probe (rules/dark.mjs): going dark, the pods' fall, the refusals' one table, the skull, the cradle's mend, a save opened with no plates. Run: node --test src/rules/dark.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new, game_set_cell, game_set_pos, game_here } from '../state/game.mjs';
import { dock_set_out } from '../state/dock.mjs';
import { hold_set_mat, hold_pod_put, hold_sample_put, podw_put } from '../state/hold.mjs';
import { game_cr_act } from '../state/game.mjs';
import { strike_set_out } from './strike.mjs';
import { dark_check, dark_open, dark_refuses, dark_refuse, dark_arrive, dark_relight } from './dark.mjs';
import { level_make } from '../store/level.mjs';
import { ACT_CALL, ACT_UP, ACT_CONFIRM, CHECK_POD, CHECK_STILL, CHECK_TAKE_CHARGE, CHECK_PUSH, EV_DARK, EV_DARK_REFUSED, MSG_DARK_GOES, MSG_DARK_REFUSE, MSG_SKULL_LIES, MSG_NONE } from '../data/codes.mjs';
import { PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { HOW_GROUND } from '../data/hold.mjs';
import { dice_draw_isii, dice_stream_new, dice_stream_below } from './dice.mjs';
import { strike_dark, strike_cost_pods, strike_cost_mat, strike_skull_at } from '../state/read-strike.mjs';
import { game_set_phase } from '../state/game.mjs';
import { press_action } from './press.mjs';

const CELL = 5 * 16 + 5;
const W = 24;
const H = 28;

function field(reach = null) {
  const grid = {
    w: W, h: H, tiles: new Uint8Array(W * H), rimSteps: new Uint8Array(W * H), reach: reach === null ? new Uint8Array(W * H).fill(1) : reach,
    steep: new Uint8Array(W * H), press: new Uint8Array(W * H), shelter: new Uint8Array(W * H), feats: [], spawn_x: 3, spawn_y: 4,
  };
  return level_make(grid, Uint8Array.from([0, 1]));
}

// A game in a place, three plates gone, two pods in the case and some of each supply.
function broken() {
  const g = game_new();
  dock_set_out(g.dock, 0, 3);
  game_set_cell(g, CELL, CELL);
  game_set_pos(g, 10, 10);
  game_set_phase(g, PHASE_PLACE);
  g.trip.seed = 7;
  g.exp_n = 2;
  strike_set_out(g);
  for (let i = 0; i < 5; i++) game_cr_act(g);
  hold_pod_put(g.hold, 0, 1, HOW_GROUND, 0);
  hold_pod_put(g.hold, 1, 2, HOW_GROUND, 0);
  hold_set_mat(g.hold, 0, 3);
  hold_set_mat(g.hold, 2, 2);
  return g;
}

test('the last plate gone: the pods fall on free tiles drawn from the stream of hash(seed, drop, expedition, actions), the supplies are lost, the skull is set', () => {
  const g = broken();
  const lv = field();
  dark_check(g, lv, 0);
  assert.equal(strike_dark(g.strike), 1);
  assert.equal(strike_cost_pods(g.strike), 2);
  assert.deepEqual([strike_cost_mat(g.strike, 0), strike_cost_mat(g.strike, 1), strike_cost_mat(g.strike, 2)], [3, 0, 2]);
  assert.equal(g.hold.pod_n, 0);
  assert.deepEqual([g.hold.mat[0], g.hold.mat[1], g.hold.mat[2]], [0, 0, 0]);
  assert.equal(strike_skull_at(g.strike, CELL), 1);
  const p = game_here(g).pod;
  assert.equal(p.n, 2);
  // the reference: the free tiles in reading order (all but his own), each pod splices one out by R.int(free.length)
  const st = dice_stream_new(dice_draw_isii(7, 'drop', 2, 5));
  const free = [];
  for (let i = 0; i < W * H; i++) if (i !== 10 * W + 10) free.push(i);
  for (let k = 0; k < 2; k++) {
    const at = free.splice(dice_stream_below(st, free.length), 1)[0];
    assert.equal(p.y[k] * W + p.x[k], at);
    assert.equal(p.out[k], 1);
    assert.equal(p.hid[k], 0);
    assert.equal(p.ground[k], k + 1);
  }
  assert.equal(g.ev_kind[0], EV_DARK);
  assert.equal(g.ev_a[0], 2);
  assert.equal(g.ev_b[0], 2);   // two kinds of supply lost
  assert.equal(g.note_kind[0], MSG_DARK_GOES);
  dark_check(g, lv, 0);   // once: a dark Probe does not go dark again
  assert.equal(g.ev_count, 1);
});

test('a tile with a pod, a set piece, a Loika or himself takes no pod; none free: the way-in tile', () => {
  const g = broken();
  const reach = new Uint8Array(W * H);
  reach[10 * W + 10] = 1;   // only his own tile is reached
  reach[4 * W + 3] = 0;
  dark_check(g, field(reach), 0);
  const p = game_here(g).pod;
  assert.equal(p.n, 2);
  assert.equal(p.x[0], 3);   // no free tile: both lie on the way in, stacked
  assert.equal(p.y[0], 4);
  assert.equal(p.x[1], 3);
  const h = broken();
  const only = new Uint8Array(W * H);
  only[10 * W + 10] = 1;
  only[2 * W + 2] = 1;
  podw_put(game_here(h).pod, 2, 2, 0, HOW_GROUND);   // a pod lies on the one other reached tile
  dark_check(h, field(only), 1);   // on the map he takes no tile: his own is free
  const q = game_here(h).pod;
  assert.equal(q.n, 3);
  assert.equal(q.x[1], 10);
  assert.equal(q.y[1], 10);
});

test('on the map the pods fall in the place of his cell; the samples stay until the end; with no pod there is no skull', () => {
  const g = broken();
  g.hold.pod_n = 0;
  hold_sample_put(g.hold, 1, 4, 99);
  dark_check(g, field(), 1);
  assert.equal(strike_cost_pods(g.strike), 0);
  assert.equal(strike_skull_at(g.strike, CELL), 0);
  assert.equal(g.hold.sample_n, 1);
  assert.equal(g.msg_kind, MSG_DARK_GOES);   // the reach view has no notes: the line is set
});

test('what a dark Probe refuses: the Call, every take, the offer, a strike mark read; not walking, keeping still, pushing', () => {
  const g = broken();
  assert.equal(dark_refuses(g, ACT_CALL, -1), 0);   // not dark yet
  dark_check(g, field(), 0);
  assert.equal(dark_refuses(g, ACT_CALL, -1), 1);
  assert.equal(dark_refuses(g, ACT_UP, -1), 0);
  assert.equal(dark_refuses(g, ACT_CONFIRM, CHECK_POD), 1);
  assert.equal(dark_refuses(g, ACT_CONFIRM, CHECK_TAKE_CHARGE), 1);
  assert.equal(dark_refuses(g, ACT_CONFIRM, CHECK_STILL), 0);
  assert.equal(dark_refuses(g, ACT_CONFIRM, CHECK_PUSH), 0);
  g.ev_count = 0;
  const spent = g.spent;
  dark_refuse(g, 0);
  assert.equal(g.ev_kind[0], EV_DARK_REFUSED);
  assert.equal(g.note_kind[g.note_n - 1], MSG_DARK_REFUSE);
  assert.equal(g.spent, spent);
});

test('the press hands a refused Call to the table once: nothing is spent, the box says the Probe is dark; a step works', () => {
  const g = broken();
  const lv = field();
  dark_check(g, lv, 0);
  g.note_n = 0;
  const spent = g.spent;
  const acts = g.cr_acts;
  press_action(g, lv, ACT_CALL);
  assert.equal(g.spent, spent);
  assert.equal(g.cr_acts, acts);
  assert.equal(g.msg_kind, MSG_DARK_REFUSE);
  press_action(g, lv, ACT_UP);
  assert.equal(g.cr_acts, acts + 1);
});

test('he comes down into the place that holds the skull: it is cleared and the box says the pods lie here', () => {
  const g = broken();
  dark_check(g, field(), 0);
  g.msg_kind = MSG_NONE;
  dark_arrive(g);
  assert.equal(strike_skull_at(g.strike, CELL), 0);
  assert.equal(g.msg_kind, MSG_SKULL_LIES);
});

test('the cradle mends the plates mid-expedition: a dark Probe lights again, the pods stay fallen and the cost stays', () => {
  const g = broken();
  dark_check(g, field(), 0);
  dark_relight(g);
  assert.equal(strike_dark(g.strike), 1);   // no plate yet
  g.dock.exp_shield = 2;
  dark_relight(g);
  assert.equal(strike_dark(g.strike), 0);
  assert.equal(game_here(g).pod.n, 2);
  assert.equal(strike_cost_pods(g.strike), 2);
});

test('a save that opens on an expedition with no plates goes dark as it opens; a start map or a game never set out does not', () => {
  const g = broken();
  dark_open({ ...g, phase: 0 }, { lv: [] });
  assert.equal(strike_dark(g.strike), 0);
  const w = { lv: new Array(400).fill(null) };
  w.lv[CELL] = field();
  dark_open(g, w);
  assert.equal(strike_dark(g.strike), 1);
  const idle = game_new();
  game_set_phase(idle, PHASE_MAP);
  dark_open(idle, w);
  assert.equal(strike_dark(idle.strike), 0);   // exp_smax is 0: no Shield, nothing to lose
});
