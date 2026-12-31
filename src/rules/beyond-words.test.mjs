// The land beyond, said in the foot (rules/beyond-words.mjs). Run: node --test src/rules/beyond-words.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { beyond_words_fill } from './beyond-words.mjs';
import { game_new, game_set_cursor, game_set_phase } from '../state/game.mjs';
import { SET_SEEDS } from '../data/sets.mjs';
import { PHASE_MAP } from '../data/expedition.mjs';
import { LANDK_MEADOWS, LAND_BAKED } from '../data/map.mjs';
import { LAND_MEADOWS } from '../data/hold.mjs';
import { realm_land_at, realm_land_kind } from '../state/realm.mjs';

const cell = (row, col) => row * 16 + col;
const offered = [cell(2, 8), cell(4, 1), cell(4, 9), cell(10, 8), cell(10, 14), cell(15, 8)];   // the places the map offers
const world = (at, slot = LAND_MEADOWS) => ({ realm: { seed: SET_SEEDS[at], start_n: offered.length, start_cell: offered }, slot });
const named = () => ({ start_toward: 9, far_kind: 9, far_way: 9 });

test('a start place nearer than his last flag to an edge with a baked land says "toward" it: the nearest land only', () => {
  const game = game_new();
  const out = named();
  game.last_start = cell(10, 8);
  game_set_cursor(game, cell(2, 8));
  beyond_words_fill(out, game, world(5));
  assert.equal(out.start_toward, -1, 'no pod is home: nothing');
  game.dock.mibi_n = 1;
  game_set_cursor(game, cell(10, 8));
  beyond_words_fill(out, game, world(5));
  assert.equal(out.start_toward, -1, 'the place of his last flag is no nearer to any edge');
  const north = realm_land_kind(world(5).realm, realm_land_at(world(5).realm, LAND_MEADOWS, 0) - LAND_BAKED);
  game_set_cursor(game, cell(2, 8));
  beyond_words_fill(out, game, world(5));
  assert.equal(out.start_toward, north, 'two places from the north edge, where the flag is ten: the land north');
  game_set_cursor(game, cell(4, 1));
  beyond_words_fill(out, game, world(5));
  const west = realm_land_at(world(5).realm, LAND_MEADOWS, 2) - LAND_BAKED;
  assert.equal(out.start_toward, realm_land_kind(world(5).realm, west), 'nearer the west: the land west');
  game_set_cursor(game, cell(4, 9));
  beyond_words_fill(out, game, world(5));
  assert.equal(out.start_toward, -1, 'the land north has a place nearer to its edge: only that one says it');
  game_set_cursor(game, cell(10, 14));
  beyond_words_fill(out, game, world(4));   // its east side is not baked yet
  assert.equal(out.start_toward, -1, 'no baked land beyond the edge it is nearer to');
  game.rev[cell(1, 8)] = 1;   // a place lit by lightning, shown with no bracket, nearer to the north edge
  game_set_cursor(game, cell(2, 8));
  beyond_words_fill(out, game, world(5));
  assert.equal(out.start_toward, north, 'a place with no bracket does not take the word from the bracketed one');
  game_set_cursor(game, cell(1, 8));
  beyond_words_fill(out, game, world(5));
  assert.equal(out.start_toward, -1, 'and says nothing itself');
  game_set_phase(game, PHASE_MAP);
  game_set_cursor(game, cell(2, 8));
  beyond_words_fill(out, game, world(5));
  assert.equal(out.start_toward, -1, 'only the start map says it');
});

test('in a land beside the Meadows the side that leads back says the Meadows, and no other side names a land', () => {
  const game = game_new();
  const out = named();
  game.dock.mibi_n = 1;
  const cliffs = world(5, realm_land_at(world(5).realm, LAND_MEADOWS, 0) - LAND_BAKED);   // the land beyond the Meadows' north side
  game.last_start = cell(2, 8);
  game_set_cursor(game, cell(15, 8));   // nearer the south edge, where the Meadows lie
  beyond_words_fill(out, game, cliffs);
  assert.equal(out.start_toward, LANDK_MEADOWS, 'toward the Meadows');
  game_set_cursor(game, cell(2, 1));   // nearer the west edge: no land is baked there
  beyond_words_fill(out, game, cliffs);
  assert.equal(out.start_toward, -1);
});
