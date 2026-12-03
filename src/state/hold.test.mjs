// Unit tests of the read-only queries the screens use (state/weather, strike, pieces, book, night and hold), imported from their own place: the part of day, where a cell lies from the flag, may End be pressed, what End would do, the tally. Run: node --test src/state/read.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { day_part } from './night.mjs';
import { book_from } from './book.mjs';
import { end_can_send, end_branch, end_seals, end_sleeper, end_tally, end_tally_shown } from './hold.mjs';
import { game_new, game_set_out, game_set_cell, game_set_phase, game_set_entered } from './game.mjs';
import { PART_FROM, DAY_PART_N, DAY_LIGHT, PART_NIGHT } from '../data/day.mjs';
import { PHASE_MAP, PHASE_PLACE, MAP_W } from '../data/expedition.mjs';
import { FROM_FLAG, FROM_EAST, FROM_WEST } from '../data/log.mjs';
import { END_NOTHING, TALLY_N, TALLY_TO } from '../data/end.mjs';

test('the part of day steps at each part start and ends at night', () => {
  assert.equal(day_part(0), 0);
  for (let i = 1; i < DAY_PART_N; i++) {
    assert.equal(day_part(PART_FROM[i]), i);
    assert.equal(day_part(PART_FROM[i] - 1), i - 1);
  }
  assert.equal(day_part(DAY_LIGHT - 1), PART_NIGHT);
});

test('from the flag: at it, east or west on a tie', () => {
  assert.equal(book_from(55, 55), FROM_FLAG);
  assert.equal(book_from(5 * MAP_W + 5, 3 * MAP_W + 7), FROM_EAST);
  assert.equal(book_from(5 * MAP_W + 5, 7 * MAP_W + 3), FROM_WEST);
});

test('End reads: sendable only at the start; nothing explored does nothing; the tally fills each count by its end', () => {
  const g = game_new();
  game_set_out(g, 3);
  game_set_phase(g, PHASE_MAP);
  game_set_cell(g, 3);
  assert.equal(end_can_send(g), 1);
  game_set_phase(g, PHASE_PLACE);
  game_set_cell(g, 4);
  assert.equal(end_can_send(g), 0);
  assert.equal(end_branch(g), END_NOTHING);
  assert.equal(end_seals(g), 0);
  assert.equal(end_sleeper(g.hold), -1);
  game_set_entered(g, 3, 1);
  const tot = new Int32Array(TALLY_N);
  end_tally(g, tot);
  const shown = new Int32Array(TALLY_N);
  end_tally_shown(tot, 0, shown);
  for (let i = 0; i < TALLY_N; i++) assert.equal(shown[i], 0);
  end_tally_shown(tot, TALLY_TO[TALLY_N - 1], shown);
  for (let i = 0; i < TALLY_N; i++) assert.equal(shown[i], tot[i]);
});
