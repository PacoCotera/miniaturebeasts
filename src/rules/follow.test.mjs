// Unit tests of rules/follow.mjs where the follow is made: whoever he faces after an action is the one the goal follows, if she is named
// (the reference's followFront). The rest of the follow is in status-last.test.mjs. Run: node --test src/rules/follow.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { follow_front } from './follow.mjs';
import { game_new, game_set_pos, game_set_facing } from '../state/game.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { night_met_add } from '../state/night.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';

const lv = level_make(place_hand(20, 20), Uint8Array.from([0, 1]));

function facing(id, named) {
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_RIGHT);
  game_cr_add(g, cr_spec({ id, x: 5, y: 4, drive: 100 }));
  if (named) night_met_add(g.night, id, 1);
  return g;
}

test('facing a named Loika makes her the one the goal follows', () => {
  const g = facing(41, true);
  night_met_add(g.night, 40, 2);
  follow_front(g, lv);
  assert.equal(g.her.follow, 41);
});

test('facing a Loika not named, or nobody, changes nothing', () => {
  const g = facing(41, false);
  follow_front(g, lv);
  assert.equal(g.her.follow, -1);
  game_set_facing(g, 0);
  follow_front(g, lv);
  assert.equal(g.her.follow, -1);
});
