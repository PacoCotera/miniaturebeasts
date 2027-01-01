// The check button on the open map (main-keys.mjs screen_press): it makes the place under the map's cursor the target, and again clears it;
// the pad and back are still the map screen's. Run: node --test src/main-keys-map.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { screen_press } from './main-keys.mjs';
import { map_open, map_open_on, map_cursor, map_finding, map_size } from './ui/map.mjs';
import { map_hold } from './ui/map-layers.mjs';
import { MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAP_SHOW } from './data/map.mjs';
import { PHASE_PLACE } from './data/expedition.mjs';
import { PHASE_SEALED, MENU_WAIT_NONE } from './data/end.mjs';
import { her_seen_put } from './state/her.mjs';
import { screens_fixture } from './ui/screens-fixture.mjs';
import { walked_row, FIRST } from './state/map-world-fixture.test.mjs';
import { ACT_CONFIRM, ACT_RIGHT, ACT_LEFT, ACT_CALL, ACT_BACK, MSG_NONE, MSG_EASE_SAY, MSG_BLOCK_STONE } from './data/codes.mjs';
import { game_new, game_set_out, game_set_cell, game_set_phase, game_set_msg, game_set_target_who } from './state/game.mjs';
import { MAPFILE_CELLS_W } from './data/mapfile.mjs';
import { haunt_put } from './state/haunt.mjs';
import { HINT_SHORE } from './data/diet.mjs';
import { haunt_card_is_open, haunt_card_key } from './ui/haunt-card.mjs';
import { menu_is_open, menu_wait_set } from './ui/menu.mjs';

// The Mibis layer (the second state of Call's hold), then back to All marks after the test, whatever it did.
function in_mibis_layer(body) {
  map_hold();
  try { body(); } finally { for (let i = 0; i < MAP_SHOW.length - 1; i++) map_hold(); }
}

test('in the Mibis layer the pad goes from one named Loika to the next, and the check button makes her the target', () => {
  screens_fixture();
  const game = game_new();
  const here = 10 * MAPFILE_CELLS_W + 8;
  game_set_out(game, here, 2);
  game_set_cell(game, here, -1);
  game.days = 4;
  her_seen_put(game.her, 31, here + 1, 4, 0);                       // today, one place east
  her_seen_put(game.her, 32, here - MAPFILE_CELLS_W * 2, 1, 0);       // an earlier day, two places north
  her_seen_put(game.her, 33, here + 9, 1, 0);                       // an earlier day, past the reach
  in_mibis_layer(() => {
    map_open(game);
    screen_press(game, null, null, ACT_RIGHT);
    assert.deepEqual([map_finding(), map_cursor()], [31, here + 1], 'today\'s first');
    screen_press(game, null, null, ACT_RIGHT);
    assert.deepEqual([map_finding(), map_cursor()], [32, here - MAPFILE_CELLS_W * 2], 'then the nearest');
    screen_press(game, null, null, ACT_RIGHT);
    assert.equal(map_finding(), 31, 'round, the one past the reach left out at the reach');
    screen_press(game, null, null, ACT_LEFT);
    assert.equal(map_finding(), 32);
    screen_press(game, null, null, ACT_CONFIRM);
    assert.deepEqual([game.target_who, game.target], [32, -1]);
    screen_press(game, null, null, ACT_CONFIRM);
    assert.equal(game.target_who, -1);
    screen_press(game, null, null, ACT_CALL);
    screen_press(game, null, null, ACT_RIGHT);
    assert.equal(map_finding(), 33, 'the whole land lists her');
    screen_press(game, null, null, ACT_BACK);
  });
});

test('with no Loika to go to the pad of the Mibis layer moves from place to place', () => {
  screens_fixture();
  const game = game_new();
  const here = 10 * MAPFILE_CELLS_W + 8;
  game_set_out(game, here, 2);
  game_set_cell(game, here, -1);
  in_mibis_layer(() => {
    map_open(game);
    screen_press(game, null, null, ACT_RIGHT);
    assert.deepEqual([map_finding(), map_cursor()], [-1, here + 1]);
    screen_press(game, null, null, ACT_BACK);
  });
});

