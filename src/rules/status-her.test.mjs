// Unit test of the amber corners on a creature's tile (status_fill with the check button about a creature: rules/check-her.mjs).
// Run: node --test src/rules/status-her.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { status_new, status_fill } from './status.mjs';
import { game_new, game_here, game_set_pos, game_set_cell, game_set_facing, game_set_phase } from '../state/game.mjs';
import { night_met_add } from '../state/night.mjs';
import { fruit_add } from '../state/fruit.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { sites_new } from '../state/sites.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { MAP_W, PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_UP, DIR_RIGHT } from '../data/walk.mjs';
import { CHECK_KEEP, CHECK_PICK } from '../data/codes.mjs';
import { check_label_slot } from './check-her.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';

// Loika 8 stands in front of the explorer, named and known, in a place where nothing is veiled.
function scene() {
  const game = game_new();
  game_set_cell(game, 3 * MAP_W + 8, 0);
  game_set_pos(game, 5, 6);
  game_set_facing(game, DIR_UP);
  game_cr_add(game, cr_spec({ id: 8, x: 5, y: 5, wary: 50, drive: 60 }));
  night_met_add(game.night, 8, 1);
  dock_known_add(game.dock, game_here(game).cr_sp[0]);
  const lv = level_make(place_hand(20, 16), Uint8Array.from([0, 1]));
  lv.veilable.fill(0);
  lv.cw = {
    seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(20 * 16),
    scratch: new Int16Array(20 * 16), loika_n: 0, loika_id: new Int16Array(12),
  };
  return { game, lv, out: status_new() };
}

test('keeping still on the Loika in front: the amber corners stand on her tile and the status carries her id', () => {
  const { game, lv, out } = scene();
  status_fill(out, game, lv);
  assert.equal(out.check, CHECK_KEEP);
  assert.equal(check_label_slot(), 0, 'slot after status_fill');
  assert.deepEqual([out.mark_x, out.mark_y], [5, 5]);
  assert.equal(out.check_a, 8);
});

test('a fruit in front takes the corners off her: once she is far, the name is the nearer one\'s, not still hers', () => {
  const { game, lv, out } = scene();
  game_set_phase(game, PHASE_PLACE);
  status_fill(out, game, lv);
  assert.equal(out.tag, 8);
  const place = game_here(game);
  place.cr_x[0] = 12;
  game_cr_add(game, cr_spec({ id: 9, x: 8, y: 5, wary: 50, drive: 60 }));
  night_met_add(game.night, 9, 2);
  fruit_add(place.fruit, 6, 6, 1);
  game_set_facing(game, DIR_RIGHT);
  status_fill(out, game, lv);
  assert.equal(out.check, CHECK_PICK);
  assert.equal(out.tag, 9);
});
