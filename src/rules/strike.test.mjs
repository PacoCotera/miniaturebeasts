// Unit tests of the strikes' rules (rules/strike.mjs): the stray's landing and roll, the map's tick, a place's landing and draw. Run: node
// --test src/rules/strike.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new, game_set_cell, game_set_pos, game_seen_at } from '../state/game.mjs';
import { dock_set_out } from '../state/dock.mjs';
import { weather_band_set } from '../state/weather.mjs';
import { strike_stray_set, strike_ms_set, strike_ps_set, strike_pass_set, strike_hit_set } from '../state/strike.mjs';
import { game_cr_act } from '../state/game.mjs';
import { strike_land_stray, strike_tick_map, strike_land_place, strike_draw_place, strike_roll, strike_set_out } from './strike.mjs';
import { level_make } from '../store/level.mjs';
import { weather_rain } from '../state/read-weather.mjs';
import { EV_PLATE_LOST, MSG_PLATE_LOST_FIRST, MSG_STRUCK_AGAIN } from '../data/codes.mjs';
import { SCOPE_MAP, SCOPE_PLACE, HIT_NEVER } from '../data/strike.mjs';
import { piece_set_struck } from '../state/pieces.mjs';
import { stone_charge } from '../state/read-pieces.mjs';

const CELL = 5 * 16 + 5;   // column 5

function field(feats = [], shelter = []) {
  const grid = {
    w: 24, h: 28, tiles: new Uint8Array(24 * 28), rimSteps: new Uint8Array(24 * 28), reach: new Uint8Array(24 * 28).fill(1),
    steep: new Uint8Array(24 * 28), press: new Uint8Array(24 * 28), shelter: new Uint8Array(24 * 28), feats,
  };
  for (const i of shelter) grid.shelter[i] = 1;
  return level_make(grid, Uint8Array.from([0, 1]));
}

// A game on the map cell CELL with three plates and the band's peak over column 5 (its centre at 5.5: west edge 4).
function stormy() {
  const g = game_new();
  dock_set_out(g.dock, 3, 3);
  game_set_cell(g, CELL, CELL);   // a place's slot is its cell
  game_set_pos(g, 10, 10);
  g.trip.seed = 7;
  weather_band_set(g.weather, 4, 1, 0);
  strike_set_out(g);
  return g;
}

function acts(g, n) {
  for (let i = 0; i < n; i++) game_cr_act(g);
}

test('a stray lands on the tile it was aimed at, in the open under rain: a plate goes, the pass is spent, the cell is marked', () => {
  const g = stormy();
  const lv = field();
  assert.equal(weather_rain(g.weather, 5), true);
  acts(g, 30);
  strike_pass_set(g.strike, 1);
  strike_stray_set(g.strike, g.cr_acts, SCOPE_PLACE, CELL, 10, 10);
  strike_land_stray(g, lv, 0);
  assert.equal(g.dock.exp_shield, 2);
  assert.equal(g.strike.pass_warned, 0);
  assert.equal(g.strike.hit_at, 30);
  assert.equal(g.strike.hits, 1);
  assert.equal(g.strike.lost_i, 2);
  assert.equal(g.strike.stray_on, 0);
  assert.equal(g.weather.marks[CELL], 1);
  assert.equal(g.ev_kind[0], EV_PLATE_LOST);
  assert.equal(g.note_kind[0], MSG_PLATE_LOST_FIRST);
});

test('a later hit says "Struck again"; the last plate says nothing', () => {
  const g = stormy();
  const lv = field();
  strike_hit_set(g.strike, 1, 2, 0);
  acts(g, 30);
  strike_stray_set(g.strike, g.cr_acts, SCOPE_PLACE, CELL, 10, 10);
  strike_land_stray(g, lv, 0);
  assert.equal(g.note_kind[0], MSG_STRUCK_AGAIN);
  g.note_n = 0;
  strike_stray_set(g.strike, g.cr_acts, SCOPE_PLACE, CELL, 10, 10);
  strike_land_stray(g, lv, 0);
  assert.equal(g.dock.exp_shield, 1);
  g.note_n = 0;
  strike_stray_set(g.strike, g.cr_acts, SCOPE_PLACE, CELL, 10, 10);
  strike_land_stray(g, lv, 0);
  assert.equal(g.dock.exp_shield, 0);
  assert.equal(g.note_n, 0);
});

