// Unit tests of the hold, the slabs and the pods on a small made-up level. Run: node --test src/rules/hold.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { hold_mat_add, hold_pod_room, hold_sample_add, hold_sample_room } from './hold.mjs';
import { hold_stack_count, hold_stack_item, hold_stack_size, hold_pod_put_her } from '../state/hold.mjs';
import { slabs_take_left } from './slabs.mjs';
import { pods_take, pods_call_mark } from './pods.mjs';
import { finds_action, finds_confirm } from './finds.mjs';
import { walk_press, walk_arrive } from './walk.mjs';
import { game_new, game_set_pos, game_set_facing, game_set_cell, game_here } from '../state/game.mjs';
import { hold_set_mat, podw_put } from '../state/hold.mjs';
import { call_press } from './call.mjs';
import { level_make } from '../store/level.mjs';
import { DIR_UP, DIR_RIGHT, WHY_BLOCKED } from '../data/walk.mjs';
import {
  CHECK_VEILED, CHECK_PUSH, CHECK_TAKE_MAT, CHECK_POD, CHECK_STILL, MSG_BLOCK_SLAB, MSG_SLAB_BUDGE, MSG_PUSH_POD, MSG_PUSH_MAT, MSG_PUSH_FIND,
  MSG_NONE, MSG_FULL, MSG_TOOK_POD,
} from '../data/codes.mjs';
import { CAP, MAT_S, MAT_D, ITEM_TUFT, ITEM_WHISKER, ITEM_CLAW, SATCHEL, STACK, HOW_SLAB } from '../data/hold.mjs';
import { slabs_x, slabs_y } from './stand.mjs';
import { NO_LOIKA } from '../data/night.mjs';

const blocked = Uint8Array.from([0, 1]);
// An open w x h field (tile kind 0) with the given walls (kind 1) and slabs: { x, y, under }.
function field(w, h, slabs, walls) {
  const tiles = new Uint8Array(w * h);
  for (const [x, y] of walls || []) tiles[y * w + x] = 1;
  const feats = slabs.map((s, i) => ({ id: 's' + i, kind: 's', x: s.x, y: s.y, under: s.under }));
  const grid = { w, h, tiles, rimSteps: new Uint8Array(w * h), reach: new Uint8Array(w * h).fill(1), steep: new Uint8Array(w * h), press: new Uint8Array(w * h), feats, name: 'meadow' };
  return level_make(grid, blocked);
}
function at(lv, x, y, facing) {
  const g = game_new();
  game_set_pos(g, x, y);
  game_set_facing(g, facing);
  walk_arrive(g, lv);
  return g;
}

test('a supply takes what fits up to the cap, and says how much went in', () => {
  const g = game_new();
  assert.equal(hold_mat_add(g, MAT_S, 2), 2);
  hold_set_mat(g.hold, MAT_S, 19);
  assert.equal(hold_mat_add(g, MAT_S, 2), 1);
  assert.equal(g.hold.mat[MAT_S], CAP);
  assert.equal(hold_mat_add(g, MAT_S, 1), 0);
  assert.equal(g.hold.mat[MAT_D], 0);
});

test('the case holds two pods on tier 1', () => {
  const g = game_new();
  assert.equal(hold_pod_room(g), 1);
  hold_pod_put_her(g.hold, g.hold.pod_n, 0, HOW_SLAB, 1, NO_LOIKA, 0, 0);
  hold_pod_put_her(g.hold, g.hold.pod_n, 2, HOW_SLAB, 1, NO_LOIKA, 0, 0);
  assert.equal(hold_pod_room(g), 0);
  assert.equal(g.hold.pod_ground[1], 2);
});

test('the satchel: like kinds share a place in the order each first came, a stack holds 9, 8 places', () => {
  const g = game_new();
  assert.equal(hold_sample_add(g, ITEM_CLAW, 1), 1);
  assert.equal(hold_sample_add(g, ITEM_TUFT, 2), 1);
  assert.equal(hold_sample_add(g, ITEM_CLAW, 3), 1);
  assert.equal(hold_stack_count(g.hold), 2);
  assert.equal(hold_stack_item(g.hold, 0), ITEM_CLAW);
  assert.equal(hold_stack_item(g.hold, 1), ITEM_TUFT);
  assert.equal(hold_stack_size(g.hold, ITEM_CLAW), 2);
  assert.equal(g.hold.sample_from[1], 3);   // the second claw sits with the first
  for (let i = 0; i < STACK - 2; i++) hold_sample_add(g, ITEM_CLAW, 0);
  assert.equal(hold_stack_size(g.hold, ITEM_CLAW), STACK);
  assert.equal(hold_sample_room(g, ITEM_CLAW), 0);
  assert.equal(hold_sample_add(g, ITEM_CLAW, 0), 0);
  assert.equal(hold_sample_room(g, ITEM_WHISKER), 1);
  assert.ok(SATCHEL === 8);
});

