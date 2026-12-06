// The check button on the open map (main-keys.mjs screen_press): it makes the place under the map's cursor the target, and again clears it;
// the pad and back are still the map screen's. Run: node --test src/main-keys-map.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { screen_press } from './main-keys.mjs';
import { map_open, map_cursor } from './ui/map.mjs';
import { screens_fixture } from './ui/screens-fixture.mjs';
import { ACT_CONFIRM, ACT_RIGHT, ACT_BACK } from './data/codes.mjs';
import { game_new, game_set_out, game_set_cell } from './state/game.mjs';
import { MAPFILE_CELLS_W } from './data/mapfile.mjs';

test('on the open map the check button sets the target on the cursor\'s place, and again clears it', () => {
  screens_fixture();
  const game = game_new();
  const here = 10 * MAPFILE_CELLS_W + 8;
  game_set_out(game, here, 2);
  game_set_cell(game, here, -1);
  map_open(game);
  screen_press(game, null, null, ACT_CONFIRM);
  assert.equal(game.target, -1, 'his own place is no target');
  screen_press(game, null, null, ACT_RIGHT);
  assert.equal(map_cursor(), here + 1);
  screen_press(game, null, null, ACT_CONFIRM);
  assert.equal(game.target, here + 1);
  screen_press(game, null, null, ACT_CONFIRM);
  assert.equal(game.target, -1);
  screen_press(game, null, null, ACT_BACK);
  assert.equal(map_cursor(), -1, 'back closed the map');
});
