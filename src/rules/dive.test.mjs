// Unit tests of the dive and the hide (rules/dive.mjs): a Tuikis startled outside a cave goes into the nearest free hole within seven
// tiles; it runs when none is free, in a cave and when its kind does not dive; in the hole it hides, and comes out when its time is up.
// Run: node --test src/rules/dive.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { dive_act, hide_tick } from './dive.mjs';
import { flight_start } from './flight.mjs';
import { cr_can_stand } from './cr-step.mjs';
import { scene_of, wild } from './wild-scene.test.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { place_hand_piece } from '../store/place-hand.test.mjs';
import { NO_FLIGHT, FAM_TREES, ST_FLEE, ST_DIVE, ST_HIDDEN, ST_IDLE, ST_ALERT, TILE_KEY, HIDE_T, HIDE_T_RAIN } from '../data/creatures.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { FEAT_HOLE } from '../data/pieces.mjs';
import { SP_FLEE } from '../data/species.mjs';

const TUIKIS = 1;
const UNTUVA = 2;
const key = (x, y) => y * TILE_KEY + x;

// A 20 x 11 place with a hole at each of the tiles named, in that order; him two tiles from the left edge.
function scene_with(holes, ground) {
  const p = place_hand(20, 11);
  if (ground !== undefined) p.ground = ground;
  for (const [x, y] of holes) place_hand_piece(p, 0, FEAT_HOLE, 0, x, y);
  return scene_of(p);
}

// A startled Tuikis at (x, y), alert and meaning to go: its timer run out.
function startled(s, x, y, id = 40) {
  return wild(s, { id, sp: TUIKIS, x, y, st: ST_ALERT, t: 0, fl: NO_FLIGHT });
}

test('a Tuikis dives into the nearest hole within seven tiles, and keeps its timer and its tiles of flight', () => {
  const s = scene_with([[9, 5], [12, 5]]);
  const i = startled(s, 10, 5);
  flight_start(s.g, s.lv, i);
  assert.deepEqual([s.pl.cr_st[i], s.pl.cr_fid[i], s.pl.cr_t[i], s.pl.cr_fl[i]], [ST_DIVE, key(9, 5), 0, NO_FLIGHT]);
});

test('a hole further than seven tiles is not dived into: it runs its row\'s distance', () => {
  const s = scene_with([[18, 5]]);
  const i = startled(s, 10, 5);
  flight_start(s.g, s.lv, i);
  const run = SP_FLEE[TUIKIS] + 1;
  assert.deepEqual([s.pl.cr_st[i], s.pl.cr_fl[i]], [ST_FLEE, run]);
  const near = startled(s, 11, 5, 41);
  flight_start(s.g, s.lv, near);
  assert.equal(s.pl.cr_st[near], ST_DIVE, 'seven tiles away is within reach');
});

test('it walks two tiles an action toward the hole, goes in from beside it and hides four actions', () => {
  const s = scene_with([[14, 5]]);
  const i = startled(s, 10, 5);
  flight_start(s.g, s.lv, i);
  dive_act(s.g, s.lv, i, 0);
  assert.deepEqual([s.pl.cr_x[i], s.pl.cr_y[i], s.pl.cr_st[i]], [12, 5, ST_DIVE]);
  dive_act(s.g, s.lv, i, 0);
  assert.deepEqual([s.pl.cr_x[i], s.pl.cr_y[i], s.pl.cr_st[i], s.pl.cr_hide[i]], [13, 5, ST_DIVE, 0], 'it stops beside the hole');
  dive_act(s.g, s.lv, i, 0);
  assert.deepEqual([s.pl.cr_x[i], s.pl.cr_y[i], s.pl.cr_st[i], s.pl.cr_hide[i]], [14, 5, ST_HIDDEN, HIDE_T]);
});

test('a creature does not stand on a hole piece, as the reference\'s canStand has no stone, cup, mark or cave piece stood on', () => {
  const s = scene_with([[11, 5]]);
  assert.deepEqual([cr_can_stand(s.g, s.lv, -1, 11, 5), cr_can_stand(s.g, s.lv, -1, 12, 5)], [0, 1]);
});

