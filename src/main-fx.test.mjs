// The page's effects on the reach view (main-fx.mjs): a refused step jitters the pawn through the event table, and fx_frame asks for the
// page to be drawn again when the bump's step turns and once when it ends, never otherwise and never with less motion asked for.
// Run: node --test src/main-fx.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fxs, fx_press, fx_frame, fx_map_look, fx_opening } from './main-fx.mjs';
import { mapweather_new } from './render/mapweather.mjs';
import { weather_band_set } from './state/weather.mjs';
import { EV_STRIKE_LANDED, EV_STORM_FLASH } from './data/codes.mjs';
import { MAPSTRIKE_MS, MAPFLASH_MS } from './data/map.mjs';

fxs.layer = mapweather_new();
const fx_map_bump = (now) => fx_map_look(now, 1);   // the bump alone: the weather's clock is the layer's, read in the test below
import { fx_new, fx_expire } from './render/fx.mjs';
import { game_new, game_set_phase, game_set_cell, game_events_clear, game_emit } from './state/game.mjs';
import { EV_REFUSED } from './data/codes.mjs';
import { PHASE_MAP, PHASE_PLACE } from './data/expedition.mjs';
import { WHY_LINE, DIR_RIGHT } from './data/walk.mjs';
import { BUMP_STEP_MS, BUMP_MS } from './data/effects.mjs';
import { RING_BEAT_MS } from './data/ring.mjs';
import { hole_event, hole_going } from './render/holes.mjs';
import { EV_DUG } from './data/codes.mjs';
import { WILD_GROUND_MS } from './data/effects.mjs';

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

test('a strike landed on the map reaches the layer with its cell and age for 380 ms; the map draws every frame of it, and once more', () => {
  fxs.fx = fx_new();
  fxs.bump = 0;
  fxs.struck = 0;
  const game = game_new();
  game_set_phase(game, PHASE_MAP);
  game_events_clear(game);
  game_emit(game, EV_STRIKE_LANDED, 77, 0);
  fx_press(game, null, T0, 1);
  fx_map_look(T0 + 100, 1);
  assert.equal(fxs.layer.strike_cell, 77);
  assert.equal(fxs.layer.strike_age, 100);
  fx_map_look(T0 + MAPSTRIKE_MS, 1);
  assert.equal(fxs.layer.strike_cell, -1, 'over at 380 ms');
  const asked = [];
  for (let now = T0; now <= T0 + MAPSTRIKE_MS + 40; now += 20) asked.push(fx_frame(game, now, 0, 0));
  assert.ok(asked.slice(0, 19).every((ask) => ask === 1), 'every frame while it plays');
  assert.equal(asked[19], 1, 'the frame it ends in is drawn once more');
  assert.equal(asked[20], 0, 'then quiet');
});

test('a beat\'s flash reaches the layer with its cell and time; the map draws every frame of its 300 ms, and once more', () => {
  fxs.fx = fx_new();
  fxs.bump = 0;
  fxs.struck = 0;
  const game = game_new();
  game_set_phase(game, PHASE_MAP);
  game_events_clear(game);
  game_emit(game, EV_STORM_FLASH, 91, 0);
  fx_press(game, null, T0, 1);
  fx_map_look(T0 + 100, 1);
  assert.equal(fxs.layer.flash_n, 1);
  assert.equal(fxs.layer.flash_cell[0], 91);
  assert.equal(fxs.layer.flash_at[0], T0);
  const asked = [];
  for (let now = T0; now <= T0 + MAPFLASH_MS + 40; now += 20) {
    fx_expire(fxs.fx, now);
    asked.push(fx_frame(game, now, 0, 0));
  }
  assert.ok(asked.slice(0, 15).every((ask) => ask === 1), 'every frame while it plays');
  assert.equal(asked[15], 1, 'the frame it ends in is drawn once more');
  assert.equal(asked[16], 0, 'then quiet');
});

