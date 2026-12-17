// Unit tests of rules/left.mjs: what is left to take in sight, by kind (pods, what a slab left, fruit, slabs not yet pushed), the nearest of each and of all, and the two numbers the Call's message packs.
// The bottom line of the reference's slab recordings (parity/replays/slab-*) is played on the rewrite's core and compared word for word; the edges are made-up fields. Run: node --test src/rules/left.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { left_new, left_fill, left_total, left_pack_ways, left_pack_counts, left_way_round } from './left.mjs';
import { game_new, game_set_pos, game_here } from '../state/game.mjs';
import { podw_put } from '../state/hold.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { LEFT_POD, LEFT_SLAB, LEFT_FRUIT, LEFT_SLAB_NEW, LEFT_KINDS, HOW_SLAB, FEAT_SLAB, UNDER_MAT } from '../data/hold.mjs';
import { FEAT_BUSH, DIR_RIGHT, WAY_CLOSE, WAY_N, WAY_NE, WAY_E, WAY_SE, WAY_S, WAY_SW, WAY_W, WAY_NW } from '../data/walk.mjs';
import { replay_play, SLAB_REPLAYS } from '../../parity/replay-kit.mjs';

const blocked = Uint8Array.from([0, 1]);
// An open w x h field with the given features; no tile is under the veil unless `veiled`.
function field(w, h, feats, veiled) {
  const p = place_hand(w, h);
  for (const f of feats || []) {
    const s = place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
    if (f.under !== undefined) p.fit[0].feat_under[s] = f.under;
  }
  const lv = level_make(p, blocked);
  if (!veiled) lv.veilable.fill(0);
  return lv;
}
const bush = (id, x, y) => ({ kind: FEAT_BUSH, id, x, y });
const slab = (id, x, y) => ({ kind: FEAT_SLAB, id, x, y, under: UNDER_MAT });
function game_at(x, y) {
  const g = game_new();
  game_set_pos(g, x, y);
  return g;
}

// -- the record and its two packed numbers -------------------------------------------------------------

test('a new record counts nothing and points nowhere', () => {
  const out = left_new();
  assert.equal(out.count.length, LEFT_KINDS);
  assert.equal(left_total(out), 0);
  assert.equal(out.bar_n, 0);
  assert.equal(out.near_way, WAY_CLOSE);
  assert.equal(left_pack_ways(out), 0);
  assert.equal(left_pack_counts(out), 0);
});

test('the packed ways take a base-9 digit a kind and the packed counts a digit a kind, at most 15 for the older kinds and 7 for the stone family', () => {
  const out = left_new();
  out.way[LEFT_POD] = WAY_N;
  out.way[LEFT_SLAB] = WAY_E;
  out.way[LEFT_FRUIT] = WAY_SW;
  out.way[LEFT_SLAB_NEW] = WAY_NW;
  assert.equal(left_pack_ways(out), WAY_N + WAY_E * 9 ** LEFT_SLAB + WAY_SW * 9 ** LEFT_FRUIT + WAY_NW * 9 ** LEFT_SLAB_NEW);
  out.count[LEFT_POD] = 1;
  out.count[LEFT_SLAB] = 2;
  out.count[LEFT_FRUIT] = 15;
  out.count[LEFT_SLAB_NEW] = 40;
  assert.equal(left_pack_counts(out), 1 + 2 * 8 ** 5 * 16 + 15 * 8 ** 5 * 16 ** 2 + 15 * 8 ** 5 * 16 ** 3);   // 40 is told as 15
  assert.equal(left_total(out), 1 + 2 + 15 + 40);
});

// -- fruit -----------------------------------------------------------------------------------------------

test('fruit: a bush with fruit that is seen and can be reached counts, and the way is the compass word beyond two tiles, close by within them', () => {
  const lv = field(30, 30, [bush(0, 15, 10)]);
  const out = left_new();
  left_fill(game_at(15, 16), lv, out);
  assert.equal(out.count[LEFT_FRUIT], 1);
  assert.equal(out.way[LEFT_FRUIT], WAY_N);
  assert.deepEqual([out.bar_n, out.near_kind, out.near_way], [1, LEFT_FRUIT, WAY_N]);
  left_fill(game_at(15, 12), lv, out);
  assert.equal(out.way[LEFT_FRUIT], WAY_CLOSE);   // two tiles off: close by
  left_fill(game_at(15, 13), lv, out);
  assert.equal(out.way[LEFT_FRUIT], WAY_N);        // three off: the word
});