test('a creature that a save left diving with no hole runs', () => {
  const s = scene_with([]);
  const i = wild(s, { id: 40, sp: TUIKIS, x: 10, y: 5, st: ST_DIVE });
  dive_act(s.g, s.lv, i, 0);
  assert.deepEqual([s.pl.cr_st[i], s.pl.cr_t[i], s.pl.cr_fl[i]], [ST_FLEE, 2, NO_FLIGHT]);
});

test('it hides six actions in rain', () => {
  const s = scene_with([[11, 5]]);
  const i = startled(s, 10, 5);
  flight_start(s.g, s.lv, i);
  dive_act(s.g, s.lv, i, 1);
  assert.deepEqual([s.pl.cr_st[i], s.pl.cr_hide[i]], [ST_HIDDEN, HIDE_T_RAIN]);
});

test('a hole a creature hides in is not free: the next nearest is, and when none is it runs', () => {
  const s = scene_with([[9, 5], [12, 5]]);
  wild(s, { id: 41, sp: TUIKIS, x: 9, y: 5, st: ST_HIDDEN, hide: 3 });
  const i = startled(s, 10, 5);
  flight_start(s.g, s.lv, i);
  assert.equal(s.pl.cr_fid[i], key(12, 5));
  const only = scene_with([[9, 5]]);
  wild(only, { id: 41, sp: TUIKIS, x: 9, y: 5, st: ST_HIDDEN, hide: 3 });
  const runner = startled(only, 10, 5);
  flight_start(only.g, only.lv, runner);
  assert.equal(only.pl.cr_st[runner], ST_FLEE);
});

test('two holes as near: the first in the place\'s list', () => {
  const s = scene_with([[12, 5], [8, 5]]);
  const i = startled(s, 10, 5);
  flight_start(s.g, s.lv, i);
  assert.equal(s.pl.cr_fid[i], key(12, 5));
});

test('in a cave a Tuikis runs, though a hole is beside it', () => {
  const s = scene_with([[11, 5]], GROUND_CAVE);
  const i = startled(s, 10, 5);
  flight_start(s.g, s.lv, i);
  assert.deepEqual([s.pl.cr_st[i], s.pl.cr_fl[i]], [ST_FLEE, SP_FLEE[TUIKIS] + 1]);
});

test('a kind that does not dive runs, though a hole is beside it', () => {
  const s = scene_with([[11, 5]]);
  const i = wild(s, { id: 40, sp: UNTUVA, x: 10, y: 5, st: ST_ALERT, t: 0 });
  flight_start(s.g, s.lv, i);
  assert.equal(s.pl.cr_st[i], ST_FLEE);
});

test('a rim line between it and the hole sends it running instead', () => {
  const p = place_hand(20, 11);
  place_hand_piece(p, 0, FEAT_HOLE, 0, 11, 5);
  p.rim[5 * 20 + 10] = 8;   // right of (10, 5)
  const s = scene_of(p);
  const i = startled(s, 10, 5);
  flight_start(s.g, s.lv, i);
  dive_act(s.g, s.lv, i, 0);
  assert.deepEqual([s.pl.cr_st[i], s.pl.cr_t[i], s.pl.cr_fl[i], s.pl.cr_x[i]], [ST_FLEE, 2, NO_FLIGHT, 10]);
});

// Hollow trunks on the scene's creature world, one per tile named, in the list's order; tile kind 1 of the scene is the one that blocks.
function with_trunks(s, tiles) {
  const cw = s.lv.cw;
  cw.prop_n = tiles.length;
  cw.prop_fam = new Uint8Array(tiles.length).fill(FAM_TREES);
  cw.prop_hollow = new Uint8Array(tiles.length).fill(1);
  cw.prop_x = Int16Array.from(tiles.map((t) => t[0]));
  cw.prop_y = Int16Array.from(tiles.map((t) => t[1]));
  for (const [x, y] of tiles) s.lv.grid.tiles[y * s.lv.grid.w + x] = 1;
}

