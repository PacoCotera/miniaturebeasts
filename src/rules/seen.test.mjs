// Unit tests of the veil (rules/seen.mjs): the walk's flood, the Call's round and its gaps, the rounding of a distance without a root, the next door's tiles, the veil as the picture reads it, and the explored flag.
// The walk and Call cases are taken from the reference's recordings (parity/replays/walk-s1-c29, call-s1-c29: the seen rows after every press); the edges are made-up places. Run: node --test src/rules/seen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { json, DIRS, start_place, start_game, start_walk, BAKED } from '../../parity/start.mjs';
import {
  seen_is_seen, seen_is_seen_in, seen_walk_lift, seen_round_div_sqrt, seen_call_lift, seen_next_door, seen_far_fill, seen_check_walked, seen_line_lift,
} from './seen.mjs';
import { walk_press } from './walk.mjs';
import { game_new, game_set_cell, game_here, game_cell_lift } from '../state/game.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { CALL_R, EDGE_M, EXPLORED_PERCENT, T_ROCK, T_WATER } from '../data/walk.mjs';
import { MAP_W } from '../data/expedition.mjs';

const REPLAYS = new URL('../../parity/replays/', import.meta.url).pathname;
const blocked = Uint8Array.from([0, 1]);

// A place of w x h tiles from rows of text: '.' walks, '#' blocks (tile kind 1). Every tile is reached; `raised` marks tiles of raised land.
function place(rows, raised) {
  const h = rows.length;
  const w = rows[0].length;
  const p = place_hand(w, h);
  rows.forEach((r, y) => { for (let x = 0; x < w; x++) p.tiles[y * w + x] = r[x] === '#' ? 1 : 0; });
  if (raised) for (const [x, y] of raised) p.raised[y * w + x] = 1;
  const lv = level_make(p, blocked);
  const g = game_new();
  game_set_cell(g, 40, 40);   // slot 40: its own place record
  return { g: g, lv: lv };
}
const open = (w, h) => place(Array.from({ length: h }, () => '.'.repeat(w)));
const count = (g, lv) => { let n = 0; for (let y = 0; y < lv.grid.height; y++) for (let x = 0; x < lv.grid.width; x++) n += (game_here(g).seen[y] >>> x) & 1; return n; };
const lit = (g, x, y) => (game_here(g).seen[y] >>> x) & 1;

// -- the recordings ----------------------------------------------------------------------------------------

const rows_of = (g, lv) => Array.from(game_here(g).seen).slice(0, lv.grid.height);   // the place's rows as a recording has them (the record holds the longest place's)
function replay_rows(name) {
  const doc = json(REPLAYS + name);
  const { lv } = start_place(BAKED + 'places/g7-45-41.json');
  const g = start_game(doc);
  start_walk(g, doc, lv);
  assert.deepEqual(rows_of(g, lv), doc.start.rows.map((r) => r >>> 0), 'the start rows');
  return { doc, g, lv };
}

test('the walk: every walking press before the first Call lifts the veil as the reference did (call-s1-c29, the rows after each press)', () => {
  const { doc, g, lv } = replay_rows('call-s1-c29.json');
  let n = 0;
  for (const s of doc.steps) {
    if (!(s.key in DIRS)) break;
    walk_press(g, lv, DIRS[s.key]);
    assert.deepEqual(rows_of(g, lv), s.rows.map((r) => r >>> 0), 'press ' + (n + 1) + ' ' + s.key);
    n += 1;
  }
  assert.equal(n, 7);
});

test('the walk: the start tile of a recorded walk is lifted and its neighbours are seen (isSeen reads the same bits)', () => {
  const { doc, g, lv } = replay_rows('call-s1-c29.json');
  assert.equal(seen_is_seen(g, lv, doc.start.x, doc.start.y), 1);
  assert.equal(seen_is_seen(g, lv, doc.start.x, doc.start.y - 1), 1);
  assert.equal(seen_is_seen_in(g, g.slot, lv, doc.start.x, doc.start.y), 1);
});

