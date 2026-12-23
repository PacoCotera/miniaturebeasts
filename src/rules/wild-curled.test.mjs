// Unit tests of when a wild Loika is drawn curled (wild_curled in rules/creatures.mjs): asleep at her bed with her ease at 0, and no other kind.
// Run: node --test src/rules/wild-curled.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { wild_curled } from './creatures.mjs';
import { game_new, game_set_pos, game_set_cell, game_light_spend } from '../state/game.mjs';
import { night_met_add, night_sleep_set } from '../state/night.mjs';
import { SLOT_BED, SLOT_N, NO_SITE, TILE_KEY, RT_DUSK, RT_NIGHT, ST_IDLE, ST_ALERT } from '../data/creatures.mjs';
import { EASE_UP } from '../data/ease.mjs';
import { DAY_PLAYED } from '../data/habit.mjs';
import { SP_LOIKA, SP_AZKON, SP_UNTUVA, SP_TUIKIS, SP_RUPAR } from '../data/species.mjs';
import { game_cr_add, game_cr_haunts } from '../state/creature.mjs';
import { game_cr_go, game_cr_state } from '../state/creature-turn.mjs';
import { game_cr_ease_set } from '../state/creature-routine.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';

const ID = 8;
const DUSK_SPENT = 500;

// A named creature of kind sp at her bed (5, 5) at dusk, her sleep played today, the explorer far off.
function sleeper(sp) {
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_set_pos(g, 9, 5);
  game_light_spend(g, DUSK_SPENT);
  const i = game_cr_add(g, cr_spec({ id: ID, x: 5, y: 5, sp, wary: 50, drive: 60 }));
  for (let s = 0; s < SLOT_N; s++) game_cr_haunts(g, i, s, s === SLOT_BED ? 0 : NO_SITE);
  game_cr_go(g, i, RT_DUSK, 5 * TILE_KEY + 5);
  night_met_add(g.night, ID, 1);
  night_sleep_set(g.night, ID, DAY_PLAYED);
  return { g, i };
}

test('a Loika asleep at her bed is curled, with her ears up (ease 1) she is not', () => {
  const s = sleeper(SP_LOIKA);
  assert.equal(wild_curled(s.g, s.i), 1);
  game_cr_ease_set(s.g, s.i, EASE_UP, 0);
  assert.equal(wild_curled(s.g, s.i), 0);
});

test('an Untuva asleep at her bed is curled, as a Loika is', () => {
  const s = sleeper(SP_UNTUVA);
  assert.equal(wild_curled(s.g, s.i), 1);
  game_cr_ease_set(s.g, s.i, EASE_UP, 0);
  assert.equal(wild_curled(s.g, s.i), 0);
});
test('an Azkon asleep at her bed is curled, as a Loika is', () => {
  const s = sleeper(SP_AZKON);
  assert.equal(wild_curled(s.g, s.i), 1);
  game_cr_ease_set(s.g, s.i, EASE_UP, 0);
  assert.equal(wild_curled(s.g, s.i), 0);
});


test('a Tuikis asleep at her bed is curled, as a Loika is', () => {
  const s = sleeper(SP_TUIKIS);
  assert.equal(wild_curled(s.g, s.i), 1);
  game_cr_ease_set(s.g, s.i, EASE_UP, 0);
  assert.equal(wild_curled(s.g, s.i), 0);
});

test('a Rupar asleep at her bed is curled, as a Loika is', () => {
  const s = sleeper(SP_RUPAR);
  assert.equal(wild_curled(s.g, s.i), 1);
  game_cr_ease_set(s.g, s.i, EASE_UP, 0);
  assert.equal(wild_curled(s.g, s.i), 0);
});

test('a Loika whose sleep is not recorded is not curled, and a kind with no curled frames never is', () => {
  const awake = sleeper(SP_LOIKA);
  awake.g.night.sleep[ID] = 0;
  assert.equal(wild_curled(awake.g, awake.i), 0);
  const other = sleeper(3);
  assert.equal(wild_curled(other.g, other.i), 0);
});

test('at night a wild Loika or Untuva idle where she stands is curled with no bed; by day, alert or stirred she is not', () => {
  for (const sp of [SP_LOIKA, SP_UNTUVA]) {
    const g = game_new();
    game_set_cell(g, 40, 40);
    game_set_pos(g, 9, 5);
    const i = game_cr_add(g, cr_spec({ id: 3, x: 5, y: 5, sp }));
    assert.equal(wild_curled(g, i), 0, 'by day');
    game_light_spend(g, 560);
    assert.equal(wild_curled(g, i), 1, 'at night');
    game_cr_state(g, i, ST_ALERT, 0);
    assert.equal(wild_curled(g, i), 0, 'alert');
    game_cr_state(g, i, ST_IDLE, 0);
    game_cr_ease_set(g, i, EASE_UP, 0);
    assert.equal(wild_curled(g, i), 0, 'stirred');
  }
});

test('at night a Loika on her way to her bed walks awake, and is curled once she is there', () => {
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_set_pos(g, 9, 5);
  const i = game_cr_add(g, cr_spec({ id: 3, x: 5, y: 5, sp: SP_LOIKA }));
  game_light_spend(g, 560);
  game_cr_go(g, i, RT_NIGHT, 5 * TILE_KEY + 9);
  assert.equal(wild_curled(g, i), 0, 'on her way');
  game_cr_go(g, i, RT_NIGHT, 5 * TILE_KEY + 5);
  assert.equal(wild_curled(g, i), 1, 'at her bed');
});
