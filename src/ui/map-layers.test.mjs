// The map's layer switch: the four states walked by the hold and back to the first, kept when the map opens again, and the line's words
// for each. Run: node --test src/ui/map-layers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_SHOW } from '../data/map.mjs';
import { WORD_LAYER_STATE, WORD_LAYER_HOLD, WORD_LAYER_HOLD_SHORT } from '../data/map-words.mjs';
import { ACT_BACK } from '../data/codes.mjs';
import { game_new, game_set_out, game_set_cell } from '../state/game.mjs';
import { map_layers, map_hold, map_layers_forms, map_layers_join } from './map-layers.mjs';
import { map_open, map_key, map_ask } from './map.mjs';

const STATUS = { start_signs: null };   // the status record's marks of the start map: none

test('the state starts at All marks and the hold walks the four states and returns to the first', () => {
  assert.equal(map_layers(), MAP_SHOW[0]);
  for (let i = 1; i < MAP_SHOW.length; i++) {
    map_hold();
    assert.equal(map_layers(), MAP_SHOW[i], 'hold ' + i);
  }
  map_hold();
  assert.equal(map_layers(), MAP_SHOW[0], 'back to All marks');
});

test('MAP_SHOW is All marks, Mibis, Finds, Trail, Land only', () => {
  assert.deepEqual(MAP_SHOW, [3, 1, 2, 4, 0]);
});

test('opening the map keeps the state he left; the draw is asked the same bits', () => {
  const game = game_new();
  game_set_out(game, 168, 2);
  game_set_cell(game, 168, -1);
  map_hold();
  map_open(game);
  assert.equal(map_layers(), MAP_SHOW[1]);
  assert.equal(map_ask(game, 0, STATUS).layers, MAP_SHOW[1]);
  map_key(game, ACT_BACK);
  map_open(game);
  assert.equal(map_ask(game, 0, STATUS).layers, MAP_SHOW[1], 'closed and opened again');
  map_key(game, ACT_BACK);
});

test('the menu\'s line: the state, what Call does, the key, longest first; without a Call word the key follows the state', () => {
  const name = WORD_LAYER_STATE[1];
  assert.deepEqual(map_layers_forms('Call · whole land'), [
    name + ' · Call · whole land · ' + WORD_LAYER_HOLD, name + ' · Call · whole land · ' + WORD_LAYER_HOLD_SHORT,
    name + ' · ' + WORD_LAYER_HOLD, name,
  ]);
  assert.deepEqual(map_layers_forms(''), [name + ' · ' + WORD_LAYER_HOLD, name + ' · ' + WORD_LAYER_HOLD_SHORT, name]);
});

test('the start map and the reach view keep their own words first and add the state after each', () => {
  const name = WORD_LAYER_STATE[1];
  assert.deepEqual(map_layers_join(['meadow', 'fog']), [
    'meadow · ' + name + ' · ' + WORD_LAYER_HOLD, 'meadow · ' + name + ' · ' + WORD_LAYER_HOLD_SHORT, 'meadow · ' + name,
    'fog · ' + name + ' · ' + WORD_LAYER_HOLD, 'fog · ' + name + ' · ' + WORD_LAYER_HOLD_SHORT, 'fog · ' + name,
    'meadow', 'fog',
  ]);
});

test('words the line must keep are tried bare right after their own tails, before the shorter forms', () => {
  const forms = map_layers_join(['meadow · no warm stone here today', 'no warm stone here today', 'meadow'], 'no warm stone here today');
  const bare = forms.indexOf('no warm stone here today');
  assert.ok(forms.indexOf('meadow · no warm stone here today') < bare);
  assert.ok(bare < forms.indexOf('meadow · ' + map_layers_forms('')[2]));
  assert.equal(forms.filter((form) => form === 'meadow').length, 1);
});
