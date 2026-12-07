// Unit tests of rules/go-there.mjs, on a made-up realm of one row of open places: Go there is offered only on the reach view over places
// he has been in; it crosses the way by the reach view's own press (10 light a crossing) and arriving clears the target; it stops where a
// crossing leaves something to read (night falling), in the place he reached, with the target kept.
// Run: node --test src/rules/go-there.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { go_there } from './go-there.mjs';
import { map_go_there_crossings as go_there_crossings } from '../state/map-way.mjs';
import { expedition_start, expedition_press } from './expedition.mjs';
import { game_new, game_set_target } from '../state/game.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { T_WATER } from '../data/walk.mjs';
import { ACT_CONFIRM, ACT_RIGHT } from '../data/codes.mjs';
import { MAP_CELLS, PHASE_PLACE } from '../data/expedition.mjs';
import { COST_MAP_STEP, DAY_LIGHT, PART_LEN, PART_NIGHT } from '../data/day.mjs';

const FIRST = 5;   // the realm's start cell; the row runs east from it: FIRST to FIRST + 3

function open_place() {
  const p = place_hand(12, 10);
  p.clear.fill(1);
  p.comp.fill(1);
  p.comp_side.fill(1);
  return level_make(p, Uint8Array.from([0, 1, 0, 0, 0, T_WATER === 5 ? 1 : 0]));
}

function realm_make() {
  const named = new Int16Array(64).fill(-1);
  return {
    land: new Uint8Array(MAP_CELLS), pass: new Uint8Array(MAP_CELLS).fill(1), island: new Uint8Array(MAP_CELLS), water: new Uint8Array(MAP_CELLS),
    blocks: new Uint8Array(MAP_CELLS * 16), fade: new Uint8Array(48), range: 2, start_n: 1, start_cell: Int16Array.from([FIRST, -1, -1, -1, -1, -1, -1, -1]),
    reach: new Int16Array(8 * 25).fill(-1), reach_n: new Uint8Array(8), named, named_n: new Uint8Array(8),
    col_ink: 1, col_night: 2, col_void: 0, col_sea: 21, col_slate: 3, col_bone: 7, col_orange: 39, col_amber: 40, col_cream: 43, col_white: 8, col_stone: 4,
  };
}

// On the reach view at the east end of the row, having walked all of it from the west end; the Probe reaches the whole row.
function walked_row() {
  const world = world_new(realm_make());
  for (let c = FIRST; c <= FIRST + 3; c++) world_add(world, c, open_place());
  const game = game_new();
  expedition_start(game, world);
  expedition_press(game, world, ACT_CONFIRM);
  game.world = world;
  game.range = 9;
  for (let c = FIRST; c < FIRST + 3; c++) expedition_press(game, world, ACT_RIGHT);
  return { game, world };
}

test('it is offered on the reach view with the target joined to his place by places he has been in, and counts the crossings', () => {
  const { game } = walked_row();
  game_set_target(game, FIRST);
  assert.equal(go_there_crossings(game), 3);
  game.been[FIRST + 1] = 0;
  assert.equal(go_there_crossings(game), 0, 'a place on the way he has not been in');
  game.been[FIRST + 1] = 1;
  game.phase = PHASE_PLACE;
  assert.equal(go_there_crossings(game), 0, 'in a place the reach view\'s step is not his');
  game.phase = 1;
  game_set_target(game, -1);
  assert.equal(go_there_crossings(game), 0, 'no target');
});

test('it crosses the way at 10 light a crossing and arriving clears the target', () => {
  const { game, world } = walked_row();
  game_set_target(game, FIRST);
  game.spent = 100;
  go_there(game, world);
  assert.equal(game.cell, FIRST);
  assert.equal(game.spent - 100, 3 * COST_MAP_STEP);
  assert.equal(game.target, -1);
});

test('it stops where night falls, in the place he reached, with the target kept', () => {
  const { game, world } = walked_row();
  game_set_target(game, FIRST);
  game.spent = DAY_LIGHT - PART_LEN[PART_NIGHT] - COST_MAP_STEP - 1;   // the second crossing falls into night
  go_there(game, world);
  assert.equal(game.cell, FIRST + 1, 'the crossing that fell into night is his last');
  assert.equal(game.target, FIRST);
});
