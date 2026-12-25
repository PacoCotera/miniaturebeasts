// The menu's Map and its cursor: it opens on his place; the pad moves it one place and stops at the edge of the land and, at the reach, at the
// edge of the square the Probe reaches; Call keeps it where the new size shows its place, else puts it back on his place; the whole land's
// window scrolls to keep it in view. Run: node --test src/ui/map.test.mjs
import { way_line_new } from '../state/way-line.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_BACK } from '../data/codes.mjs';
import { MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAPCARD_ROOM, MAP_SHOW } from '../data/map.mjs';
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import { land_make } from '../render/map-fixture.test.mjs';
import { screens_fixture, said_since } from './screens-fixture.mjs';
import { VIEW_H } from '../data/walk.mjs';
import { PHASE_MAP } from '../data/expedition.mjs';
import { game_new, game_set_out, game_set_cell, game_set_phase, game_set_entered } from '../state/game.mjs';
import { map_open, map_key, map_cursor, map_size, map_is_open, map_ask, map_card_show, map_line_show } from './map.mjs';
import { map_whole_top } from '../render/map.mjs';
import { world_hold } from '../state/map-world-fixture.test.mjs';
import { once_has } from '../state/once.mjs';
import { once_met } from '../data/once-met.mjs';
import { TILE_REACH, TILE_CURSOR } from '../data/probe-tiles.mjs';

const cell_of = (col, row) => row * MAPFILE_CELLS_W + col;
const ask_way = new Int16Array(MAPFILE_CELLS_W * MAPFILE_CELLS_H);   // the places of the way, none while no target is set
const ask_line = way_line_new();

// A game set out from the place at (col, row) with `range`, standing in the place at (here_col, here_row).
function game_at(col, row, range, here_col = col, here_row = row) {
  const game = game_new();
  game_set_out(game, cell_of(col, row), range);
  game_set_cell(game, cell_of(here_col, here_row), -1);
  return game;
}

// Presses `action` `times` times on the open map.
function press(game, action, times) {
  for (let i = 0; i < times; i++) map_key(game, action);
}

test('the map opens at the reach with the cursor on his place, and back closes it', () => {
  const game = game_at(8, 10, 2, 9, 11);
  assert.equal(map_cursor(), -1, 'no map, no cursor');
  map_open(game);
  assert.equal(map_is_open(), 1);
  assert.equal(map_size(), MAP_SIZE_REACH);
  assert.equal(map_cursor(), cell_of(9, 11));
  map_key(game, ACT_BACK);
  assert.equal(map_is_open(), 0);
  assert.equal(map_cursor(), -1);
});

test('opened from the reach view the map is the whole land, cursor on his place; Call changes the size, Back closes it', () => {
  const game = game_at(8, 10, 2, 9, 11);
  game_set_phase(game, PHASE_MAP);
  map_open(game);
  assert.equal(map_is_open(), 1);
  assert.equal(map_size(), MAP_SIZE_WHOLE);
  assert.equal(map_cursor(), cell_of(9, 11));
  map_key(game, ACT_CALL);
  assert.equal(map_size(), MAP_SIZE_REACH);
  map_key(game, ACT_CALL);
  assert.equal(map_size(), MAP_SIZE_WHOLE);
  map_key(game, ACT_BACK);
  assert.equal(map_is_open(), 0);
  assert.equal(map_size(), MAP_SIZE_REACH, 'closed, the reach view is the reach');
});

test('what the draw is asked: the size, the cursor, the layers, the pick and the bump, as the screen has them', () => {
  const game = game_at(8, 10, 2, 9, 11);
  const layers = MAP_SHOW[0];
  const shut = { size: MAP_SIZE_REACH, cursor: -1, bump: 1, layers, way: ask_way, way_n: 0, line: ask_line, pick: -1 };
  assert.deepEqual({ ...map_ask(game, 1) }, shut, 'no map open');
  map_open(game);
  map_key(game, ACT_CALL);
  const whole = { size: MAP_SIZE_WHOLE, cursor: cell_of(9, 11), bump: -1, layers, way: ask_way, way_n: 0, line: ask_line, pick: -1 };
  assert.deepEqual({ ...map_ask(game, -1) }, whole);
  map_key(game, ACT_BACK);
});

test('the pad moves the cursor one place and stops at the edge of the square the reach shows', () => {
  const game = game_at(8, 10, 2);
  map_open(game);
  map_key(game, ACT_RIGHT);
  assert.equal(map_cursor(), cell_of(9, 10));
  press(game, ACT_RIGHT, 5);
  assert.equal(map_cursor(), cell_of(10, 10), 'two places right of the flag is the edge');
  press(game, ACT_UP, 9);
  assert.equal(map_cursor(), cell_of(10, 8), 'two places up');
  press(game, ACT_LEFT, 9);
  assert.equal(map_cursor(), cell_of(6, 8), 'two places left of the flag');
  press(game, ACT_DOWN, 9);
  assert.equal(map_cursor(), cell_of(6, 12), 'two places down');
});

test('at the edge of the land the reach stops the cursor too, in each corner', () => {
  const corner = game_at(0, 0, 2);
  map_open(corner);
  press(corner, ACT_LEFT, 3);
  press(corner, ACT_UP, 3);
  assert.equal(map_cursor(), cell_of(0, 0));
  const far = game_at(MAPFILE_CELLS_W - 1, MAPFILE_CELLS_H - 1, 2);
  map_open(far);
  press(far, ACT_RIGHT, 3);
  press(far, ACT_DOWN, 3);
  assert.equal(map_cursor(), cell_of(MAPFILE_CELLS_W - 1, MAPFILE_CELLS_H - 1));
});

