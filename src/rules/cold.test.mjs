// The cold-stones line's conditions (rules/cold.mjs); the played check of the whole line is the job's own. Run: node --test src/rules/cold.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cold_due, cold_start, cold_reach } from './cold.mjs';
import { game_new, game_place } from '../state/game.mjs';
import { PHASE_PLACE, PHASE_START, MAP_CELLS } from '../data/expedition.mjs';
import { SIGN_WARM } from '../data/map.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { stones_load, STONES_OK } from '../store/stones.mjs';
import { stones_bytes } from '../store/seed-hand.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { stones_start_signs } from './stones.mjs';
import { MSG_COMPOSE } from '../ui/line-table.mjs';
import { MSG_TEACH_COLD } from '../data/codes.mjs';

const NO_STONES = { stones: { has: new Uint8Array(1000) }, realm: null };

test('the line is never due without a world, on the first expedition, outside a place, or once said for the expedition', () => {
  const game = game_new();
  game.phase = PHASE_PLACE; game.cell = 196; game.exp_n = 2;
  game_place(game, 196).last_in = 1;
  assert.equal(cold_due(game, null), 0);
  game.exp_n = 1;
  assert.equal(cold_due(game, NO_STONES), 0);
  game.exp_n = 2; game.phase = PHASE_START;
  assert.equal(cold_due(game, NO_STONES), 0);
  game.phase = PHASE_PLACE; game.cold_exp = 2;
  assert.equal(cold_due(game, NO_STONES), 0);
});

test('a place he did not enter last time, or one with no stones at all, never says it', () => {
  const game = game_new();
  game.phase = PHASE_PLACE; game.cell = 196; game.exp_n = 2;
  assert.equal(cold_due(game, NO_STONES), 0);   // last_in 0
  game_place(game, 196).last_in = 1;
  assert.equal(cold_due(game, NO_STONES), 0);   // no stones
});

test('the start map says it only after the first expedition and only on the start map', () => {
  const game = game_new();
  game.exp_n = 1; game.phase = PHASE_START;
  assert.equal(cold_start(game, NO_STONES, 196), 0);
  game.exp_n = 2; game.phase = PHASE_PLACE;
  assert.equal(cold_start(game, NO_STONES, 196), 0);
});

// A land of cells 195, 196 and 197 in a row, each held with one stone and listed in the record, the start at 196.
function held_land() {
  const flat = () => new Uint8Array(MAP_CELLS);
  const realm = { seed: 1, start_n: 0, pass: flat().fill(1), water: flat(), island: flat() };
  const world = world_new(realm);
  const place = place_hand(26, 30);
  place.fit[0].feat_ch[place_hand_piece(place, 0, FEAT_STONE, 4, 13, 26)] = 0;
  const cells = [195, 196, 197];
  for (const c of cells) world_add(world, c, level_make(place, Uint8Array.from([0])));
  const record = cells.map((c) => ({ cell: c, w: 26, h: 30, sides: [0, 0, 0, 0], by: [], fits: [[[4, 13, 26, 0]]] }));
  assert.equal(stones_load(world.stones, stones_bytes({ seed: 1, cells: record })), STONES_OK);
  const game = game_new();
  game.exp_n = 2; game.phase = PHASE_START; game.cursor = 196; game.world = world;
  return { game, world };
}

test('the start map says it where its marks hold none: a place the set-out lights nothing in, after the first expedition', () => {
  const { game, world } = held_land();
  const signs = new Uint8Array(MAP_CELLS);
  stones_start_signs(game, world, 196, game.trip.turn, signs);
  assert.equal(signs[196], SIGN_WARM);   // the nearest place that was not entered last time: the three stones of the choice are all it has
  assert.equal(cold_start(game, signs, 196), 0);
  game_place(game, 196).last_in = 1;   // entered last time: the set-out from it lights the next place, not this
  stones_start_signs(game, world, 196, game.trip.turn, signs);
  assert.equal(cold_start(game, signs, 196), 1);
  assert.ok(signs[195] === SIGN_WARM || signs[197] === SIGN_WARM);
  assert.equal(cold_start(game, signs, 198), 1);   // a cell the game does not hold: nothing
  game.exp_n = 1;
  assert.equal(cold_start(game, signs, 196), 0);   // never on the first expedition
});

test('the line stops after its first half where no stone he can walk to gives: the start map asks the same question', () => {
  const { game, world } = held_land();
  game.start_cell = 196;
  for (const c of [195, 196, 197]) game_place(game, c).last_in = 1;
  const signs = new Uint8Array(MAP_CELLS);
  stones_start_signs(game, world, 196, game.trip.turn, signs);
  assert.equal(signs.some((s) => s !== 0), false);   // the start map would mark nothing
  assert.equal(cold_reach(game, world), 0);
  const say = (reach) => MSG_COMPOSE[MSG_TEACH_COLD]({ msg_a: reach === 1 ? 0 : 1 });
  assert.equal(say(0), 'The stones here are cold today');
  game_place(game, 195).last_in = 0;   // a place not entered last time: its stones can still be warm
  assert.equal(cold_reach(game, world), 1);
  assert.equal(say(1), 'The stones here are cold today · warm ones lie where you did not go last time');
});
