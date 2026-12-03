// Unit tests of rules/landing.mjs: the tile a crossing lands on when it is free, taken by a Loika, taken by a pod, and the Loika hiding.
// Run: node --test src/rules/landing.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { landing_of, landing_entry } from './landing.mjs';
import { DIR_UP } from '../data/walk.mjs';
import { game_new, game_set_pos, game_here } from '../state/game.mjs';
import { podw_put } from '../state/hold.mjs';
import { level_make } from '../store/level.mjs';
import { HOW_SLAB } from '../data/hold.mjs';
import { game_cr_add } from '../state/creature.mjs';

const blocked = Uint8Array.from({ length: 32 }, (_, k) => (k === 1 ? 1 : 0));
function field() {
  const w = 8;
  const h = 8;
  const n = w * h;
  const grid = {
    w, h, tiles: new Uint8Array(n), rimSteps: new Uint8Array(n), reach: new Uint8Array(n).fill(1), clear: new Uint8Array(n).fill(1), compId: new Uint8Array(n),
    comp_side: [0, 0, 0, 0], steep: new Uint8Array(n), press: new Uint8Array(n), feats: [], name: 'meadow', spawn_x: 0, spawn_y: 0,
  };
  return level_make(grid, blocked);
}
const AT = 7 * 256 + 3;   // a step up lands on the bottom row of an 8 high place: (3, 7)

test('landing_of: a free tile is the tile the grids give', () => {
  const g = game_new();
  game_set_pos(g, -1, -1);
  assert.equal(landing_of(g, field(), DIR_UP, AT, 3), AT);
});

test('landing_of: a Loika standing on it, hiding or not (flee or not), moves him to the nearest tile along the edge', () => {
  const lv = field();
  const g = game_new();
  game_set_pos(g, -1, -1);
  game_cr_add(g, 7, 3, 7, 0, 0, 0);
  assert.equal(landing_of(g, lv, DIR_UP, AT, 3), 7 * 256 + 2);   // the tile to the west first: ties go to the lower index
});

test('landing_of: a pod lying on it moves him the same way', () => {
  const lv = field();
  const g = game_new();
  game_set_pos(g, -1, -1);
  podw_put(game_here(g).pod, 3, 7, 0, HOW_SLAB);
  assert.equal(landing_of(g, lv, DIR_UP, AT, 3), 7 * 256 + 2);
});

test('landing_entry: the way in from the map is the middle of the side (half a tile counts), and a pod on it moves him to the next nearest, ties to the lower index', () => {
  const g = game_new();
  game_set_pos(g, -1, -1);
  assert.equal(landing_entry(g, field(), DIR_UP), 7 * 256 + 4);   // the reference aims at w / 2 = 4
  podw_put(game_here(g).pod, 4, 7, 0, HOW_SLAB);
  assert.equal(landing_entry(g, field(), DIR_UP), 6 * 256 + 4);   // (3,7), (5,7) and (4,6) tie: the lowest index is (4,6)
  game_set_pos(g, -1, -1);
  assert.equal(landing_entry(g, field(), -1), 5 * 256 + 4);   // no side: the foot of the place, 3 up from the bottom
});
