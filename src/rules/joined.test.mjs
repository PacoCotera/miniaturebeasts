// Unit tests of rules/joined.mjs: the tiles of the places in reach from which steps on foot lead back into the flag's place.
// Run: node --test src/rules/joined.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { joined_tiles } from './joined.mjs';
import { game_new, game_set_out } from '../state/game.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';

const blocked = Uint8Array.from({ length: 32 }, (_, k) => (k === 1 ? 1 : 0));
const SIDE = 6;

// A place of 6 x 6 open tiles with a wall (a tile that blocks) down column `wall` when it is not -1.
function field(wall) {
  const p = place_hand(SIDE, SIDE);
  if (wall >= 0) for (let y = 0; y < SIDE; y++) p.tiles[y * SIDE + wall] = 1;
  return level_make(p, blocked);
}

// The cells 0 (the flag's), 1 beside it to the east and 2 beyond it to the east, all land; 3 is not held, and the range is 1.
function world_of(second, third) {
  const lv = new Array(MAP_CELLS).fill(null);
  lv[0] = field(-1);
  lv[1] = second;
  lv[2] = third;
  const land = (cell) => new Uint8Array(MAP_CELLS).fill(cell);
  return { realm: { pass: land(1), island: land(0), water: land(0) }, lv };
}

function game_at(range) {
  const g = game_new();
  game_set_out(g, 0, range);
  return g;
}

test('joined_tiles: every tile of the flag\'s place joins; a place across an open side joins, a place not held or past the range has none', () => {
  const set = joined_tiles(game_at(1), world_of(field(-1), field(-1)));
  assert.ok(set[0].subarray(0, SIDE * SIDE).every((v) => v !== 0));
  assert.ok(set[1].subarray(0, SIDE * SIDE).every((v) => v !== 0));
  assert.equal(set[2], null);   // two cells from the flag, range 1
  assert.equal(set[3], null);   // not held
  assert.notEqual(joined_tiles(game_at(2), world_of(field(-1), field(-1)))[2], null);
});

test('joined_tiles: tiles behind a wall that no step crosses do not join', () => {
  const set = joined_tiles(game_at(1), world_of(field(3), field(-1)))[1];
  for (let y = 0; y < SIDE; y++) {
    assert.notEqual(set[y * SIDE + 0], 0);   // the west of the wall opens on the flag's place
    assert.notEqual(set[y * SIDE + 2], 0);
    assert.equal(set[y * SIDE + 3], 0);   // the wall
    assert.equal(set[y * SIDE + 4], 0);   // the east of it has no walk back
    assert.equal(set[y * SIDE + 5], 0);
  }
});

test('joined_tiles: a place whose west edge is shut has no tile that joins, and the one beyond it none either', () => {
  const second = field(0);   // the whole of its west column blocks: no step crosses from the flag's place
  const set = joined_tiles(game_at(2), world_of(second, field(-1)));
  assert.ok(set[1].subarray(0, SIDE * SIDE).every((v) => v === 0));
  assert.ok(set[2].subarray(0, SIDE * SIDE).every((v) => v === 0));
});
