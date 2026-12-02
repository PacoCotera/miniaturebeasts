// Unit tests of the cells a reach names and of the Call's wave next door (parity D5: bug 01, 08, 43 stood at a later start whose reach the realm does not list). Run: node --test src/rules/call-next.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { named_fill, named_fill_start } from '../state/named.mjs';
import { call_next_door } from './call-next.mjs';
import { game_new, game_set_out, game_set_cell, game_set_pos, game_is_named, game_place } from '../state/game.mjs';
import { MAP_W, MAP_CELLS, REACH_MAX } from '../data/expedition.mjs';
import { MSG_NEXT_DOOR } from '../data/codes.mjs';
import { level_make } from '../store/level.mjs';

const at = (x, y) => y * MAP_W + x;
function realm() {
  return { water: new Uint8Array(MAP_CELLS), island: new Uint8Array(MAP_CELLS), pass: new Uint8Array(MAP_CELLS).fill(1), start_n: 0, start_cell: new Int16Array(4).fill(-1), reach: new Int16Array(4 * REACH_MAX).fill(-1), reach_n: new Uint8Array(4) };
}
function level(w, h) {
  const grid = { w, h, tiles: new Uint8Array(w * h), rimSteps: new Uint8Array(w * h), reach: new Uint8Array(w * h).fill(1), steep: new Uint8Array(w * h), press: new Uint8Array(w * h), feats: [] };
  return level_make(grid, Uint8Array.from([0, 1]));
}
const lifted = (g, cell) => { let n = 0; for (const row of game_place(g, cell).seen) for (let x = 0; x < 32; x++) n += (row >>> x) & 1; return n; };

test('the reach names its land and the water beside it inside the range, never an island or water past the range', () => {
  const r = realm();
  const start = at(5, 5);
  r.water[at(6, 5)] = 1;          // beside the reach, in range: named
  r.water[at(5, 4)] = 1; r.island[at(5, 4)] = 1;   // an island: not named
  r.water[at(5, 9)] = 1;          // beside a reach cell but 4 cells from the start, range 2: not named
  const g = game_new();
  game_set_out(g, start, 2);
  named_fill(g, r, [start, at(5, 6), at(5, 8)], 3);
  assert.equal(game_is_named(g, start), 1);
  assert.equal(game_is_named(g, at(6, 5)), 1);
  assert.equal(game_is_named(g, at(5, 4)), 0);
  assert.equal(game_is_named(g, at(5, 9)), 0);
  assert.equal(game_is_named(g, at(4, 5)), 0);
});

test('a start the realm lists takes its reach from the realm; one it does not list has no list until a record gives it', () => {
  const r = realm();
  r.start_n = 1; r.start_cell[0] = at(5, 5); r.reach[0] = at(5, 5); r.reach[1] = at(4, 5); r.reach_n[0] = 2;
  const g = game_new();
  game_set_out(g, at(5, 5), 1);
  named_fill_start(g, r);
  assert.equal(game_is_named(g, at(4, 5)), 1);
  const h = game_new();
  game_set_out(h, at(9, 9), 1);
  named_fill_start(h, r);
  assert.equal(h.named_n, 0);
});

test('the Call lifts the neighbour the reach names from inside the place, and says so; a neighbour it does not name stays under the veil', () => {
  const r = realm();
  const start = at(5, 5);
  const g = game_new();
  game_set_out(g, start, 2);
  named_fill(g, r, [start, at(4, 5)], 2);   // the west neighbour is named, the east one is not
  game_set_cell(g, start, 0);
  game_set_pos(g, 3, 10);                   // three tiles from the west edge: not at the edge
  const w = { realm: r, lv: [level(24, 28)] };
  assert.equal(call_next_door(g, w, 7), 1);
  assert.ok(lifted(g, at(4, 5)) > 0, 'the named neighbour is lifted');
  assert.equal(lifted(g, at(6, 5)), 0, 'the east neighbour is not named');
  assert.equal(g.msg_kind, MSG_NEXT_DOOR);
  assert.equal(g.rev[at(4, 5)], 1, 'the map shows the cell');
});

test('standing at the edge lifts the strip next door even where the reach does not name it', () => {
  const r = realm();
  const start = at(5, 5);
  const g = game_new();
  game_set_out(g, start, 2);
  named_fill(g, r, [start], 1);
  game_set_cell(g, start, 0);
  game_set_pos(g, 23, 10);                  // the east edge
  const w = { realm: r, lv: [level(24, 28)] };
  assert.equal(call_next_door(g, w, 7), 1);
  assert.ok(lifted(g, at(6, 5)) > 0);
  assert.equal(lifted(g, at(4, 5)), 0);
});
