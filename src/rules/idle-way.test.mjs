// Unit tests of rules/idle-way.mjs on its own: the compass word of a turn, the step vector of a way and the facing that turns him toward a tile. The first cases are copied from idle.test.mjs (which keeps them);
// the replay cases are the "Way back" words of parity/replays/expedition-s1-c196-map.json (recorded on the reference f901589).
// Run: node --test src/rules/idle-way.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { idle_way_of, idle_way_vx, idle_way_vy, idle_face_of } from './idle-way.mjs';
import { json } from '../../parity/start.mjs';
import { MAP_W } from '../data/expedition.mjs';
import {
  DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, WAY_CLOSE, WAY_N, WAY_NE, WAY_E, WAY_SE, WAY_S, WAY_SW, WAY_W, WAY_NW,
} from '../data/walk.mjs';

const REPLAY = new URL('../../parity/replays/expedition-s1-c196-map.json', import.meta.url).pathname;
const WAY_WORD = { north: WAY_N, east: WAY_E, south: WAY_S, west: WAY_W, northeast: WAY_NE, southeast: WAY_SE, southwest: WAY_SW, northwest: WAY_NW };

test('the compass word of a turn is the reference\'s dirWord, on whole numbers (copied from idle.test.mjs)', () => {
  assert.equal(idle_way_of(0, 0), WAY_CLOSE);
  assert.equal(idle_way_of(0, -5), WAY_N);
  assert.equal(idle_way_of(0, 5), WAY_S);
  assert.equal(idle_way_of(5, 0), WAY_E);
  assert.equal(idle_way_of(-5, 0), WAY_W);
  assert.equal(idle_way_of(3, -3), WAY_NE);
  assert.equal(idle_way_of(3, 3), WAY_SE);
  assert.equal(idle_way_of(-3, 3), WAY_SW);
  assert.equal(idle_way_of(-3, -3), WAY_NW);
  assert.equal(idle_way_of(9, -3), WAY_E);     // a leg more than twice the other is said alone
  assert.equal(idle_way_of(2, 40), WAY_S);     // the short leg under 15 hundredths of the length does not lean
});

test('he turns toward a tile along the longer axis, the row on a tie, and not at all on his own tile (copied from idle.test.mjs)', () => {
  assert.equal(idle_face_of(5, 5, 9, 6), DIR_RIGHT);
  assert.equal(idle_face_of(5, 5, 1, 4), DIR_LEFT);
  assert.equal(idle_face_of(5, 5, 6, 9), DIR_DOWN);
  assert.equal(idle_face_of(5, 5, 4, 1), DIR_UP);
  assert.equal(idle_face_of(5, 5, 7, 7), DIR_RIGHT);
  assert.equal(idle_face_of(5, 5, 5, 5), -1);
});

test('replay: the way back to the flag, in the words of the check button, from the cells of the map replay', () => {
  const doc = json(REPLAY);
  let seen = 0;
  for (const s of doc.steps) {
    const m = /^Way back: ([a-z]+)$/.exec(s.ok);
    if (m === null) continue;
    const dx = (doc.start % MAP_W) - (s.pos % MAP_W);
    const dy = ((doc.start / MAP_W) | 0) - ((s.pos / MAP_W) | 0);
    assert.equal(idle_way_of(dx, dy), WAY_WORD[m[1]], `from cell ${s.pos} to the flag ${doc.start}: ${s.ok}`);
    seen += 1;
  }
  assert.ok(seen >= 2, 'the replay says the way back at least twice (east from 195, west from 197)');
});

test('replay: a way is the same word at any distance along the same line', () => {
  for (const n of [1, 2, 7, 60]) {
    assert.equal(idle_way_of(n, 0), WAY_E);
    assert.equal(idle_way_of(-n, 0), WAY_W);
    assert.equal(idle_way_of(0, n), WAY_S);
    assert.equal(idle_way_of(0, -n), WAY_N);
    assert.equal(idle_way_of(n, n), WAY_SE);
  }
});