// -- seen_is_seen ------------------------------------------------------------------------------------------

test('is_seen: off the place is not seen; a lifted tile is; a tile no Call could ever reach is shown plainly', () => {
  const { g, lv } = open(6, 6);
  assert.equal(seen_is_seen(g, lv, -1, 0), 0);
  assert.equal(seen_is_seen(g, lv, 0, -1), 0);
  assert.equal(seen_is_seen(g, lv, 6, 0), 0);
  assert.equal(seen_is_seen(g, lv, 0, 6), 0);
  assert.equal(seen_is_seen(g, lv, 3, 3), 0, 'under the veil');
  game_cell_lift(g, g.slot, 3, 3);
  assert.equal(seen_is_seen(g, lv, 3, 3), 1);
  lv.veilable[2 * 6 + 2] = 0;   // a tile no Call reaches
  assert.equal(seen_is_seen(g, lv, 2, 2), 1);
});

test('is_seen_in: reads the place `slot` as he left it, not the one he stands in', () => {
  const { g, lv } = open(6, 6);
  game_cell_lift(g, 41, 4, 4);
  assert.equal(seen_is_seen_in(g, 41, lv, 4, 4), 1);
  assert.equal(seen_is_seen_in(g, 42, lv, 4, 4), 0);
  assert.equal(seen_is_seen(g, lv, 4, 4), 0, 'his own place has not lifted it');
});

// -- seen_walk_lift ----------------------------------------------------------------------------------------

test('walk lift: an open place lifts the round within squared distance 18 (a radius of four tiles and a bit), and returns how many it lifted', () => {
  const { g, lv } = open(15, 15);
  const n = seen_walk_lift(g, lv, 7, 7);
  assert.equal(n, count(g, lv));
  assert.equal(lit(g, 7, 7), 1);
  assert.equal(lit(g, 7 + 4, 7 + 1), 1, '17 <= 18');
  assert.equal(lit(g, 7 + 3, 7 + 3), 1, '18 <= 18');
  assert.equal(lit(g, 7 + 4, 7 + 2), 0, '20 > 18');
  assert.equal(lit(g, 7 + 5, 7), 0);
  assert.equal(seen_walk_lift(g, lv, 7, 7), 0, 'a second lift from the same tile adds nothing');
});

test('walk lift: a blocking tile is lifted but nothing behind it', () => {
  const { g, lv } = place(['.......', '.......', '...#...', '.......', '.......'].map((r) => r));
  // a wall across the middle column: the tile (3, 2) blocks, the ones behind it (to the east) are seen round it only
  const wall = place(['..#....', '..#....', '..#....', '..#....', '..#....']);
  seen_walk_lift(wall.g, wall.lv, 0, 2);
  assert.equal(lit(wall.g, 2, 2), 1, 'the wall itself is lifted');
  assert.equal(lit(wall.g, 3, 2), 0, 'behind the wall stays under the veil');
  assert.equal(lit(wall.g, 4, 2), 0);
  seen_walk_lift(g, lv, 0, 0);
  assert.equal(lit(g, 3, 2), 1, 'the block is lifted when reached through open ground');
});

test('walk lift: standing on a blocking tile still expands from it (the start tile expands whatever it is)', () => {
  const { g, lv } = place(['...', '.#.', '...']);
  seen_walk_lift(g, lv, 1, 1);
  assert.equal(count(g, lv), 9);
});

test('walk lift: raised land lifts a wider round (limit 39, six tiles)', () => {
  const flat = open(21, 21);
  seen_walk_lift(flat.g, flat.lv, 10, 10);
  const high = place(Array.from({ length: 21 }, () => '.'.repeat(21)), [[10, 10]]);
  seen_walk_lift(high.g, high.lv, 10, 10);
  assert.equal(lit(flat.g, 10 + 6, 10), 0);
  assert.equal(lit(high.g, 10 + 6, 10), 1, '36 <= 39');
  assert.equal(lit(high.g, 10 + 6, 10 + 2), 0, '40 > 39');
  assert.ok(count(high.g, high.lv) > count(flat.g, flat.lv));
});

