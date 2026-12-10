// Unit tests of state/map-way.mjs: the fewest crossings over the places he has seen that he can cross, the target's own place counting
// though unseen, no way across land he has not seen, a side shut by water, a place the game does not hold or past the Probe's reach, and
// the places of the way in order from his place to the target's.
// Run: node --test src/state/map-way.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { map_way_crossings, map_way_places } from './map-way.mjs';
import { way_line_new } from './map-way-line.mjs';
import { walk_check } from '../rules/walk.mjs';
import { WHY_OPEN, DIR_DX, DIR_DY } from '../data/walk.mjs';
import { world_hold } from './map-world-fixture.test.mjs';
import { game_new, game_set_entered } from './game.mjs';
import { MAP_W, MAP_CELLS } from '../data/expedition.mjs';

const cell_of = (col, row) => row * MAP_W + col;
const line = way_line_new();

// A game that has been in the places `cells` and holds them, and `held` besides (the target's place, say), all open.
function game_in(cells, held = []) {
  const game = game_new();
  for (const cell of cells) game_set_entered(game, cell);
  world_hold(game, cells.concat(held));
  return game;
}

test('a way over places he has been in is the fewest crossings, the target unseen', () => {
  const game = game_in([cell_of(3, 3), cell_of(4, 3), cell_of(5, 3)], [cell_of(6, 3)]);
  assert.equal(map_way_crossings(game, cell_of(3, 3), cell_of(6, 3)), 3);
  assert.equal(map_way_crossings(game, cell_of(3, 3), cell_of(3, 3)), 0);
});

test('a place he has not seen is not crossed', () => {
  const game = game_in([cell_of(3, 3), cell_of(5, 3)], [cell_of(4, 3), cell_of(6, 3)]);
  assert.equal(map_way_crossings(game, cell_of(3, 3), cell_of(6, 3)), -1);
  const way = new Int16Array(MAP_CELLS);
  assert.equal(map_way_places(game, cell_of(3, 3), cell_of(6, 3), way, line), 0);
});

test('the way lists its places from his own to the target, both included', () => {
  const game = game_in([cell_of(3, 3), cell_of(3, 4), cell_of(4, 4)], [cell_of(5, 4)]);
  const way = new Int16Array(MAP_CELLS);
  assert.equal(map_way_places(game, cell_of(3, 3), cell_of(5, 4), way, line), 4);
  assert.deepEqual(Array.from(way.subarray(0, 4)), [cell_of(3, 3), cell_of(3, 4), cell_of(4, 4), cell_of(5, 4)]);
});

test('the way goes round the places he has not seen and not off the land', () => {
  const game = game_in([cell_of(0, 0), cell_of(0, 1), cell_of(1, 1)], [cell_of(2, 1), cell_of(MAP_W - 1, 0)]);
  assert.equal(map_way_crossings(game, cell_of(0, 0), cell_of(2, 1)), 3);
  assert.equal(map_way_crossings(game, cell_of(0, 0), cell_of(MAP_W - 1, 0)), -1);
});

test('a side shut by water is not crossed: the way goes round it, or there is none', () => {
  const row = [cell_of(3, 3), cell_of(4, 3), cell_of(5, 3)];
  const game = game_in(row);
  world_hold(game, row, [cell_of(4, 3)]);
  assert.equal(map_way_crossings(game, cell_of(3, 3), cell_of(5, 3)), -1, 'the east side of the middle place is shut');
  const round = row.concat([cell_of(3, 4), cell_of(4, 4), cell_of(5, 4)]);
  const loop = game_in(round);
  world_hold(loop, round, [cell_of(4, 3)]);
  assert.equal(map_way_crossings(loop, cell_of(3, 3), cell_of(5, 3)), 4, 'down, across, up');
  const way = new Int16Array(MAP_CELLS);
  assert.equal(map_way_places(loop, cell_of(3, 3), cell_of(5, 3), way, line), 5);
});

test('a target place the game does not hold has no way, and nor has any way in a game with no world', () => {
  const game = game_in([cell_of(3, 3), cell_of(4, 3)]);
  assert.equal(map_way_crossings(game, cell_of(3, 3), cell_of(5, 3)), -1);
  game.world = null;
  assert.equal(map_way_crossings(game, cell_of(3, 3), cell_of(4, 3)), -1);
});

test('a place past the Probe\'s reach is not crossed', () => {
  const game = game_in([cell_of(3, 3), cell_of(4, 3), cell_of(5, 3)], [cell_of(6, 3)]);
  game.start_cell = cell_of(3, 3);
  game.range = 2;
  assert.equal(map_way_crossings(game, cell_of(3, 3), cell_of(5, 3)), 2);
  assert.equal(map_way_crossings(game, cell_of(3, 3), cell_of(6, 3)), -1);
});

// Whether the step from tile `a` to tile `b` (their numbers in the line) is one he can take: inside a place the walk's own test,
// across a side from the edge tile to the one opposite it in the next place.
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
  const row = [cell_of(3, 3), cell_of(4, 3), cell_of(5, 3)];
  const game = game_in(row);
  for (const lv of game.world.lv) if (lv !== null) lv.line.fill(0);
  const target = game.world.lv[cell_of(5, 3)];
  for (let y = 0; y < target.grid.height; y++) for (let x = 2; x < target.grid.width; x++) target.line[y * target.grid.width + x] = 1;
  const way = new Int16Array(MAP_CELLS);
  assert.equal(map_way_places(game, cell_of(3, 3), cell_of(5, 3), way, line), 3);
  assert.ok(line.count > 2);
  for (let k = 0; k + 1 < line.count; k++) assert.ok(can_step(game, way, k, k + 1), 'step ' + k);
  assert.equal(line.place[line.count - 1], 2, 'it ends in the target\'s place');
  assert.ok(line.x[line.count - 1] <= 1, 'on the ground that is not rock');
});

test('a way whose places he cannot cross on foot has no line: the places and the line are none', () => {
  const row = [cell_of(3, 3), cell_of(4, 3), cell_of(5, 3)];
  const game = game_in(row);
  for (const lv of game.world.lv) if (lv !== null) lv.line.fill(0);
  const middle = game.world.lv[cell_of(4, 3)];
  for (let y = 0; y < middle.grid.height; y++) middle.line[y * middle.grid.width + 2] = 1;
  const way = new Int16Array(MAP_CELLS);
  assert.equal(map_way_crossings(game, cell_of(3, 3), cell_of(5, 3)), 2, 'the sides open');
  assert.equal(map_way_places(game, cell_of(3, 3), cell_of(5, 3), way, line), 0);
  assert.equal(line.count, 0);
});
