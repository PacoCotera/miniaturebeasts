// The page's effects on the reach view (main-fx.mjs): a refused step jitters the pawn through the event table, and fx_frame asks for the
// page to be drawn again when the bump's step turns and once when it ends, never otherwise and never with less motion asked for.
// Run: node --test src/main-fx.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fxs, fx_press, fx_frame, fx_map_bump } from './main-fx.mjs';
import { fx_new } from './render/fx.mjs';
import { game_new, game_set_phase, game_set_cell, game_events_clear, game_emit } from './state/game.mjs';
import { EV_REFUSED } from './data/codes.mjs';
import { PHASE_MAP, PHASE_PLACE } from './data/expedition.mjs';
import { WHY_LINE, DIR_RIGHT } from './data/walk.mjs';
import { BUMP_STEP_MS, BUMP_MS } from './data/effects.mjs';

const T0 = 10000;

// A game on the reach view standing in a held place (slot 0), after a refused step toward the east.
function refused_game() {
  const game = game_new();
  game_set_phase(game, PHASE_MAP);
  game_set_cell(game, 100, 0);
  game_events_clear(game);
  game_emit(game, EV_REFUSED, WHY_LINE, DIR_RIGHT);
  return game;
}

test('a refused step on the reach view makes the bump through the event table, and the pawn moves a pixel at each of its steps', () => {
  fxs.fx = fx_new();
  fxs.bump = 0;
  const game = refused_game();
  assert.equal(fx_map_bump(T0), 0, 'before the press');
  fx_press(game, {}, T0, 1);
  const dx = [];
  for (let step = 0; step * BUMP_STEP_MS < BUMP_MS; step++) dx.push(fx_map_bump(T0 + step * BUMP_STEP_MS));
  assert.deepEqual(dx, [-1, 1, -1, 1]);
  assert.equal(fx_map_bump(T0 + BUMP_MS), 0, 'and it is over');
});

test('fx_frame on the reach view asks for a draw only when the step turns and once when the bump ends', () => {
  fxs.fx = fx_new();
  fxs.bump = 0;
  const game = refused_game();
  assert.equal(fx_frame(game, T0 - 20, 1, 0), 0, 'nothing is moving');
  fx_press(game, {}, T0, 1);
  const asked = [];
  for (let now = T0; now <= T0 + BUMP_MS + 80; now += 10) asked.push(fx_frame(game, now, 1, 0));
  const turns = asked.reduce((sum, ask) => sum + ask, 0);
  assert.equal(turns, 5, 'the first step, three turns and the end');
  assert.equal(asked[0], 1);
  assert.equal(asked[1], 0, 'a frame inside the same step asks for nothing');
  assert.equal(asked[asked.length - 1], 0);
});

test('with less motion asked for no bump is made and nothing is drawn again', () => {
  fxs.fx = fx_new();
  fxs.bump = 0;
  const game = refused_game();
  fx_press(game, {}, T0, 0);
  for (let now = T0; now <= T0 + BUMP_MS + 80; now += 10) {
    assert.equal(fx_map_bump(now), 0);
    assert.equal(fx_frame(game, now, 0, 0), 0);
  }
});

test('in a place the reach view\'s key is quiet: the bump there is the world view\'s own', () => {
  fxs.fx = fx_new();
  fxs.bump = 0;
  const game = refused_game();
  game_set_phase(game, PHASE_PLACE);
  fx_press(game, {}, T0, 1);
  const asked = [];
  for (let now = T0; now <= T0 + BUMP_MS + 80; now += 10) asked.push(fx_frame(game, now, 1, 0));
  assert.equal(asked.reduce((sum, ask) => sum + ask, 0), 0);
});
