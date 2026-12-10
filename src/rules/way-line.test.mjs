// Unit tests of rules/way-line.mjs: the way the map draws is made of steps he can take on foot, or it is none. A place whose middle is rock
// ends the line on the ground beside it, and places he cannot cross on foot give no way, no places and no line.
// Run: node --test src/rules/way-line.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { way_drawn_places, way_drawn, way_line_new } from './way-line.mjs';
import { walk_check } from './walk.mjs';
import { world_hold } from '../state/map-world-fixture.test.mjs';
import { map_way_crossings } from '../state/map-way.mjs';
import { game_new, game_set_entered } from '../state/game.mjs';
import { MAP_W, MAP_CELLS } from '../data/expedition.mjs';
import { WHY_OPEN, DIR_DX, DIR_DY } from '../data/walk.mjs';

const cell_of = (col, row) => row * MAP_W + col;
const line = way_line_new();
const row = [cell_of(3, 3), cell_of(4, 3), cell_of(5, 3)];

// A game that has been in the three places of `row` and holds them as open meadow, none of their tiles shut by a line.
function game_on_row() {
  const game = game_new();
  for (const cell of row) game_set_entered(game, cell);
  world_hold(game, row);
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
  assert.equal(way_drawn(game, cell_of(3, 3), cell_of(5, 3)), 1);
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

test('the target in his own place needs no line', () => {
  const game = game_on_row();
  const way = new Int16Array(MAP_CELLS);
  assert.equal(way_drawn_places(game, cell_of(3, 3), cell_of(3, 3), way, line), 1);
  assert.equal(line.count, 0);
});