test('a stray finds nothing when he stepped off, took shelter, left, has no plates or is in the bank; its cell is marked', () => {
  const lv = field([], [10 * 24 + 10]);
  const cases = [
    (g) => game_set_pos(g, 11, 10),                    // stepped off the tile
    () => {},                                          // the sheltered tile (lv)
    (g) => { g.strike.stray_scope = SCOPE_MAP; },      // aimed at the map, now in a place
    (g) => { g.dock.exp_shield = 0; g.strike.dark = 1; },   // no plates: the dark Probe
  ];
  for (let k = 0; k < cases.length; k++) {
    const g = stormy();
    acts(g, 30);
    strike_stray_set(g.strike, g.cr_acts, SCOPE_PLACE, CELL, 10, 10);
    cases[k](g);
    const plates = g.dock.exp_shield;
    strike_land_stray(g, k === 1 ? lv : field(), 0);
    assert.equal(g.dock.exp_shield, plates, `case ${k}`);
    assert.equal(g.strike.stray_on, 0, `case ${k}`);
    assert.equal(g.weather.marks[CELL], 1, `case ${k}`);
  }
  const g = stormy();
  g.weather.bank_on = 1;
  g.weather.bank_at = 0;
  g.weather.d[1] = 5.5;
  g.weather.d[2] = 5.5;
  acts(g, 30);
  strike_stray_set(g.strike, g.cr_acts, SCOPE_PLACE, CELL, 10, 10);
  strike_land_stray(g, field(), 0);
  assert.equal(g.dock.exp_shield, 3);
});

test('a stray that is not due waits; with no rain over his column the pass is no longer warned', () => {
  const g = stormy();
  acts(g, 30);
  strike_pass_set(g.strike, 1);
  strike_stray_set(g.strike, g.cr_acts + 1, SCOPE_MAP, CELL, 0, 0);
  strike_land_stray(g, field(), 1);
  assert.equal(g.strike.stray_on, 1);
  assert.equal(g.strike.pass_warned, 1);
  g.weather.band_on = 0;
  strike_land_stray(g, field(), 1);
  assert.equal(g.strike.pass_warned, 0);
});

test('the map: the warned strike lands marked and lit, the pass warned; one is drawn for the next action on a neighbour cell', () => {
  const g = stormy();
  acts(g, 30);
  strike_ms_set(g.strike, CELL + 1, g.cr_acts);
  strike_tick_map(g);
  assert.equal(g.weather.marks[CELL + 1], 1);
  assert.equal(g.rev[CELL + 1], 1);
  assert.equal(g.strike.pass_warned, 1);
  let drawn = 0;
  for (let n = 0; n < 200 && drawn === 0; n++) {
    game_cr_act(g);
    strike_tick_map(g);
    if (g.strike.ms_on !== 0) {
      drawn = 1;
      assert.equal(g.strike.ms_at, g.cr_acts + 1);
      const d = Math.abs(g.strike.ms_cell - CELL);
      assert.ok(d === 1 || d === 16);
    }
  }
  assert.equal(drawn, 1);
});

test('the map: none is drawn with none of the rain, and none while one waits; a corner has two neighbours', () => {
  const g = stormy();
  g.weather.band_on = 0;
  acts(g, 5);
  for (let n = 0; n < 100; n++) { game_cr_act(g); strike_tick_map(g); }
  assert.equal(g.strike.ms_on, 0);
  weather_band_set(g.weather, -2, 1, 0);   // over column 0
  game_set_cell(g, 0, 0);
  const seen = new Set();
  for (let n = 0; n < 400; n++) {
    game_cr_act(g);
    g.strike.ms_on = 0;
    strike_tick_map(g);
    if (g.strike.ms_on !== 0) seen.add(g.strike.ms_cell);
  }
  assert.deepEqual([...seen].sort((a, b) => a - b), [1, 16]);
});

test('the stray roll needs the warned pass, no stray waiting, plates, the level, 24 quiet actions, and on expedition 1 no hit yet', () => {
  const rolled = (g, from, n) => {
    for (let i = 0; i < n; i++) {
      g.cr_acts = from + i;
      g.strike.stray_on = 0;
      strike_roll(g, 1);
      if (g.strike.stray_on !== 0) return from + i;
    }
    return -1;
  };
  const g = stormy();
  g.exp_n = 2;
  assert.equal(rolled(g, 100, 400), -1);            // the pass is not warned
  strike_pass_set(g.strike, 1);
  const at = rolled(g, 100, 400);
  assert.ok(at >= 0);
  assert.equal(g.strike.stray_at, at + 1);
  assert.equal(g.strike.stray_scope, SCOPE_PLACE);
  assert.equal(g.strike.stray_x, 10);
  strike_hit_set(g.strike, at, 2, 0);
  assert.equal(rolled(g, at, 24), -1);              // 24 actions of quiet
  assert.ok(rolled(g, at + 24, 2000) >= 0);
  g.exp_n = 1;
  assert.equal(rolled(g, at + 24, 2000), -1);       // expedition 1 takes one hit at most
  g.exp_n = 2;
  g.dock.exp_shield = 0;
  g.strike.dark = 1;
  assert.equal(rolled(g, at + 24, 2000), -1);       // dark: no plates
  g.dock.exp_shield = 3;
  g.strike.dark = 0;
  g.weather.band_on = 0;
  assert.equal(rolled(g, at + 24, 2000), -1);       // no storm
  weather_band_set(g.weather, 4, 1, 0);
  strike_roll(g, 0);
  g.strike.stray_on = 0;
  let map_at = -1;
  for (let i = 0; i < 2000 && map_at < 0; i++) {
    g.cr_acts = 500 + i;
    strike_roll(g, 0);
    if (g.strike.stray_on !== 0) map_at = i;
  }
  assert.ok(map_at >= 0);
  assert.equal(g.strike.stray_scope, SCOPE_MAP);
  assert.equal(g.strike.stray_x, 0);
  assert.equal(g.strike.hit_at !== HIT_NEVER, true);
});

