// The row of his own marks' shapes on the map (docs/map.md): the check button on his own place at the reach, with no target set,
// opens it; ◀ ▶ move along it round, back puts it away and leaves the map up; the drop is on the tile he stands on, and a ninth mark
// says on the card that the oldest went. Run: node --test src/ui/map-pick.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_LEFT, ACT_RIGHT, ACT_UP, ACT_BACK, ACT_CALL } from '../data/codes.mjs';
import { MARK_DISC, MARK_SQUARE, MARK_CROSS, MARKS_MAX } from '../data/map.mjs';
import { WORD_MARK_HERE, WORD_MARK_OLDEST } from '../data/map-words.mjs';
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H } from '../data/mapfile.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { land_make } from '../render/map-fixture.test.mjs';
import { screens_fixture, said_since } from './screens-fixture.mjs';
import { game_new, game_set_out, game_set_cell, game_set_phase, game_set_pos, game_set_target } from '../state/game.mjs';
import { own_marks_drop, DROP_NONE, DROP_KEPT, DROP_OLDEST } from '../rules/own-marks.mjs';
import {
  map_open, map_key, map_ask, map_picking, map_pick_shape, map_pick_open, map_pick_done, map_card_show, map_is_open,
} from './map.mjs';

const STATUS = { start_signs: null };   // the status record's marks of the start map: none

const HERE = 9 * MAPFILE_CELLS_W + 8;

// A game standing in a place at (8, 9) of the land, the map open on it.
function game_in_place() {
  const game = game_new();
  game_set_out(game, HERE, 2);
  game_set_cell(game, HERE, 0);
  game_set_phase(game, PHASE_PLACE);
  game_set_pos(game, 5, 7);
  map_open(game);
  return game;
}

test('the row opens on his own place with no target, and ◀ ▶ go round the four shapes', () => {
  const game = game_in_place();
  assert.equal(map_pick_open(game), 1);
  assert.equal(map_picking(), 1);
  assert.equal(map_pick_shape(), MARK_DISC);
  assert.equal(map_ask(game, 0, STATUS).pick, MARK_DISC);
  map_key(game, ACT_LEFT);
  assert.equal(map_pick_shape(), MARK_CROSS, 'left of the first is the last');
  map_key(game, ACT_RIGHT);
  map_key(game, ACT_RIGHT);
  assert.equal(map_pick_shape(), MARK_SQUARE);
  map_key(game, ACT_UP);
  map_key(game, ACT_CALL);
  assert.equal(map_pick_shape(), MARK_SQUARE, 'the other keys do nothing');
  map_key(game, ACT_BACK);
  assert.equal(map_picking(), 0);
  assert.equal(map_is_open(), 1, 'back put the row away and left the map up');
  assert.equal(map_ask(game, 0, STATUS).pick, -1);
});

test('with a target set the row does not open; once it is cleared it does', () => {
  const game = game_in_place();
  game_set_target(game, HERE + 1);
  assert.equal(map_pick_open(game), 0);
  game_set_target(game, -1);
  assert.equal(map_pick_open(game), 1);
});

test('the row does not open on another place', () => {
  const game = game_in_place();
  map_key(game, ACT_RIGHT);
  assert.equal(map_pick_open(game), 0);
});

test('a drop stands on the tile he is on and costs nothing; away from a place there is none', () => {
  const game = game_in_place();
  assert.equal(own_marks_drop(game, MARK_SQUARE), DROP_KEPT);
  const marks = game.own_marks;
  assert.deepEqual([marks.count, marks.cell[0], marks.tile_x[0], marks.tile_y[0], marks.shape[0]], [1, HERE, 5, 7, MARK_SQUARE]);
  game_set_phase(game, 1);
  assert.equal(own_marks_drop(game, MARK_DISC), DROP_NONE);
  assert.equal(marks.count, 1);
});

test('the card names the row while it is up, and says the oldest went after a ninth mark', () => {
  const game = game_in_place();
  const loaded = { realm: { land: new Uint8Array(MAPFILE_CELLS_W * MAPFILE_CELLS_H) }, map: land_make() };
  const log = screens_fixture();
  map_pick_open(game);
  map_card_show(loaded, game, 0);
  assert.ok(said_since(log, 0).slice(-4).includes(WORD_MARK_HERE));
  map_pick_done(0);
  for (let i = 0; i < MARKS_MAX; i++) {
    game_set_pos(game, i, 3);
    assert.equal(own_marks_drop(game, MARK_DISC), DROP_KEPT);
  }
  game_set_pos(game, 20, 3);
  map_pick_open(game);
  map_pick_done(own_marks_drop(game, MARK_CROSS) === DROP_OLDEST ? 1 : 0);
  map_card_show(loaded, game, 0);
  assert.ok(said_since(log, 0).slice(-4).includes(WORD_MARK_OLDEST));
  map_key(game, ACT_RIGHT);
  map_card_show(loaded, game, 0);
  assert.ok(!said_since(log, 0).slice(-4).includes(WORD_MARK_OLDEST), 'the next key clears it');
});
