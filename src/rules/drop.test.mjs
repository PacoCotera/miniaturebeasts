// Unit tests of a Tuliko's drop (rules/drop.mjs): a fright within two tiles of a lip takes her down it when its foot is free; a foot that
// is taken, or no lip near, leaves her to run as before. Run: node --test src/rules/drop.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { drop_scene, DROP_COLS, wild } from './wild-scene.test.mjs';
import { flight_start } from './flight.mjs';
import { drop_foot_free, DROP_ROWS } from './drop.mjs';
import { ST_IDLE, ST_FLEE } from '../data/creatures.mjs';
import { game_set_pos } from '../state/game.mjs';

const TULIKO = 19;
const LIP = 5;

function tuliko_at(x, y) {
  const s = drop_scene();
  return { ...s, i: wild(s, { id: 62, sp: TULIKO, x, y }) };
}

test('startled with a lip within two tiles she goes down it and walks on', () => {
  const s = tuliko_at(DROP_COLS[1], LIP - 1);
  flight_start(s.g, s.lv, s.i);
  assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i], s.pl.cr_st[s.i]], [DROP_COLS[1], LIP + DROP_ROWS, ST_IDLE]);
});

test('with no lip near, or on low ground, she runs as before', () => {
  const far = tuliko_at(2, 12);
  flight_start(far.g, far.lv, far.i);
  assert.equal(far.pl.cr_st[far.i], ST_FLEE);
  const low = tuliko_at(DROP_COLS[1], LIP + DROP_ROWS);
  flight_start(low.g, low.lv, low.i);
  assert.equal(low.pl.cr_st[low.i], ST_FLEE);
});

test('a foot with him on it is no way down; the next lip with a free foot is', () => {
  const s = tuliko_at(DROP_COLS[0], LIP);
  game_set_pos(s.g, DROP_COLS[0], LIP + DROP_ROWS);
  assert.equal(drop_foot_free(s.g, s.lv, s.i, DROP_COLS[0], LIP), 0);
  assert.equal(drop_foot_free(s.g, s.lv, s.i, DROP_COLS[1], LIP), 1);
  flight_start(s.g, s.lv, s.i);
  assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], [DROP_COLS[1], LIP + DROP_ROWS]);
});