test('a slab is in the way, its label is Push the slab, and a push moves it one tile along the way he faces', () => {
  const lv = field(8, 8, [{ x: 4, y: 4, under: 'mat' }]);
  const g = at(lv, 4, 5, DIR_UP);
  walk_press(g, lv, DIR_UP);                         // the slab is in the way
  assert.equal(g.last_why, WHY_BLOCKED);
  assert.equal(g.msg_kind, MSG_BLOCK_SLAB);
  assert.equal(finds_action(g, lv), CHECK_PUSH);
  finds_confirm(g, lv);
  assert.equal(slabs_x(g, lv, 0), 4);
  assert.equal(slabs_y(g, lv, 0), 3);
  assert.equal(g.msg_kind, MSG_PUSH_MAT);
  assert.equal(g.msg_a, 2);
  assert.equal(g.hold.mat[MAT_S], 2);
  walk_press(g, lv, DIR_UP);                         // the old tile is free: he steps on it
  assert.equal(g.y, 4);
});

test('only the first push gives what lay under; a push into a wall or the place\'s ring is refused and nothing moves', () => {
  const lv = field(8, 8, [{ x: 4, y: 2, under: 'find' }]);
  const g = at(lv, 4, 3, DIR_UP);
  finds_confirm(g, lv);
  assert.equal(g.msg_kind, MSG_PUSH_FIND);
  assert.equal(g.hold.mat[MAT_D], 1);
  walk_press(g, lv, DIR_UP);
  finds_confirm(g, lv);                              // the slab is at y 1, the ring's edge: it cannot go to y 0
  assert.equal(g.msg_kind, MSG_SLAB_BUDGE);
  assert.equal(slabs_y(g, lv, 0), 1);
  assert.equal(g.hold.mat[MAT_D], 1);
  const walled = field(8, 8, [{ x: 4, y: 4, under: 'mat' }], [[4, 3]]);
  const h = at(walled, 4, 5, DIR_UP);
  finds_confirm(h, walled);
  assert.equal(h.msg_kind, MSG_SLAB_BUDGE);
  assert.equal(slabs_y(h, walled, 0), 4);
});

test('a slab does not go onto a pod, another slab or the explorer', () => {
  const lv = field(8, 8, [{ x: 4, y: 4, under: 'pod' }, { x: 4, y: 2, under: 'mat' }]);
  const g = at(lv, 4, 5, DIR_UP);
  finds_confirm(g, lv);                              // slab 0 goes to y 3 and shows a pod on y 4
  assert.equal(g.msg_kind, MSG_PUSH_POD);
  assert.equal(game_here(g).pod.n, 1);
  assert.equal(game_here(g).pod.x[0] + ',' + game_here(g).pod.y[0], '4,4');
  assert.equal(finds_action(g, lv), CHECK_POD);      // the pod lies in front
  finds_confirm(g, lv);
  finds_confirm(g, lv);                              // the pod is in the case now: facing the empty tile does nothing
  assert.equal(g.msg_kind === MSG_TOOK_POD || g.msg_kind === MSG_NONE, true);
  game_set_pos(g, 4, 4);
  finds_confirm(g, lv);                              // slab 0 at y 3 would go to y 2 where slab 1 lies
  assert.equal(g.msg_kind, MSG_SLAB_BUDGE);
});