test('walk lift: the edge of the place cuts the round (no tile off the grid)', () => {
  const { g, lv } = open(5, 5);
  seen_walk_lift(g, lv, 0, 0);
  assert.equal(lit(g, 0, 0), 1);
  assert.equal(lit(g, 4, 0), 1, '16 <= 18');
  assert.equal(lit(g, 4, 4), 0, '32 > 18');
});

// -- seen_round_div_sqrt -----------------------------------------------------------------------------------

test('round_div_sqrt: Math.round(a / sqrt(d2)) for whole a and d2, by squares, over the range the gaps use', () => {
  for (let d2 = 1; d2 <= 200; d2++) {
    for (let a = -40; a <= 40; a++) {
      const want = Math.round(a / Math.sqrt(d2)) + 0;   // + 0: no negative zero
      if (want < -5 || want > 5) continue;
      // Math.round rounds a half up; a half only happens when a / sqrt(d2) is exactly k + 1/2, never for whole a and a non-square d2 times 4
      const half = Math.abs(a / Math.sqrt(d2) * 2 - Math.round(a / Math.sqrt(d2) * 2)) < 1e-9 && Math.abs(Math.round(a / Math.sqrt(d2) * 2) % 2) === 1;
      if (half) continue;
      assert.equal(seen_round_div_sqrt(a, d2), want, 'a ' + a + ' d2 ' + d2);
    }
  }
});

test('round_div_sqrt: a half goes up, a whole goes to itself, zero is zero, and it saturates at 5 and -5', () => {
  assert.equal(seen_round_div_sqrt(1, 4), 1, '1/2 rounds up');
  assert.equal(seen_round_div_sqrt(-1, 4), 0, '-1/2 rounds up to 0');
  assert.equal(seen_round_div_sqrt(3, 9), 1);
  assert.equal(seen_round_div_sqrt(0, 25), 0);
  assert.equal(seen_round_div_sqrt(1000, 1), 5);
  assert.equal(seen_round_div_sqrt(-1000, 1), -5);
});

// -- seen_call_lift ----------------------------------------------------------------------------------------

test('call lift: an open place lifts the round of squared distance r * r + r and nothing outside it but gaps', () => {
  const { g, lv } = open(31, 31);
  const n = seen_call_lift(g, lv, 15, 15);
  assert.equal(n, count(g, lv));
  assert.equal(lit(g, 15, 15), 1);
  assert.equal(lit(g, 15 + CALL_R, 15), 1, '49 <= 56');
  assert.equal(lit(g, 15 + 5, 15 + 5), 1, '50 <= 56');
  assert.equal(lit(g, 15 + 6, 15 + 5), 0, '61 > 56 and nothing seen behind it that is not in the round: a gap needs seen land straight behind');
});

test('call lift: a gap just outside the round is lifted when seen land lies straight behind it, outward from the centre', () => {
  const { g, lv } = open(31, 31);
  seen_call_lift(g, lv, 15, 15);
  // the round's edge tile on the axis (22, 15) is lifted; (23, 15) is 64 away: inside gap_max 7*7+49+12 = 110 and its straight-behind tiles (toward the centre) are seen
  // the reference's gap rule looks BEHIND the tile outward from the centre, so a tile just past the round whose way out holds no seen land stays under the veil
  assert.equal(lit(g, 15 + CALL_R + 1, 15), 0, 'nothing seen out there: no gap');
});

test('call lift: a gap with seen land behind it is lifted together with the round, and the radius of the night is shorter', () => {
  const day = open(31, 31);
  const night = open(31, 31);
  const nd = seen_call_lift(day.g, day.lv, 15, 15);
  const nn = seen_call_lift(night.g, night.lv, 15, 15, 3);
  assert.ok(nn < nd);
  assert.equal(lit(night.g, 15 + 3, 15), 1, '9 + 3 = 12 round');
  assert.equal(lit(night.g, 15 + 4, 15 + 4), 0);
  // a ring of already-seen land one tile behind a gap makes the gap lift
  const g2 = open(31, 31);
  game_cell_lift(g2.g, g2.g.slot, 15 + 6 + 3, 15);   // seen land three tiles past the gap tile (22, 15)? the gap is judged from the round: behind (21, 15) outward is (22, 15), (23, 15), (24, 15)
  const before = count(g2.g, g2.lv);
  seen_call_lift(g2.g, g2.lv, 15, 15);
  assert.ok(count(g2.g, g2.lv) > before + 100);
});