test('the map opened on a Loika (Find her) has the cursor on her place and the finder on her', () => {
  screens_fixture();
  const game = game_new();
  const here = 10 * MAPFILE_CELLS_W + 8;
  game_set_out(game, here, 2);
  game_set_cell(game, here, -1);
  game_set_phase(game, PHASE_PLACE);
  her_seen_put(game.her, 31, here + 1, 4, 0);
  her_seen_put(game.her, 33, here + 9, 1, 0);
  map_open_on(game, 31);
  assert.deepEqual([map_finding(), map_cursor(), map_size()], [31, here + 1, MAP_SIZE_REACH]);
  screen_press(game, null, null, ACT_BACK);   // ← is her page again
  screen_press(game, null, null, ACT_BACK);
  map_open_on(game, 33);
  assert.deepEqual([map_finding(), map_cursor(), map_size()], [33, here + 9, MAP_SIZE_WHOLE], 'past the reach: the whole land');
  screen_press(game, null, null, ACT_BACK);
  assert.equal(map_finding(), -1);
  screen_press(game, null, null, ACT_BACK);   // her page shuts
});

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

test('the check button on the Loika who is the target goes there where the card offers it, and clears her where it does not', () => {
  screens_fixture();
  const { game, world } = walked_row();
  her_seen_put(game.her, 31, FIRST, game.days, 0);
  in_mibis_layer(() => {
    map_open(game);
    screen_press(game, world, null, ACT_RIGHT);
    assert.deepEqual([map_finding(), map_cursor()], [31, FIRST]);
    screen_press(game, world, null, ACT_CONFIRM);
    assert.deepEqual([game.target_who, game.cell], [31, FIRST + 3], 'the first press makes her the target');
    screen_press(game, world, null, ACT_CONFIRM);
    assert.deepEqual([game.cell, game.target_who], [FIRST, -1], 'the second goes there, as the card says, and arriving clears her');
    screen_press(game, world, null, ACT_BACK);
  });
  game.been[FIRST + 1] = 0;
  game_set_target_who(game, 31);
  game_set_cell(game, FIRST + 3, -1);
  in_mibis_layer(() => {
    map_open(game);
    screen_press(game, world, null, ACT_RIGHT);
    screen_press(game, world, null, ACT_CONFIRM);
    assert.deepEqual([game.cell, game.target_who], [FIRST + 3, -1], 'where Go there is not offered the press clears her, as before');
    screen_press(game, world, null, ACT_BACK);
  });
});

test('a press on the field with her prints read opens the empty haunt card', () => {
  screens_fixture();
  const game = game_new();
  game_set_phase(game, PHASE_SEALED);   // a sealed expedition takes no pad press: only the card check runs
  haunt_put(game.haunt, 3, 1, HINT_SHORE);
  screen_press(game, null, null, ACT_RIGHT);
  assert.equal(haunt_card_is_open(), 1);
  haunt_card_key(game, ACT_BACK);
});

test('the menu: ← with no Wait clears the field\'s line; after a Wait under it the line it raised (her ease too) stays', () => {
  screens_fixture();
  const game = game_new();
  game_set_out(game, 10 * MAPFILE_CELLS_W + 8, 2);
  game_set_msg(game, MSG_BLOCK_STONE, 0, 0);   // the field's line from before the menu
  screen_press(game, null, null, ACT_BACK);
  assert.equal(menu_is_open(), 1);
  screen_press(game, null, null, ACT_BACK);
  assert.equal(menu_is_open(), 0);
  assert.equal(game.msg_kind, MSG_NONE, 'no Wait: the old line goes as on main');
  screen_press(game, null, null, ACT_BACK);
  menu_wait_set(MENU_WAIT_NONE);   // what a Wait that raised a quiet line does (main-keys.mjs menu_waited): the menu stays open
  game_set_msg(game, MSG_EASE_SAY, 0, 0);
  screen_press(game, null, null, ACT_BACK);
  assert.equal(menu_is_open(), 0);
  assert.equal(game.msg_kind, MSG_EASE_SAY, 'her ease is quiet under a Wait and shows after ←');
});