test('a pod is taken into the case, and with the case full the check button offers nothing', () => {
  const lv = field(8, 8, [{ x: 4, y: 4, under: 'pod' }]);
  const g = at(lv, 4, 5, DIR_UP);
  finds_confirm(g, lv);
  assert.equal(finds_action(g, lv), CHECK_POD);
  finds_confirm(g, lv);
  assert.equal(game_here(g).pod.n, 0);
  assert.equal(g.hold.pod_n, 1);
  assert.equal(g.hold.pod_how[0], HOW_SLAB);
  assert.equal(g.msg_kind, MSG_TOOK_POD);
  const h = at(lv, 4, 5, DIR_UP);
  h.hold.pod_n = 2;
  finds_confirm(h, lv);                              // push: the pod shows
  assert.equal(game_here(h).pod.n, 1);
  assert.equal(finds_action(h, lv), 0);              // the swap with a held pod is a later step's
  assert.equal(pods_take(h, 0), 0);
});

test('what does not fit stays on the old tile, takes later, and a full supply says so and spends nothing', () => {
  const lv = field(8, 8, [{ x: 4, y: 4, under: 'mat' }]);
  const g = at(lv, 4, 5, DIR_UP);
  hold_set_mat(g.hold, MAT_S, 19);
  finds_confirm(g, lv);
  assert.equal(g.msg_kind, MSG_FULL);
  assert.equal(g.msg_a, MAT_S);
  assert.equal(g.hold.mat[MAT_S], 20);
  assert.equal(game_here(g).slab.left[0], 1);
  assert.equal(finds_action(g, lv), CHECK_TAKE_MAT);   // the old tile (4, 4) lies in front: what is left can be taken
  const presses = g.presses;
  finds_confirm(g, lv);                              // the hold is full: nothing is taken
  assert.equal(g.msg_kind, MSG_FULL);
  assert.equal(g.presses, presses);
  assert.equal(game_here(g).slab.left[0], 1);
  hold_set_mat(g.hold, MAT_S, 15);
  finds_confirm(g, lv);
  assert.equal(g.hold.mat[MAT_S], 16);
  assert.equal(game_here(g).slab.left[0], 0);
  assert.equal(g.msg_kind, MSG_PUSH_MAT);
  assert.equal(finds_action(g, lv), CHECK_STILL);   // nothing left: the old tile is open, and the check button keeps still
  assert.equal(slabs_take_left(g, lv, 0), 0);
});

test('a Call outlines the pods on the tiles it lifts and no others', () => {
  const lv = field(14, 14, []);
  lv.veilable.fill(1);
  const g = at(lv, 2, 8, DIR_RIGHT);
  podw_put(game_here(g).pod, 6, 3, 0, HOW_SLAB);                // 41 squared tiles away: inside the Call's round of 56
  podw_put(game_here(g).pod, 12, 1, 0, HOW_SLAB);               // 149: outside it
  pods_call_mark(g, lv);
  assert.equal(game_here(g).pod.out[0] + game_here(g).pod.out[1], 0);      // nothing is lifted yet: no tile of the two is seen
  call_press(g, lv);
  assert.equal(game_here(g).pod.out[0], 1);
  assert.equal(game_here(g).pod.out[1], 0);
});

test('a pod in front under the veil reads Veiled and is not offered', () => {
  const lv = field(14, 14, []);
  lv.veilable.fill(1);
  const g = at(lv, 2, 8, DIR_UP);
  podw_put(game_here(g).pod, 2, 7, 0, HOW_SLAB);
  game_here(g).seen[7] = 0;                                     // the walk lifted the tile in front; put the veil back on it
  assert.equal(finds_action(g, lv), CHECK_VEILED);
});

test('each place keeps its own slabs and pods when he crosses into another and comes back', () => {
  const lv = field(8, 8, [{ x: 4, y: 4, under: 'pod' }]);
  const g = at(lv, 4, 5, DIR_UP);
  game_set_cell(g, 3, 3);                            // he is in the place of cell 3 (its veil rows are its own: the walk lifts them again)
  walk_arrive(g, lv);
  finds_confirm(g, lv);                              // the slab moves and a pod shows
  assert.equal(game_here(g).slab.moved[0], 1);
  assert.equal(game_here(g).pod.n, 1);
  game_set_cell(g, 0, 0);                            // across the edge into cell 0: nothing is pushed there
  assert.equal(game_here(g).slab.moved[0], 0);
  assert.equal(game_here(g).pod.n, 0);
  game_set_cell(g, 3, 3);                            // and back
  assert.equal(game_here(g).slab.moved[0], 1);
  assert.equal(game_here(g).slab.y[0], 3);
  assert.equal(game_here(g).pod.n, 1);
});