test('a hollow trunk is a hole too: it stops beside it, the next action goes in, and a hole piece wins a tie with it', () => {
  const s = scene_with([[10, 9]]);
  with_trunks(s, [[10, 2]]);
  const i = startled(s, 10, 5);
  flight_start(s.g, s.lv, i);
  assert.equal(s.pl.cr_fid[i], key(10, 2), 'the trunk is nearer');
  dive_act(s.g, s.lv, i, 0);
  assert.deepEqual([s.pl.cr_x[i], s.pl.cr_y[i], s.pl.cr_st[i]], [10, 3, ST_DIVE], 'two tiles an action, and it stops beside the trunk');
  dive_act(s.g, s.lv, i, 0);
  assert.deepEqual([s.pl.cr_x[i], s.pl.cr_y[i], s.pl.cr_st[i], s.pl.cr_hide[i]], [10, 2, ST_HIDDEN, HIDE_T]);
  const tie = scene_with([[10, 8]]);
  with_trunks(tie, [[10, 2]]);
  const j = startled(tie, 10, 5);
  flight_start(tie.g, tie.lv, j);
  assert.equal(tie.pl.cr_fid[j], key(10, 8), 'as near: the piece is first in the list');
});

test('of two trunks as near the one higher up is the first; one nothing can reach is no hole', () => {
  const s = scene_with([]);
  with_trunks(s, [[12, 7], [8, 3], [8, 7]]);
  const i = startled(s, 10, 5);
  flight_start(s.g, s.lv, i);
  assert.equal(s.pl.cr_fid[i], key(8, 3));
  const shut = scene_with([]);
  with_trunks(shut, [[11, 5]]);
  for (const [x, y] of [[10, 5], [12, 5], [11, 4], [11, 6]]) shut.lv.grid.reach[y * 20 + x] = 0;
  const j = startled(shut, 10, 5);
  flight_start(shut.g, shut.lv, j);
  assert.equal(shut.pl.cr_st[j], ST_FLEE);
});

test('a hiding creature counts its hide down and then comes out on a free tile beside the hole, dry', () => {
  const s = scene_with([[11, 5]]);
  const i = wild(s, { id: 40, sp: TUIKIS, x: 11, y: 5, st: ST_HIDDEN, hide: 2, wet: 1 });
  assert.equal(hide_tick(s.g, s.lv, i, 0), 1);
  assert.deepEqual([s.pl.cr_hide[i], s.pl.cr_st[i], s.pl.cr_x[i], s.pl.cr_y[i]], [1, ST_HIDDEN, 11, 5]);
  assert.equal(hide_tick(s.g, s.lv, i, 0), 1);
  assert.deepEqual([s.pl.cr_hide[i], s.pl.cr_st[i], s.pl.cr_wet[i], s.pl.cr_x[i], s.pl.cr_y[i]], [0, ST_IDLE, 0, 11, 6], 'south first');
  assert.equal(hide_tick(s.g, s.lv, i, 0), 0, 'out, it hides no more');
});

test('in rain a creature stays at least one more action; with no free tile beside the hole it stays one more too', () => {
  const s = scene_with([[11, 5]]);
  const i = wild(s, { id: 40, sp: TUIKIS, x: 11, y: 5, st: ST_HIDDEN, hide: 1 });
  hide_tick(s.g, s.lv, i, 1);
  assert.deepEqual([s.pl.cr_hide[i], s.pl.cr_st[i]], [1, ST_HIDDEN]);
  const p = place_hand(20, 11);
  place_hand_piece(p, 0, FEAT_HOLE, 0, 11, 5);
  p.reach.fill(0);
  p.reach[5 * 20 + 11] = 1;
  const shut = scene_of(p);
  const j = wild(shut, { id: 40, sp: TUIKIS, x: 11, y: 5, st: ST_HIDDEN, hide: 1 });
  hide_tick(shut.g, shut.lv, j, 0);
  assert.deepEqual([shut.pl.cr_hide[j], shut.pl.cr_st[j], shut.pl.cr_x[j]], [1, ST_HIDDEN, 11]);
});