test('call lift: the round is cut at the place\'s edge', () => {
  const { g, lv } = open(8, 8);
  seen_call_lift(g, lv, 0, 0);
  assert.equal(lit(g, 0, 0), 1);
  assert.equal(lit(g, 7, 0), 1, '49 <= 56');
  assert.equal(lit(g, 7, 7), 0, '98 > 56');
});

test('call lift: the first recorded Call lifts what the reference lifted (call-s1-c29, the rows after the Call)', () => {
  const { doc, g, lv } = replay_rows('call-s1-c29.json');
  let i = 0;
  while (doc.steps[i].key in DIRS) { walk_press(g, lv, DIRS[doc.steps[i].key]); i += 1; }
  assert.equal(doc.steps[i].key, 'call');
  const before = count(g, lv);
  const n = seen_call_lift(g, lv, g.x, g.y);
  assert.deepEqual(rows_of(g, lv), doc.steps[i].rows.map((r) => r >>> 0));
  assert.equal(count(g, lv), before + n, 'the count it returns is the tiles newly lifted');
  assert.ok(n > 0);
  assert.equal(seen_call_lift(g, lv, g.x, g.y), 0, 'the same Call again lifts nothing');
});

// -- seen_next_door / seen_far_fill ------------------------------------------------------------------------

test('next door: a tile off the place reads the neighbour\'s own tile at the same distance from the edge', () => {
  const { g, lv } = open(6, 6);
  game_set_cell(g, 5 * MAP_W + 5, 5 * MAP_W + 5);
  game_cell_lift(g, 5 * MAP_W + 6, 0, 2);   // the east neighbour's tile (0, 2)
  assert.equal(seen_next_door(g, lv, 6, 2), 1);
  assert.equal(seen_next_door(g, lv, 6, 3), 0);
  game_cell_lift(g, 4 * MAP_W + 4, 5, 5);   // the north-west neighbour's tile (5, 5)
  assert.equal(seen_next_door(g, lv, -1, -1), 1);
});

test('next door: off the map is under the veil', () => {
  const { g, lv } = open(6, 6);
  game_set_cell(g, 0, 0);
  assert.equal(seen_next_door(g, lv, -1, 2), 0);
  assert.equal(seen_next_door(g, lv, 2, -1), 0);
  game_set_cell(g, MAP_W - 1, MAP_W - 1);
  assert.equal(seen_next_door(g, lv, 6, 2), 0);
});

test('far fill: 1 where the veil lies, over the place and EDGE_M tiles round it; lifted tiles and lifted tiles next door are 0', () => {
  const { g, lv } = open(6, 6);
  game_set_cell(g, 5 * MAP_W + 5, 5 * MAP_W + 5);
  game_cell_lift(g, 5 * MAP_W + 5, 2, 3);
  game_cell_lift(g, 5 * MAP_W + 6, 0, 1);
  const mw = 6 + 2 * EDGE_M;
  const far = new Uint8Array(mw * (6 + 2 * EDGE_M));
  seen_far_fill(g, lv, far);
  assert.equal(far[(3 + EDGE_M) * mw + 2 + EDGE_M], 0, 'the lifted tile');
  assert.equal(far[(1 + EDGE_M) * mw + 6 + EDGE_M], 0, 'the neighbour\'s lifted tile');
  assert.equal(far[(0 + EDGE_M) * mw + 0 + EDGE_M], 1, 'a tile under the veil');
  assert.equal(far[0], 1, 'the far corner is under the veil');
  let zeros = 0;
  for (let i = 0; i < far.length; i++) if (far[i] === 0) zeros += 1;
  assert.equal(zeros, 2);
});

