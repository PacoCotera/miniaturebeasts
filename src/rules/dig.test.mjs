// Unit tests of the Rupar's own hole (rules/dig.mjs, with the dive and the hide of rules/dive.mjs): a startled Rupar on open ground digs
// a hole where she stands and goes down it; the hole stays; she stays under longer, and while he stands by; she runs in a cave; a Tuikis
// may use her hole.
// Run: node --test src/rules/dig.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { dive_act, hide_tick, dive_rain } from './dive.mjs';
import { flight_start } from './flight.mjs';
import { scene_of, wild } from './wild-scene.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import {
  NO_FLIGHT, ST_FLEE, ST_DIVE, ST_HIDDEN, ST_IDLE, ST_ALERT, TILE_KEY, DIG_HIDE_T, DIG_HIDE_T_RAIN,
} from '../data/creatures.mjs';
import { DUG_HOLE, DUG_PLACE_HOLES } from '../data/dug.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { FEAT_HOLE } from '../data/pieces.mjs';
import { dug_count } from '../state/dug.mjs';
import { game_set_pos } from '../state/game.mjs';

const TUIKIS = 1;
const RUPAR = 7;   // a kind that digs its own hole
const key = (x, y) => y * TILE_KEY + x;

// A 20 x 11 place with a hole piece at each of the tiles named; him two tiles from the left edge.
function scene_with(holes, ground) {
  const p = place_hand(20, 11);
  if (ground !== undefined) p.ground = ground;
  for (const [x, y] of holes) place_hand_piece(p, 0, FEAT_HOLE, 0, x, y);
  return scene_of(p);
}

// A startled Tuikis at (x, y), alert and meaning to go: its timer run out.
const startled = (s, x, y, id = 40) => wild(s, { id, sp: TUIKIS, x, y, st: ST_ALERT, timer: 0, fl: NO_FLIGHT });

// A Rupar (cell 40 in the scene) startled at (x, y), alert and meaning to go.
const digger = (s, x, y, id = 50) => wild(s, { id, sp: RUPAR, x, y, st: ST_ALERT, timer: 0, fl: NO_FLIGHT });

test('a startled Rupar digs a hole where she stands, goes down it, and the hole stays: ten actions under, fifteen in rain', () => {
  const s = scene_with([]);
  const i = digger(s, 10, 5);
  flight_start(s.g, s.lv, i);
  assert.deepEqual([s.pl.cr_st[i], s.pl.cr_fid[i], dug_count(s.g.dug, DUG_HOLE, 40)], [ST_DIVE, key(10, 5), 1]);
  dive_act(s.g, s.lv, i, 0);
  assert.deepEqual([s.pl.cr_x[i], s.pl.cr_st[i], s.pl.cr_hide[i]], [10, ST_HIDDEN, DIG_HIDE_T]);
  const wet = digger(s, 14, 8, 51);
  flight_start(s.g, s.lv, wet);
  dive_act(s.g, s.lv, wet, 1);
  assert.equal(s.pl.cr_hide[wet], DIG_HIDE_T_RAIN);
  for (let acts = 0; acts < DIG_HIDE_T; acts++) hide_tick(s.g, s.lv, i, 0);
  assert.deepEqual([s.pl.cr_st[i], dug_count(s.g.dug, DUG_HOLE, 40)], [ST_IDLE, 2], 'she is up beside the hole; both holes stay');
});

test('a Rupar stays under while he stands within two tiles of her hole; she uses a hole of hers within seven tiles, four a place', () => {
  const s = scene_with([]);
  const i = digger(s, 10, 5);
  flight_start(s.g, s.lv, i);
  dive_act(s.g, s.lv, i, 0);
  game_set_pos(s.g, 12, 5);
  for (let acts = 0; acts < DIG_HIDE_T + 3; acts++) hide_tick(s.g, s.lv, i, 0);
  assert.equal(s.pl.cr_hide[i], 1, 'still under');
  game_set_pos(s.g, 15, 5);
  hide_tick(s.g, s.lv, i, 0);
  assert.equal(s.pl.cr_st[i], ST_IDLE);
  const again = digger(s, 14, 5, 52);
  flight_start(s.g, s.lv, again);
  assert.deepEqual([s.pl.cr_fid[again], dug_count(s.g.dug, DUG_HOLE, 40)], [key(10, 5), 1], 'four tiles off: she goes to her hole');
  for (let k = 0; k < DUG_PLACE_HOLES + 1; k++) {
    const far = digger(s, 1, 1 + 2 * k, 60 + k);   // more than seven tiles from every hole
    flight_start(s.g, s.lv, far);
    if (s.pl.cr_st[far] === ST_DIVE) dive_act(s.g, s.lv, far, 0);
  }
  assert.equal(dug_count(s.g.dug, DUG_HOLE, 40), DUG_PLACE_HOLES, 'four holes a place at most');
});

test('a Rupar runs in a cave and on a tile that holds a piece; rain sends her down where she stands; a Tuikis may use her hole', () => {
  const cave = scene_with([], GROUND_CAVE);
  const c = digger(cave, 10, 5);
  flight_start(cave.g, cave.lv, c);
  assert.equal(cave.pl.cr_st[c], ST_FLEE);
  const piece = scene_with([[10, 5]]);
  const p = digger(piece, 10, 5);
  flight_start(piece.g, piece.lv, p);
  assert.equal(piece.pl.cr_st[p], ST_DIVE, 'a hole of the place is a hole she goes down');
  const s = scene_with([]);
  const idle = wild(s, { id: 50, sp: RUPAR, x: 9, y: 5, st: ST_IDLE });
  assert.deepEqual([dive_rain(s.g, s.lv, idle), s.pl.cr_st[idle], dug_count(s.g.dug, DUG_HOLE, 40)], [1, ST_DIVE, 1]);
  const t = startled(s, 11, 5);
  flight_start(s.g, s.lv, t);
  assert.equal(s.pl.cr_fid[t], key(9, 5), 'a Tuikis dives into the hole she dug');
});