test('a short leg, over or under the 15 hundredths of the length, leaves the long leg\'s word alone (a leg under half the other never leans into a corner)', () => {
  for (const [dx, dy, way] of [[3, 19, WAY_S], [3, 15, WAY_S], [3, 20, WAY_S], [-3, -15, WAY_N], [3, -15, WAY_N], [-3, 15, WAY_S], [15, 3, WAY_E], [-15, -3, WAY_W]]) {
    assert.equal(idle_way_of(dx, dy), way, `${dx},${dy}`);
  }
});

test('a leg more than twice the other is said alone, in all four quarters; exactly twice leans', () => {
  assert.equal(idle_way_of(5, 2), WAY_E);
  assert.equal(idle_way_of(-5, 2), WAY_W);
  assert.equal(idle_way_of(2, 5), WAY_S);
  assert.equal(idle_way_of(2, -5), WAY_N);
  assert.equal(idle_way_of(4, 2), WAY_SE);     // dx squared equals four times dy squared: not more
  assert.equal(idle_way_of(2, 4), WAY_SE);
  assert.equal(idle_way_of(-4, -2), WAY_NW);
  assert.equal(idle_way_of(2, -4), WAY_NE);
});

test('the step vector of each way (the reference\'s DIR_VEC); none for WAY_CLOSE', () => {
  const want = [[0, 0], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  const ways = [WAY_CLOSE, WAY_N, WAY_NE, WAY_E, WAY_SE, WAY_S, WAY_SW, WAY_W, WAY_NW];
  for (let i = 0; i < ways.length; i++) {
    assert.equal(idle_way_vx(ways[i]), want[i][0], 'vx of way ' + ways[i]);
    assert.equal(idle_way_vy(ways[i]), want[i][1], 'vy of way ' + ways[i]);
  }
});

test('the vector of a way points the way the word names: a long way off in it, the word comes back', () => {
  for (const way of [WAY_N, WAY_NE, WAY_E, WAY_SE, WAY_S, WAY_SW, WAY_W, WAY_NW]) {
    assert.equal(idle_way_of(60 * idle_way_vx(way), 60 * idle_way_vy(way)), way);
  }
});

test('facing a tile: the tie of the two legs goes to the row, in all four quarters; the nearer axis loses', () => {
  assert.equal(idle_face_of(5, 5, 8, 8), DIR_RIGHT);
  assert.equal(idle_face_of(5, 5, 2, 8), DIR_LEFT);
  assert.equal(idle_face_of(5, 5, 8, 2), DIR_RIGHT);
  assert.equal(idle_face_of(5, 5, 2, 2), DIR_LEFT);
  assert.equal(idle_face_of(5, 5, 6, 5), DIR_RIGHT);
  assert.equal(idle_face_of(5, 5, 5, 6), DIR_DOWN);
  assert.equal(idle_face_of(5, 5, 5, 4), DIR_UP);
  assert.equal(idle_face_of(5, 5, 4, 5), DIR_LEFT);
  assert.equal(idle_face_of(5, 5, 6, 8), DIR_DOWN);
  assert.equal(idle_face_of(5, 5, 4, 1), DIR_UP);
});

test('facing the long-way point of a lead (60 tiles off) is the lead\'s own axis', () => {
  assert.equal(idle_face_of(10, 10, 10 + 60 * idle_way_vx(WAY_NE), 10 + 60 * idle_way_vy(WAY_NE)), DIR_RIGHT);   // a tie: the row
  assert.equal(idle_face_of(10, 10, 10 + 60 * idle_way_vx(WAY_N), 10 + 60 * idle_way_vy(WAY_N)), DIR_UP);
  assert.equal(idle_face_of(10, 10, 10 + 60 * idle_way_vx(WAY_S), 10 + 60 * idle_way_vy(WAY_S)), DIR_DOWN);
  assert.equal(idle_face_of(10, 10, 10 + 60 * idle_way_vx(WAY_W), 10 + 60 * idle_way_vy(WAY_W)), DIR_LEFT);
});