test('at the whole land the cursor goes past the reach and stops at the edges of the land', () => {
  const game = game_at(8, 10, 2);
  map_open(game);
  map_key(game, ACT_CALL);
  assert.equal(map_size(), MAP_SIZE_WHOLE);
  press(game, ACT_RIGHT, 30);
  assert.equal(map_cursor(), cell_of(MAPFILE_CELLS_W - 1, 10));
  press(game, ACT_UP, 30);
  assert.equal(map_cursor(), cell_of(MAPFILE_CELLS_W - 1, 0));
  press(game, ACT_LEFT, 30);
  press(game, ACT_DOWN, 30);
  assert.equal(map_cursor(), cell_of(0, MAPFILE_CELLS_H - 1));
});

test('the whole land scrolls to keep the cursor\'s place in view: to the top at the first row, to the bottom at the last', () => {
  const land_height = MAPFILE_CELLS_H * MAPFILE_TILES_H;
  assert.equal(map_whole_top(cell_of(5, 0), 0), 0);
  assert.equal(map_whole_top(cell_of(5, MAPFILE_CELLS_H - 1), 0), land_height - VIEW_H);
  for (let row = 0; row < MAPFILE_CELLS_H; row++) {
    const top = map_whole_top(cell_of(5, row), 0);
    assert.ok(row * MAPFILE_TILES_H >= top && (row + 1) * MAPFILE_TILES_H <= top + VIEW_H, 'the place of row ' + row + ' lies inside the window');
  }
});

test('a change of size keeps the cursor where the new size shows its place, else puts it on his place', () => {
  const game = game_at(8, 10, 2, 9, 11);
  map_open(game);
  map_key(game, ACT_UP);
  assert.equal(map_cursor(), cell_of(9, 10));
  map_key(game, ACT_CALL);
  assert.equal(map_cursor(), cell_of(9, 10), 'the whole land shows every place');
  map_key(game, ACT_CALL);
  assert.equal(map_cursor(), cell_of(9, 10), 'the reach shows this one too');
  map_key(game, ACT_CALL);
  press(game, ACT_LEFT, 8);
  assert.equal(map_cursor(), cell_of(1, 10));
  map_key(game, ACT_CALL);
  assert.equal(map_size(), MAP_SIZE_REACH);
  assert.equal(map_cursor(), cell_of(9, 11), 'the reach does not show it: the cursor is on his place');
});

test('with the card at the foot the whole land scrolls so that every place lies above the card\'s room', () => {
  for (let row = 0; row < MAPFILE_CELLS_H; row++) {
    const top = map_whole_top(cell_of(5, row), MAPCARD_ROOM);
    const lies_above = row * MAPFILE_TILES_H >= top && (row + 1) * MAPFILE_TILES_H <= top + VIEW_H - MAPCARD_ROOM;
    assert.ok(lies_above, 'the place of row ' + row + ' lies above the card');
  }
});

test('the bottom line names the state of the layers', () => {
  const log = screens_fixture();
  const game = game_at(8, 10, 2);
  map_open(game);
  map_line_show();
  const said = said_since(log, 0).join('|');
  assert.ok(said.includes('All marks') && said.includes('Call · whole land') && said.includes('hold'), said);
  map_key(game, ACT_BACK);
});

test('the card is said in the message box for the cursor\'s place, and changes when the cursor moves', () => {
  const log = screens_fixture();
  const loaded = { realm: { land: new Uint8Array(MAPFILE_CELLS_W * MAPFILE_CELLS_H) }, map: land_make() };
  const game = game_at(8, 10, 2);
  game_set_entered(game, cell_of(8, 10));
  map_open(game);
  map_card_show(loaded, game);
  assert.deepEqual(said_since(log, 0).slice(-4), ['Meadow · seen today', '', '', '']);
  map_key(game, ACT_LEFT);
  map_card_show(loaded, game);
  assert.deepEqual(said_since(log, 0).slice(-4), ['Surveyed · not seen yet', '', '', '']);
  map_key(game, ACT_BACK);
});

test('with a target set the draw is asked for the way to it, his place first; with none, for no way', () => {
  const game = game_at(8, 10, 2);
  game_set_phase(game, PHASE_MAP);
  for (const col of [8, 9, 10]) game_set_entered(game, cell_of(col, 10));
  world_hold(game, [8, 9, 10].map((col) => cell_of(col, 10)));
  map_open(game);
  assert.equal(map_ask(game, 0).way_n, 0);
  game.target = cell_of(10, 10);
  const ask = map_ask(game, 0);
  assert.equal(ask.way_n, 3);
  assert.deepEqual(Array.from(ask.way.subarray(0, 3)), [cell_of(8, 10), cell_of(9, 10), cell_of(10, 10)]);
  game.target = cell_of(10, 12);
  assert.equal(map_ask(game, 0).way_n, 0, 'no way over what he has seen');
  map_key(game, ACT_BACK);
});

test('the first sight of the map joins the reach\'s square and the cursor\'s frame to the signs', () => {
  const game = game_new();
  game_set_cell(game, 100, -1);
  assert.equal(once_has(game.once, once_met(TILE_REACH)) + once_has(game.once, once_met(TILE_CURSOR)), 0);
  map_open(game);
  assert.equal(once_has(game.once, once_met(TILE_REACH)), 1);
  assert.equal(once_has(game.once, once_met(TILE_CURSOR)), 1);
});
