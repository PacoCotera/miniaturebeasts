// The watch view stays shut for a Tuikis whose glow plays: ✓ keeps still on her and notes it in the field (main-watch.mjs opens it for
// a kind that keeps a routine only).
// Run: node --test src/main-watch-glow.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { watch_or_press } from './main-watch.mjs';
import { watch_is_open } from './ui/watch.mjs';
import { game_new, game_set_pos, game_set_phase, game_set_cell, game_set_facing } from './state/game.mjs';
import { night_met_add, night_rec } from './state/night.mjs';
import { game_cr_add } from './state/creature.mjs';
import { game_cr_hab_start } from './state/creature-routine.mjs';
import { sites_new } from './state/sites.mjs';
import { cr_spec } from './state/creature-fixture.mjs';
import { place_hand } from './store/place-hand.test.mjs';
import { level_make } from './store/level.mjs';
import { ACT_CONFIRM } from './data/codes.mjs';
import { MAP_W, MAP_CELLS, PHASE_PLACE } from './data/expedition.mjs';
import { HAB_GLOW } from './data/habit.mjs';
import { SP_TUIKIS } from './data/species.mjs';
import { DIR_RIGHT } from './data/walk.mjs';

const ID = 8;

test('✓ on a Tuikis at her glow notes it in the field and opens no watch view', () => {
  const g = game_new();
  game_set_cell(g, 3 * MAP_W + 8, 0);
  game_set_pos(g, 8, 5);
  game_set_facing(g, DIR_RIGHT);
  const i = game_cr_add(g, cr_spec({ id: ID, sp: SP_TUIKIS, x: 10, y: 5 }));
  night_met_add(g.night, ID, (SP_TUIKIS << 8) | 1);
  game_cr_hab_start(g, i, HAB_GLOW, 0, 2);
  game_set_phase(g, PHASE_PLACE);
  const lv = level_make(place_hand(20, 16), Uint8Array.from([0, 1]));
  lv.veilable.fill(0);
  lv.cw = {
    seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(20 * 16),
    scratch: new Int16Array(20 * 16), loika_n: 0, loika_id: new Int16Array(12),
  };
  watch_or_press(g, { lv: [lv], realm: { land: new Uint8Array(MAP_CELLS) } }, ACT_CONFIRM);
  assert.equal(watch_is_open(), 0);
  assert.notEqual(night_rec(g.night, ID, HAB_GLOW), 0, 'the press noted her glow');
});