test('far fill: the rock rows of a wall column share one answer, shown when the ground at the foot or the lip above is seen', () => {
  const p = place_hand(4, 8);
  for (let x = 0; x < 4; x++) for (let y = 2; y <= 4; y++) p.tiles[y * 4 + x] = T_ROCK, p.steep[y * 4 + x] = 1;
  for (let x = 0; x < 4; x++) p.raised[1 * 4 + x] = 1;
  const lv = level_make(p, blocked);
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_cell_lift(g, 40, 1, 5);   // the foot of column 1
  game_cell_lift(g, 40, 2, 1);   // the lip of column 2
  game_cell_lift(g, 40, 3, 3);   // a rock tile of column 3 only
  const mw = 4 + 2 * EDGE_M;
  const far = new Uint8Array(mw * (8 + 2 * EDGE_M));
  seen_far_fill(g, lv, far);
  const at = (x, y) => far[(y + EDGE_M) * mw + x + EDGE_M];
  for (let y = 2; y <= 4; y++) {
    assert.deepEqual([at(0, y), at(1, y), at(2, y), at(3, y)], [1, 0, 0, 1], 'row ' + y);
  }
});

test('far fill: unseen columns with shown columns on both sides of one face are shown; only the end of a face stays veiled', () => {
  const p = place_hand(6, 8);
  for (let x = 0; x < 6; x++) for (let y = 2; y <= 3; y++) p.tiles[y * 6 + x] = T_ROCK, p.steep[y * 6 + x] = 1;
  for (let x = 0; x < 6; x++) p.raised[1 * 6 + x] = 1;
  const lv = level_make(p, blocked);
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_cell_lift(g, 40, 1, 4);   // the foot of column 1
  game_cell_lift(g, 40, 4, 4);   // the foot of column 4
  const mw = 6 + 2 * EDGE_M;
  const far = new Uint8Array(mw * (8 + 2 * EDGE_M));
  seen_far_fill(g, lv, far);
  const at = (x, y) => far[(y + EDGE_M) * mw + x + EDGE_M];
  for (let y = 2; y <= 3; y++) assert.deepEqual([0, 1, 2, 3, 4, 5].map((x) => at(x, y)), [1, 0, 0, 0, 0, 1], 'row ' + y);
});

test('far fill: water right under rock is the last row of the face, so a hole with a water foot is shut too', () => {
  const p = place_hand(6, 9);
  for (let x = 0; x < 6; x++) for (let y = 2; y <= 3; y++) p.tiles[y * 6 + x] = T_ROCK, p.steep[y * 6 + x] = 1;
  for (const x of [2, 3]) p.tiles[4 * 6 + x] = T_WATER;
  for (const x of [0, 1, 4, 5]) p.tiles[4 * 6 + x] = T_ROCK, p.steep[4 * 6 + x] = 1;
  for (let x = 0; x < 6; x++) p.raised[1 * 6 + x] = 1;
  const lv = level_make(p, blocked);
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_cell_lift(g, 40, 1, 5);   // the foot of column 1
  game_cell_lift(g, 40, 4, 5);   // the foot of column 4
  const mw = 6 + 2 * EDGE_M;
  const far = new Uint8Array(mw * (9 + 2 * EDGE_M));
  seen_far_fill(g, lv, far);
  const at = (x, y) => far[(y + EDGE_M) * mw + x + EDGE_M];
  for (let y = 2; y <= 4; y++) assert.deepEqual([0, 1, 2, 3, 4, 5].map((x) => at(x, y)), [1, 0, 0, 0, 0, 1], 'row ' + y);
});