test('fruit: the eight words, from the replay\'s own bearings (a bush 7 tiles away on the compass)', () => {
  const cases = [[0, -7, WAY_N], [7, -7, WAY_NE], [7, 0, WAY_E], [7, 7, WAY_SE], [0, 7, WAY_S], [-7, 7, WAY_SW], [-7, 0, WAY_W], [-7, -7, WAY_NW]];
  for (const [dx, dy, way] of cases) {
    const lv = field(30, 30, [bush(0, 15 + dx, 15 + dy)]);
    const out = left_new();
    left_fill(game_at(15, 15), lv, out);
    assert.equal(out.way[LEFT_FRUIT], way, `bush at ${dx},${dy}`);
  }
});

test('fruit: a bare bush, and a bush under the veil, are not counted', () => {
  const lv = field(30, 30, [bush(0, 15, 10)]);
  const g = game_at(15, 16);
  const out = left_new();
  game_here(g).bare[0] = 1;
  left_fill(g, lv, out);
  assert.equal(out.count[LEFT_FRUIT], 0);
  assert.equal(out.near_kind, LEFT_FRUIT);   // nothing at all: the record names fruit and close by
  assert.equal(out.near_way, WAY_CLOSE);
  game_here(g).bare[0] = 0;
  const veiled = field(30, 30, [bush(0, 15, 10)], true);
  left_fill(g, veiled, out);
  assert.equal(out.count[LEFT_FRUIT], 0);
});

test('the nearest of a kind is the first of the nearest in list order; counts add up', () => {
  const lv = field(30, 30, [bush(0, 12, 10), bush(1, 18, 10), bush(2, 15, 5)]);
  const out = left_new();
  left_fill(game_at(15, 12), lv, out);   // b0 and b1 are 3 off, b2 is 7 off
  assert.equal(out.count[LEFT_FRUIT], 3);
  assert.equal(out.way[LEFT_FRUIT], WAY_NW);   // b0 is first of the two at 3 (the reference's reduce keeps the earlier on a tie)
  left_fill(game_at(16, 13), lv, out);
  assert.equal(out.way[LEFT_FRUIT], WAY_NE);   // now b1 (3 off) is nearer than b0 (4 off)
});

test('a record is refilled, not added to: a second fill starts from nothing', () => {
  const lv = field(30, 30, [bush(0, 15, 10)]);
  const g = game_at(15, 16);
  const out = left_new();
  left_fill(g, lv, out);
  left_fill(g, lv, out);
  assert.equal(out.count[LEFT_FRUIT], 1);
  assert.equal(left_total(out), 1);
});

// -- pods, what a slab left, slabs not yet pushed ----------------------------------------------------------

test('a pod lying in sight counts as a pod; a slab with something left counts; a slab not yet pushed is listed for the Call and not counted by the bottom line', () => {
  const lv = field(30, 30, [slab(0, 5, 5), slab(1, 25, 25)]);
  const g = game_at(15, 15);
  const pl = game_here(g);
  podw_put(pl.pod, 20, 15, 0, HOW_SLAB);
  pl.slab.left[0] = 3;   // slab 0 was pushed and left something on its old tile
  const out = left_new();
  left_fill(g, lv, out);
  assert.deepEqual(Array.from(out.count), [1, 0, 0, 0, 0, 0, 1, 0, 1]);   // pod, the stone family's five (none here), slab find, fruit, a slab not yet pushed (s1)
  assert.equal(out.way[LEFT_POD], WAY_E);
  assert.equal(out.way[LEFT_SLAB], WAY_NW);
  assert.equal(out.way[LEFT_SLAB_NEW], WAY_SE);
  assert.equal(out.bar_n, 2);          // the bottom line counts the first three kinds
  assert.equal(left_total(out), 3);    // the Call lists all four
});

test('a pushed slab that left nothing is not counted at all', () => {
  const lv = field(30, 30, [slab(0, 5, 5)]);
  const g = game_at(15, 15);
  game_here(g).slab.moved[0] = 1;
  const out = left_new();
  left_fill(g, lv, out);
  assert.equal(left_total(out), 0);
});

test('the nearest of all: the one nearest wins; on a tie the first in the order pods, slab finds, fruit', () => {
  const lv = field(30, 30, [slab(0, 15, 8), bush(0, 15, 8 + 14), bush(1, 22, 15)]);
  const g = game_at(15, 15);
  const pl = game_here(g);
  pl.slab.left[0] = 1;
  const out = left_new();
  left_fill(g, lv, out);   // slab find 7 north, fruit 7 east: the slab find comes first
  assert.deepEqual([out.near_kind, out.near_way, out.bar_n], [LEFT_SLAB, WAY_N, 3]);   // (the third is the fruit 7 south)
  podw_put(pl.pod, 8, 15, 0, HOW_SLAB);   // a pod 7 west: pods come before the others
  left_fill(g, lv, out);
  assert.deepEqual([out.near_kind, out.near_way, out.bar_n], [LEFT_POD, WAY_W, 4]);
  podw_put(pl.pod, 17, 15, 0, HOW_SLAB);  // a pod 2 away is nearer than all
  left_fill(g, lv, out);
  assert.deepEqual([out.near_kind, out.near_way], [LEFT_POD, WAY_CLOSE]);
});

