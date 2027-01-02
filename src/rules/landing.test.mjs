// Unit tests of rules/landing.mjs: the tile a crossing lands on when it is free, taken by a Loika, taken by a pod, and the Loika hiding.
// Run: node --test src/rules/landing.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { landing_of, landing_entry } from './landing.mjs';
import { DIR_UP } from '../data/walk.mjs';
import { game_new, game_set_pos, game_here } from '../state/game.mjs';
import { podw_put } from '../state/hold.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { HOW_SLAB } from '../data/hold.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';

const blocked = Uint8Array.from({ length: 32 }, (_, k) => (k === 1 ? 1 : 0));
function field() {
  const p = place_hand(8, 8);
  p.clear.fill(1);
  return level_make(p, blocked);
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
  game_cr_add(g, cr_spec({ id: 7, x: 3, y: 7 }));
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
  const lv = field();
  lv.grid.comp.fill(1);
  lv.grid.comp.fill(2, 5 * 8, 8 * 8);   // a foot of its own ground (rows 5 to 7) under the main ground, the one the spawn tile is on
  lv.grid.spawn_x = 4;
  lv.grid.spawn_y = 2;
  assert.equal(landing_entry(g, lv, -1), 4 * 256 + 4);   // no side: the main ground, the row nearest the foot spot on it, not the foot
});

test('landing_entry: asked for the tiles that join the flag, the middle of the side among them; else the joined tile nearest it; else as before', () => {
  const g = game_new();
  game_set_pos(g, -1, -1);
  const lv = field();
  const joined = new Uint8Array(64);
  joined[7 * 8 + 6] = 1;
  joined[2 * 8 + 2] = 1;
  assert.equal(landing_entry(g, lv, DIR_UP, joined), 7 * 256 + 6);   // the joined tile nearest the middle of the south side, not (4,7)
  joined[7 * 8 + 6] = 0;
  assert.equal(landing_entry(g, lv, DIR_UP, joined), 2 * 256 + 2);   // none on the side's ground: the joined tile nearest where he would land
  lv.grid.comp_side[1] = 1;
  lv.grid.comp[7 * 8 + 4] = 1;   // the south side's ground is one tile, and it does not join
  assert.equal(landing_entry(g, lv, DIR_UP, joined), 2 * 256 + 2);
  const pocket = new Uint8Array(64);
  pocket[8 + 1] = 1;
  lv.grid.reach[8 + 1] = 0;   // the one joined tile is a pocket the rest of the place does not reach: he still lands on it
  assert.equal(landing_entry(g, lv, DIR_UP, pocket), 1 * 256 + 1);
  assert.equal(landing_entry(g, lv, DIR_UP, new Uint8Array(64)), 7 * 256 + 4);   // no tile joins: the middle of the side, as before
  assert.equal(landing_entry(g, lv, DIR_UP, null), 7 * 256 + 4);
});