test('the rain asks for a frame each time with a band on the map and motion; not with less motion or no band', () => {
  fxs.fx = fx_new();
  fxs.bump = 0;
  fxs.struck = 0;
  const game = game_new();
  game_set_phase(game, PHASE_MAP);
  assert.equal(fx_frame(game, T0, 1, 0), 0, 'no band');
  weather_band_set(game.weather, 4, 1, 0);
  assert.equal(fx_frame(game, T0 + 20, 1, 0), 1);
  assert.equal(fx_frame(game, T0 + 40, 0, 0), 0, 'less motion');
});

test('the place is drawn again each beat of the ring\'s dash while a ring is up, never otherwise or with less motion asked for', () => {
  fxs.fx = fx_new();
  fxs.beat = 0;
  fxs.ring_on = 0;
  const game = game_new();
  game_set_phase(game, PHASE_PLACE);
  const asked = (now, motion) => fx_frame(game, now, motion, 1);
  fx_frame(game, T0, 1, 1);
  assert.equal(asked(T0 + RING_BEAT_MS, 1), 0, 'no ring: still');
  fxs.ring_on = 1;
  const beats = [];
  for (let beat = 0; beat < 7; beat++) beats.push(asked(T0 + beat * RING_BEAT_MS, 1));
  assert.deepEqual(beats.slice(1), [1, 1, 1, 1, 1, 1], 'a draw for each beat after the first');
  assert.equal(asked(T0 + 6 * RING_BEAT_MS + 10, 1), 0, 'and none between beats');
  assert.equal(asked(T0 + 7 * RING_BEAT_MS, 0), 1, 'with less motion the dash stands on its first frame: one last draw');
  assert.equal(asked(T0 + 8 * RING_BEAT_MS, 0), 0);
  fxs.ring_on = 0;
});

test('the first-gesture watch: a tap on the Station tab or the Dock key, a modifier alone and Shift+D are not the opening; an arrow is, once', () => {
  fxs.view = () => 1;
  const tap = (id) => ({ type: 'pointerup', target: { closest: (sel) => (sel.includes('#' + id) ? {} : null) } });
  const key = (key, code, shiftKey = false) => ({ type: 'keydown', key, code, shiftKey });
  fxs.snd.on = 1;
  assert.equal(fx_opening(tap('tab-station')), 0, 'Station tab');
  assert.equal(fx_opening(tap('dock-key')), 0, 'Dock key');
  assert.equal(fx_opening(tap('options-btn')), 0, 'Options button: the mute may be ticked there');
  assert.equal(fx_opening(tap('options')), 0, 'a tap in the Options panel');
  for (const name of ['Shift', 'Control', 'Alt', 'Meta']) assert.equal(fx_opening(key(name, name + 'Left', name === 'Shift')), 0, name);
  assert.equal(fx_opening(key('D', 'KeyD', true)), 0, 'Shift+D');
  assert.equal(fx_opening({ type: 'pointerup', target: {} }), 1, 'a tap elsewhere (a target with no closest) is the opening');
});

test('the first-gesture watch: an arrow key in the Companion is the opening and asks the tune; out of view it is not', () => {
  fxs.view = () => 0;
  assert.equal(fx_opening({ type: 'keydown', key: 'ArrowRight', code: 'ArrowRight', shiftKey: false }), 0, 'Station in view');
  fxs.view = () => 1;
  assert.equal(fx_opening({ type: 'keydown', key: 'ArrowRight', code: 'ArrowRight', shiftKey: false }), 1);
});

test('a Rupar\'s going-down asks for a draw while it plays and once more when it ends, and with less motion never', () => {
  const T = 5000;
  assert.equal(hole_going(T - 20), 0, 'nothing is going down');
  hole_event(EV_DUG, 3, 4, T, 1);
  assert.equal(hole_going(T), 1, 'live at 0 ms');
  assert.equal(hole_going(T + 3 * WILD_GROUND_MS - 1), 1, 'live at 449 ms');
  assert.equal(hole_going(T + 3 * WILD_GROUND_MS), 1, 'one more draw: the empty hole');
  assert.equal(hole_going(T + 3 * WILD_GROUND_MS + 16), 0, 'then the page rests');
  hole_event(EV_DUG, 5, 5, T + 1000, 0);
  assert.equal(hole_going(T + 1000), 0, 'with less motion nothing plays, so nothing asks');
});