// -- the reference's recordings ---------------------------------------------------------------------------

const MID_KIND = { 'a pod': LEFT_POD, 'a pushed slab': LEFT_SLAB, fruit: LEFT_FRUIT };
const MID_WAY = { 'close by': WAY_CLOSE, north: WAY_N, 'north-east': WAY_NE, east: WAY_E, 'south-east': WAY_SE, south: WAY_S, 'south-west': WAY_SW, west: WAY_W, 'north-west': WAY_NW };

test('the bottom line of every slab recording: the nearest thing to take, its way and "N more to take" are the reference\'s, press by press', () => {
  const tail = /(a pod|a pushed slab|fruit) (close by|north-east|north-west|south-east|south-west|north|south|east|west)(?: · (\d+) more to take)?$/;
  let compared = 0;
  let none = 0;
  const out = left_new();
  for (const [place, name] of SLAB_REPLAYS) {
    replay_play(place, name, (s, g, lv, i) => {
      left_fill(g, lv, out);
      if (/ light to the next place$/.test(s.mid)) return;   // the edge word replaces the thing to take (the bottom line's, not this module's)
      const m = tail.exec(s.mid);
      if (m === null) {
        assert.match(s.mid, /nothing (in sight|left) to take/, `${name} press ${i + 1}`);   // "explored · nothing left to take" once the place is walked
        assert.equal(out.bar_n, 0, `${name} press ${i + 1}: nothing to take`);
        none += 1;
        return;
      }
      assert.equal(out.near_kind, MID_KIND[m[1]], `${name} press ${i + 1}: ${s.mid}`);
      assert.equal(out.near_way, MID_WAY[m[2]], `${name} press ${i + 1}: ${s.mid}`);
      assert.equal(out.bar_n - 1, m[3] === undefined ? 0 : Number(m[3]), `${name} press ${i + 1}: ${s.mid}`);
      compared += 1;
    });
  }
  assert.ok(compared > 100, 'compared ' + compared);
  assert.ok(none > 100, 'nothing-to-take presses ' + none);
});

// A 7 x 5 field with a wall of blocked tiles across column 3, open only at the top row (y 0).
function walled() {
  const p = place_hand(7, 5);
  for (let y = 1; y < 5; y++) p.tiles[y * 7 + 3] = 1;
  const lv = level_make(p, blocked);
  lv.veilable.fill(0);
  return lv;
}

test('the side round a wall: the compass while its step can be walked nearer, else the first step of the walking way', () => {
  const lv = walled();
  const to = (x, y, way) => { const g = game_at(x, y); return left_way_round(g, lv, 5, 4, way); };
  assert.equal(to(2, 4, WAY_E), WAY_N, 'east is the wall: the way round starts north');
  assert.equal(to(1, 4, WAY_E), WAY_E, 'east can still be walked: the compass');
  assert.equal(to(2, 1, WAY_SE), WAY_N, 'a corner whose legs lead nowhere nearer');
  assert.equal(to(2, 0, WAY_SE), WAY_SE, 'the corner, one leg of which is open: the compass kept');
  assert.equal(to(4, 0, WAY_SE), WAY_SE, 'past the wall: the compass again, and never back');
  assert.equal(to(5, 4, WAY_CLOSE), WAY_CLOSE, 'on the tile');
});

test('the side round a wall stays the compass when no walking way exists', () => {
  const p = place_hand(7, 5);
  for (let y = 0; y < 5; y++) p.tiles[y * 7 + 3] = 1;
  const lv = level_make(p, blocked);
  lv.veilable.fill(0);
  assert.equal(left_way_round(game_at(1, 4), lv, 5, 4, WAY_E), WAY_E);
});

test('the side round a rim line: a tile across the line that lies nearer by another way is no step, so the line names the open step', () => {
  const p = place_hand(7, 5);
  p.rim[4 * 7 + 2] = 1 << DIR_RIGHT;
  const lv = level_make(p, blocked);
  lv.veilable.fill(0);
  assert.equal(left_way_round(game_at(2, 4), lv, 5, 4, WAY_E), WAY_N, 'east is across the line: the way round starts north');
  assert.equal(left_way_round(game_at(2, 3), lv, 5, 4, WAY_E), WAY_E, 'one row up the step east is open');
});