test('a place\'s warned strike charges its stone once (max of its charge, 3 at the peak, else 2), lifts 3 x 3, marks the cell', () => {
  const g = stormy();
  const lv = field([{ id: 'k1', kind: 'k', x: 12, y: 10, ch: 0 }, { id: 'k2', kind: 'k', x: 14, y: 10, ch: 3 }]);
  acts(g, 30);
  strike_ps_set(g.strike, CELL, 12, 10, g.cr_acts, 1);
  const was = game_seen_at(g, 11, 9);
  strike_land_place(g, lv);
  assert.equal(g.strike.ps_on[CELL], 0);
  assert.equal(g.strike.pass_warned, 1);
  assert.equal(g.weather.marks[CELL], 1);
  const p = g.place[CELL].piece;
  assert.equal(stone_charge(lv, p, 0), 3);
  assert.equal(p.struck[0], 1);
  assert.equal(game_seen_at(g, 11, 9) >= was, true);
  strike_ps_set(g.strike, CELL, 14, 10, g.cr_acts, 0);   // a stone that holds 3 keeps 3
  strike_land_place(g, lv);
  assert.equal(stone_charge(lv, p, 1), 3);
  p.ch[0] = 1;
  strike_ps_set(g.strike, CELL, 12, 10, g.cr_acts, 1);   // struck before on this expedition: nothing more
  strike_land_place(g, lv);
  assert.equal(p.ch[0], 1);
});

test('a place\'s drawn strike aims at a stone within 8 not struck yet, else an open tile 2 to 5 away, for the next action', () => {
  const g = stormy();
  const lv = field([{ id: 'k1', kind: 'k', x: 12, y: 10, ch: 0 }]);
  let stone = 0;
  let tile = 0;
  for (let n = 0; n < 300; n++) {
    game_cr_act(g);
    g.strike.ps_on[CELL] = 0;
    strike_draw_place(g, lv);
    if (g.strike.ps_on[CELL] === 0) continue;
    assert.equal(g.strike.ps_at[CELL], g.cr_acts + 1);
    if (g.strike.ps_x[CELL] === 12 && g.strike.ps_y[CELL] === 10) stone += 1;
    else {
      tile += 1;
      assert.ok(Math.max(Math.abs(g.strike.ps_x[CELL] - 10), Math.abs(g.strike.ps_y[CELL] - 10)) >= 2);
      assert.ok(Math.max(Math.abs(g.strike.ps_x[CELL] - 10), Math.abs(g.strike.ps_y[CELL] - 10)) <= 5);
    }
  }
  assert.ok(stone > 0 && tile > 0);
  const p = g.place[CELL].piece;
  piece_set_struck(p, 0, 1);   // a stone struck is not aimed at again
  let again = 0;
  for (let n = 0; n < 300; n++) {
    game_cr_act(g);
    g.strike.ps_on[CELL] = 0;
    strike_draw_place(g, lv);
    // only as one of the open tiles
    if (g.strike.ps_on[CELL] !== 0 && g.strike.ps_x[CELL] === 12 && g.strike.ps_y[CELL] === 10) again += 1;
  }
  assert.ok(again * 4 < stone);
});

test('a place\'s warned strike is dropped when it no longer rains, and none is drawn while one waits here', () => {
  const g = stormy();
  const lv = field();
  strike_ps_set(g.strike, CELL, 3, 3, 999, 0);
  strike_draw_place(g, lv);
  assert.equal(g.strike.ps_on[CELL], 1);
  assert.equal(g.strike.ps_x[CELL], 3);
  g.weather.band_on = 0;
  strike_draw_place(g, lv);
  assert.equal(g.strike.ps_on[CELL], 0);
});

test('a strike aimed in another place waits there: it does not land here and is kept', () => {
  const g = stormy();
  const lv = field([{ id: 'k1', kind: 'k', x: 12, y: 10, ch: 0 }]);
  acts(g, 30);
  strike_ps_set(g.strike, CELL + 1, 12, 10, g.cr_acts, 1);
  strike_land_place(g, lv);
  assert.equal(g.strike.ps_on[CELL + 1], 1);
  assert.equal(g.weather.marks[CELL + 1], 0);
});

test('each place keeps its own warned strike: one drawn in another place leaves this one waiting', () => {
  const g = stormy();
  const lv = field();
  strike_ps_set(g.strike, CELL + 1, 12, 10, 5, 0);
  strike_ps_set(g.strike, CELL, 3, 3, 999, 0);
  strike_draw_place(g, lv);
  assert.equal(g.strike.ps_on[CELL + 1], 1);
  assert.equal(g.strike.ps_x[CELL], 3);
});
