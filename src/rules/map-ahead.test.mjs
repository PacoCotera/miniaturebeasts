// Unit tests of rules/map-ahead.mjs: what the reach view's bottom line says of the cell he faces. Run: node --test src/rules/map-ahead.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { map_ahead_fill } from './map-ahead.mjs';
import { status_new } from './status.mjs';
import { game_new, game_set_cell, game_set_facing, game_set_out, game_map_reveal, game_sweep_put } from '../state/game.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import {
  AHEAD_LAND, AHEAD_FOG, AHEAD_RANGE, AHEAD_SHORE, AHEAD_HIGH_CLIFFS, AHEAD_MORE_LAND, SIDE_CLIFF, SIDE_SCREE, SIDE_BANK,
  SIDE_CODE_SCREE, SIDE_CODE_BANK, SIGN_TRACKS,
} from '../data/map.mjs';
import { LAND_CLIFF } from '../data/turn.mjs';
import { SET_SEEDS } from '../data/sets.mjs';
import { MAP_CELLS, MAP_W } from '../data/expedition.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';

const START = 100;
const LAND_EAST = 3;   // the land of the cell east of the start

// A place whose side to its neighbour opens, or (shut) one every tile of which blocks.
function place_made(shut) {
  const p = place_hand(12, 10);
  p.clear.fill(1);
  p.comp.fill(1);
  p.comp_side.fill(1);
  const level = level_make(p, Uint8Array.from([0, 1]));
  if (shut) level.grid.tiles.fill(1);
  return level;
}

// A world of the start's place and the one east of it, set out from the start with range 1, the start's square lifted but not the cell east.
function set_up(shut) {
  const realm = { land: new Uint8Array(MAP_CELLS) };
  realm.land[START + 1] = LAND_EAST;
  const w = world_new(realm);
  world_add(w, START, place_made(shut));
  world_add(w, START + 1, place_made(0));
  const g = game_new();
  game_set_out(g, START, 1);
  game_set_cell(g, START, 0);
  return { g, w };
}

test('facing an open side to a cell the map shows: its land, no cliff', () => {
  const { g, w } = set_up(0);
  game_map_reveal(g, START + 1);
  game_set_facing(g, DIR_RIGHT);
  const out = status_new();
  map_ahead_fill(out, g, w);
  assert.equal(out.ahead, AHEAD_LAND);
  assert.equal(out.ahead_land, LAND_EAST);
  assert.equal(out.ahead_cliff, 0);
});

test('a side that does not open is a cliff; a cell not shown is fog', () => {
  const { g, w } = set_up(1);
  game_set_facing(g, DIR_RIGHT);
  const out = status_new();
  map_ahead_fill(out, g, w);
  assert.equal(out.ahead, AHEAD_FOG);
  assert.equal(out.ahead_cliff, 1);
});

test('a shut side the manifest calls loose scree or an earth bank says so; any other shut side is a cliff', () => {
  const { g, w } = set_up(1);
  game_set_facing(g, DIR_RIGHT);
  const out = status_new();
  w.stones.sides[START * 4 + DIR_RIGHT] = SIDE_CODE_SCREE;
  map_ahead_fill(out, g, w);
  assert.equal(out.ahead_cliff, SIDE_SCREE);
  w.stones.sides[START * 4 + DIR_RIGHT] = SIDE_CODE_BANK;
  map_ahead_fill(out, g, w);
  assert.equal(out.ahead_cliff, SIDE_BANK);
  w.stones.sides[START * 4 + DIR_RIGHT] = 4;
  map_ahead_fill(out, g, w);
  assert.equal(out.ahead_cliff, SIDE_CLIFF);
});

test('a border place faced from inside reads as what it is, never the shore', () => {
  const { g, w } = set_up(0);
  game_set_facing(g, DIR_RIGHT);
  const out = status_new();
  game_set_out(g, MAP_W - 3, 4);
  game_set_cell(g, MAP_W - 2, 0);
  map_ahead_fill(out, g, w);
  assert.equal(out.ahead, AHEAD_FOG);
  game_set_out(g, START, 1);
  map_ahead_fill(out, g, w);
  assert.equal(out.ahead, AHEAD_RANGE);
  game_map_reveal(g, MAP_W - 1);
  game_set_out(g, MAP_W - 3, 4);
  map_ahead_fill(out, g, w);
  assert.equal(out.ahead, AHEAD_LAND);
});

test('facing out at the border: more land where the realm names a land beyond (a place with no stones too), high cliffs on a cliff cell, else the shore', () => {
  const { g, w } = set_up(0);
  const out = status_new();
  game_set_cell(g, MAP_W - 1, 2);
  game_set_facing(g, DIR_RIGHT);
  map_ahead_fill(out, g, w);
  assert.equal(out.ahead, AHEAD_SHORE);
  w.realm.land[MAP_W - 1] = LAND_CLIFF;
  map_ahead_fill(out, g, w);
  assert.equal(out.ahead, AHEAD_HIGH_CLIFFS);
  w.realm.seed = SET_SEEDS[0];   // the realm's table names a land beside every side; this place has no row in the stones' table
  assert.equal(w.stones.has[MAP_W - 1], 0);
  map_ahead_fill(out, g, w);
  assert.equal(out.ahead, AHEAD_MORE_LAND);
  assert.equal(out.ahead_cell, -1);
});

test('the signs of his cell and the cell he faces: tracks the Probe read and a pod he saw', () => {
  const { g, w } = set_up(0);
  game_map_reveal(g, START + 1);
  game_set_facing(g, DIR_RIGHT);
  game_sweep_put(g, START + 1, 1, 0, g.days);
  const out = status_new();
  map_ahead_fill(out, g, w);
  assert.equal(out.here_signs, 0);
  assert.equal(out.ahead_signs & SIGN_TRACKS, SIGN_TRACKS);
  assert.equal(out.ahead_cell, START + 1);
});

test('past the Probe\'s reach is the reach\'s edge, with no cliff said', () => {
  const { g, w } = set_up(1);
  const out = status_new();
  game_set_cell(g, START + 1, 1);   // the edge of the reach (range 1): the cell east of it is out of range
  game_set_facing(g, DIR_RIGHT);
  map_ahead_fill(out, g, w);
  assert.equal(out.ahead, AHEAD_RANGE);
  assert.equal(out.ahead_cliff, 0);
});