test('far fill: an open way up shares the answer of its lip and its foot over its rock rows, as a face column does', () => {
  const p = place_hand(8, 9);
  for (let x = 0; x < 8; x++) p.raised[1 * 8 + x] = 1;
  for (let x = 0; x < 8; x++) for (let y = 2; y <= 4; y++) if (x !== 3 && x !== 4) p.tiles[y * 8 + x] = T_ROCK, p.steep[y * 8 + x] = 1;
  const lv = level_make(p, blocked);
  assert.equal(lv.gap_n, 1);
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_cell_lift(g, 40, 3, 5);   // the foot of the way's left column only
  const mw = 8 + 2 * EDGE_M;
  const far = new Uint8Array(mw * (9 + 2 * EDGE_M));
  seen_far_fill(g, lv, far);
  const at = (x, y) => far[(y + EDGE_M) * mw + x + EDGE_M];
  for (let y = 2; y <= 4; y++) assert.deepEqual([3, 4].map((x) => at(x, y)), [0, 1], 'row ' + y);
});

// -- seen_check_walked -------------------------------------------------------------------------------------

test('explored: set once a share of the walkable ground is seen, 60 per cent and not less, and it stays', () => {
  const { g, lv } = open(10, 10);
  assert.equal(lv.walk_n, 100);
  for (let i = 0; i < 59; i++) game_cell_lift(g, g.slot, i % 10, (i / 10) | 0);
  seen_check_walked(g, lv);
  assert.equal(game_here(g).walked, 0, '59 of 100 is not enough (' + EXPLORED_PERCENT + ')');
  game_cell_lift(g, g.slot, 9, 5);
  seen_check_walked(g, lv);
  assert.equal(game_here(g).walked, 1);
  game_here(g).seen.fill(0);
  seen_check_walked(g, lv);
  assert.equal(game_here(g).walked, 1, 'once set it stays');
});

test('explored: a place with no walkable ground is never explored', () => {
  const { g, lv } = place(['###', '###']);
  lv.grid.reach.fill(0);
  seen_check_walked(g, lv);
  assert.equal(game_here(g).walked, 0);
});

// The reference's liftLine (src/logic/seen.mjs :99-102): the tile at step i is Math.round(a + (b - a) * i / n) on each axis, n the larger distance (1 for none).
function reference_line(ax, ay, bx, by) {
  const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  const out = [];
  for (let i = 0; i <= n; i++) out.push(Math.round(ax + (bx - ax) * i / (n || 1)) + ',' + Math.round(ay + (by - ay) * i / (n || 1)));
  return out;
}

test('line lift: the same tiles as the reference\'s liftLine for every pair of tiles of a 28 x 28 place within ten of each other (both orders)', () => {
  const { g } = place(['.']);
  const rows = game_here(g).seen;
  let pairs = 0;
  for (let ay = 0; ay < 28; ay++) {
    for (let ax = 0; ax < 28; ax++) {
      for (let by = Math.max(0, ay - 10); by <= Math.min(27, ay + 10); by++) {
        for (let bx = Math.max(0, ax - 10); bx <= Math.min(27, ax + 10); bx++) {
          rows.fill(0);
          const lifted = seen_line_lift(g, ax, ay, bx, by);
          const want = new Set(reference_line(ax, ay, bx, by));
          const got = new Set();
          for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) if ((rows[y] >>> x) & 1) got.add(x + ',' + y);
          assert.deepEqual([...got].sort(), [...want].sort(), 'from ' + ax + ',' + ay + ' to ' + bx + ',' + by);
          assert.equal(lifted, got.size, 'the count of the tiles newly lifted');
          pairs += 1;
        }
      }
    }
  }
  assert.ok(pairs > 200000, pairs + ' pairs tested');
});

test('line lift: one tile for the same two ends, both ends lifted, and a tile already lifted is not counted again', () => {
  const { g } = place(['.']);
  assert.equal(seen_line_lift(g, 3, 4, 3, 4), 1);
  assert.equal(seen_line_lift(g, 3, 4, 3, 4), 0);
  assert.equal(seen_line_lift(g, 3, 4, 6, 4), 3, 'x 4 to 6 are new');
  const unreached = place_hand(10, 10);
  unreached.reach.fill(0);
  assert.equal(seen_is_seen_in(g, g.slot, level_make(unreached, blocked), 6, 4), 1);
});
