// Unit tests of state/way-line.mjs: the way the map draws is made of steps he can take on foot, or it is none. A place whose middle is rock
// ends the line on the ground beside it, and places he cannot cross on foot give no way, no places and no line.
// Run: node --test src/state/way-line.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { way_drawn_places, way_drawn, way_line_new } from './way-line.mjs';
import { walk_check } from './edge.mjs';
import { world_hold } from './map-world-fixture.test.mjs';
import { map_way_crossings } from './map-way.mjs';
import { game_new, game_set_entered } from './game.mjs';
import { MAP_W, MAP_CELLS, PHASE_PLACE } from '../data/expedition.mjs';
import { WHY_OPEN, DIR_DX, DIR_DY } from '../data/walk.mjs';

const cell_of = (col, row) => row * MAP_W + col;
const line = way_line_new();
const row = [cell_of(3, 3), cell_of(4, 3), cell_of(5, 3)];

// A game that has been in the three places of `row` and holds them as open meadow, none of their tiles shut by a line.
function game_on_row(more = []) {
  const game = game_new();
  for (const cell of row.concat(more)) game_set_entered(game, cell);
  world_hold(game, row.concat(more), [], row[0]);
  for (const lv of game.world.lv) if (lv !== null) lv.line.fill(0);
  return game;
}

// Whether the step from tile `a` to tile `b` (their numbers in the line) is one he can take: inside a place the walk's own test, across a
// side from the edge tile to the one opposite it in the next place.
function can_step(game, way, a, b) {
  const lv = game.world.lv[way[line.place[a]]];
  const [ax, ay, bx, by] = [line.x[a], line.y[a], line.x[b], line.y[b]];
  if (line.place[a] === line.place[b]) {
    for (let dir = 0; dir < 4; dir++) {
      if (ax + DIR_DX[dir] === bx && ay + DIR_DY[dir] === by) return walk_check(lv, ax, ay, dir) === WHY_OPEN;
    }
    return false;
  }
  const across = Math.abs(ax - bx) === lv.grid.width - 1 && ay === by;
  const down = Math.abs(ay - by) === lv.grid.height - 1 && ax === bx;
  return across || down;
}

test('the line of the way is made of steps he can take, and ends on ground he can stand on beside rock at the target\'s middle', () => {
  const game = game_on_row();
  const target = game.world.lv[cell_of(5, 3)];
  for (let y = 0; y < target.grid.height; y++) for (let x = 2; x < target.grid.width; x++) target.line[y * target.grid.width + x] = 1;
  const way = new Int16Array(MAP_CELLS);
  assert.equal(way_drawn_places(game, cell_of(3, 3), cell_of(5, 3), way, line), 3);
  assert.ok(line.count > 2);
  for (let k = 0; k + 1 < line.count; k++) assert.ok(can_step(game, way, k, k + 1), 'step ' + k);
  assert.equal(line.place[line.count - 1], 2, 'it ends in the target\'s place');
  assert.ok(line.x[line.count - 1] <= 1, 'on the ground that is not rock');
  assert.equal(way_drawn(game, cell_of(3, 3), cell_of(5, 3)), 3);
});

test('a way whose places he cannot cross on foot is none: no places, no line, and the card says so', () => {
  const game = game_on_row();
  const middle = game.world.lv[cell_of(4, 3)];
  for (let y = 0; y < middle.grid.height; y++) middle.line[y * middle.grid.width + 2] = 1;
  const way = new Int16Array(MAP_CELLS);
  assert.equal(map_way_crossings(game, cell_of(3, 3), cell_of(5, 3)), 2, 'the sides open');
  assert.equal(way_drawn_places(game, cell_of(3, 3), cell_of(5, 3), way, line), 0);
  assert.equal(line.count, 0);
  assert.equal(way_drawn(game, cell_of(3, 3), cell_of(5, 3)), 0);
});

test('a crossing that has no steps is shut and the way is asked for again: the line goes round by the places beside', () => {
  const detour = [cell_of(3, 4), cell_of(4, 4), cell_of(5, 4)];
  const game = game_on_row(detour);
  const middle = game.world.lv[cell_of(4, 3)];
  for (let y = 0; y < middle.grid.height; y++) middle.line[y * middle.grid.width + 2] = 1;
  const way = new Int16Array(MAP_CELLS);
  assert.equal(map_way_crossings(game, cell_of(3, 3), cell_of(5, 3)), 2, 'the way of the fewest places is the shut one');
  assert.equal(way_drawn_places(game, cell_of(3, 3), cell_of(5, 3), way, line), 5);
  assert.deepEqual(Array.from(way.subarray(0, 5)), [cell_of(3, 3), cell_of(3, 4), cell_of(4, 4), cell_of(5, 4), cell_of(5, 3)]);
  for (let k = 0; k + 1 < line.count; k++) assert.ok(can_step(game, way, k, k + 1), 'step ' + k);
  assert.equal(way_drawn(game, cell_of(3, 3), cell_of(5, 3)), 5);
});

test('the target in his own place needs no line', () => {
  const game = game_on_row();
  const way = new Int16Array(MAP_CELLS);
  assert.equal(way_drawn_places(game, cell_of(3, 3), cell_of(3, 3), way, line), 1);
  assert.equal(line.count, 0);
});

test('on foot the way starts on the tile he stands on: a rock across his place between its middle and the side he came in by does not end it', () => {
  const game = game_on_row();
  const here = game.world.lv[row[0]];
  const wall = here.grid.width - 2;
  for (let y = 0; y < here.grid.height; y++) here.line[y * here.grid.width + wall] = 1;
  const way = new Int16Array(MAP_CELLS);
  assert.equal(way_drawn_places(game, row[0], row[1], way, line), 0, 'from the middle, behind the rock, there are no steps across the side');
  game.phase = PHASE_PLACE;
  game.cell = row[0];
  game.x = wall + 1;
  game.y = 2;
  assert.equal(way_drawn_places(game, row[0], row[1], way, line), 2);
  assert.equal(line.place[0], 0);
  assert.equal(line.x[0], game.x, 'it starts on his own tile');
  assert.equal(line.y[0], game.y);
  for (let k = 0; k + 1 < line.count; k++) assert.ok(can_step(game, way, k, k + 1), 'step ' + k);
});
