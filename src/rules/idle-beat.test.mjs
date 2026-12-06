// Unit tests of the buried pod and its beat (rewrite-buried-pods-2; the file is idle-beat.mjs's): a hidden pod is found by a Call whose round holds its tile, shows and stays outlined; a hidden pod is nothing to act on, stand on or take; a buried one says
// "Dig up the pod" and a dug one keeps its word; the first walk's beat is the way to the nearest hidden pod. Run: node --test src/rules/idle-beat.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { call_press } from './call.mjs';
import { pods_call_find, pods_take, pods_at } from './pods.mjs';
import { finds_action } from './finds.mjs';
import { stand_on } from './stand.mjs';
import { beat_way, beat_here } from './idle-beat.mjs';
import { first_walk } from './first-walk.mjs';
import { left_new, left_fill, left_total } from './left.mjs';
import { walk_arrive } from './walk.mjs';
import { CHECK_POD, CHECK_DIG_POD } from '../data/codes.mjs';
import { HOW_GROUND, IDK_RETURNED, GS_NONE } from '../data/hold.mjs';
import { WAY_N, WAY_E } from '../data/walk.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_UP } from '../data/walk.mjs';
import { game_new, game_set_pos, game_set_facing, game_set_cell, game_set_phase, game_set_entered, game_here } from '../state/game.mjs';
import { podw_put, podw_set_id, podw_set_buried } from '../state/hold.mjs';
import { trip_set_seed } from '../state/bay.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself

// An open field of 12 x 12 in the realm cell 211, the game standing at (4, 8) facing up.
function field() {
  const lv = level_make(place_hand(12, 12), Uint8Array.from([0, 1]));
  const w = world_new({ seed: 1 });
  world_add(w, 211, lv);
  const g = game_new();
  trip_set_seed(g.trip, 1);
  game_set_cell(g, 211, 211);
  game_set_phase(g, PHASE_PLACE);
  game_set_entered(g, 211);
  game_set_pos(g, 4, 8);
  game_set_facing(g, DIR_UP);
  walk_arrive(g, lv);
  return { g, lv, w };
}

function bury(g, x, y) {
  const p = game_here(g).pod;
  podw_put(p, x, y, 0, HOW_GROUND);
  podw_set_id(p, p.count - 1, { sp: LOIKA_KIND, idk: IDK_RETURNED, ida: 0, idb: 1, name: 0, gs: GS_NONE });
  podw_set_buried(p, p.count - 1, 1, 1);
  return p.count - 1;
}

test('a Call finds the hidden pods whose tile is in its round and no other: they show and stay outlined', () => {
  const { g } = field();
  const near = bury(g, 4, 5);   // 3 away
  const far = bury(g, 11, 0);   // far out of the round
  const p = game_here(g).pod;
  assert.equal(pods_call_find(game_here(g), 4, 8, 4), 1);
  assert.deepEqual([p.hid[near], p.out[near], p.bur[near]], [0, 1, 1]);
  assert.deepEqual([p.hid[far], p.out[far]], [1, 0]);
});

test('the round is the reference\'s: the squared distance at most r * r + r', () => {
  const { g } = field();
  const edge = bury(g, 4 + 4, 8 - 1);   // dx 4, dy 1: 17, within 4 * 4 + 4 = 20
  const out = bury(g, 4 + 4, 8 - 3);    // dx 4, dy 3: 25, outside
  pods_call_find(game_here(g), 4, 8, 4);
  const p = game_here(g).pod;
  assert.deepEqual([p.hid[edge], p.hid[out]], [0, 1]);
});

test('a Call press finds a hidden pod before the tile is lifted', () => {
  const { g, lv } = field();
  const at = bury(g, 4, 4);
  call_press(g, lv);
  assert.deepEqual([game_here(g).pod.hid[at], game_here(g).pod.out[at]], [0, 1]);
});

test('a hidden pod is nothing to act on, stand on or leave to take; found, it is', () => {
  const { g, lv } = field();
  const at = bury(g, 4, 7);   // in front of him
  assert.equal(pods_at(g, 4, 7), -1);
  assert.equal(stand_on(g, lv, 4, 7, -1), 0);
  const scan = left_new();
  left_fill(g, lv, scan);
  assert.equal(left_total(scan), 0);
  game_here(g).pod.hid[at] = 0;
  assert.equal(pods_at(g, 4, 7), at);
});

test('a buried pod in front says Dig up the pod, an ordinary one Take the pod; a dug pod keeps it in the case', () => {
  const { g, lv } = field();
  const at = bury(g, 4, 7);
  game_here(g).pod.hid[at] = 0;
  assert.equal(finds_action(g, lv), CHECK_DIG_POD);
  assert.equal(pods_take(g, at), 1);
  assert.equal(g.hold.pod_bur[0], 1);
  const p = game_here(g).pod;
  podw_put(p, 4, 7, 0, HOW_GROUND);
  podw_set_id(p, 0, { sp: LOIKA_KIND, idk: IDK_RETURNED, ida: 0, idb: 2, name: 0, gs: GS_NONE });
  g.hold.pod_n = 0;
  assert.equal(finds_action(g, lv), CHECK_POD);
  pods_take(g, 0);
  assert.equal(g.hold.pod_bur[0], 0);
});

test('the beat is the way to the nearest hidden pod, in this place or in another', () => {
  const { g, w } = field();
  assert.equal(beat_way(g, w), 0);
  bury(g, 4, 2);
  assert.equal(beat_way(g, w), WAY_N);
  const t = { x: 0, y: 0 };
  assert.equal(beat_here(g, t), 1);
  assert.deepEqual([t.x, t.y], [4, 2]);
  assert.equal(first_walk(g), 1);
});

test('a hidden pod of another place is told by the cell it lies in', () => {
  const { g, w } = field();
  const other = 212;   // the place to the east
  const p = g.place[other].pod;
  podw_put(p, 3, 3, 0, HOW_GROUND);
  podw_set_buried(p, 0, 1, 1);
  w.cell[w.count] = other;
  w.count += 1;
  assert.equal(beat_way(g, w), WAY_E);
});
