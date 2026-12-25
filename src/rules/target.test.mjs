// Unit tests of rules/target.mjs: the check button sets the target on a place and clears it on the same place, his own place is no target,
// a step on the reach view into the target's place clears it and a step elsewhere leaves it, and the end of an expedition clears it.
// Run: node --test src/rules/target.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { target_toggle, target_toggle_who, target_arrive, target_clear, target_way_back, target_follow_arrive } from './target.mjs';
import { haunt_follow_put } from '../state/haunt.mjs';
import { her_seen_put } from '../state/her.mjs';
import { map_step, map_reveal_square } from './map.mjs';
import { game_new, game_set_cell, game_set_phase, game_set_out, game_map_been } from '../state/game.mjs';
import { json, start_world, start_game } from '../../parity/start.mjs';
import { PHASE_MAP } from '../data/expedition.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';
import { once_has } from '../state/once.mjs';
import { once_met } from '../data/once-met.mjs';
import { TILE_WAY, TILE_TARGET } from '../data/probe-tiles.mjs';

const REPLAY = new URL('../../parity/replays/expedition-s1-c196-map.json', import.meta.url).pathname;

test('the check button makes a place the target, and the same place again clears it', () => {
  const game = game_new();
  game_set_cell(game, 100, -1);
  assert.equal(game.target, -1, 'a new game has none');
  target_toggle(game, 130);
  assert.equal(game.target, 130);
  target_toggle(game, 131);
  assert.equal(game.target, 131, 'another place takes it over');
  target_toggle(game, 131);
  assert.equal(game.target, -1);
});

test('the place he is in is not a target, and the check button on it clears the target he has', () => {
  const game = game_new();
  game_set_cell(game, 100, -1);
  target_toggle(game, 100);
  assert.equal(game.target, -1);
  target_toggle(game, 130);
  target_toggle(game, 100);
  assert.equal(game.target, -1);
});

test('arriving in the target clears it, arriving elsewhere does not', () => {
  const game = game_new();
  game_set_cell(game, 100, -1);
  target_toggle(game, 130);
  game_set_cell(game, 101, -1);
  target_arrive(game);
  assert.equal(game.target, 130);
  game_set_cell(game, 130, -1);
  target_arrive(game);
  assert.equal(game.target, -1);
});

test('a step on the reach view into the target clears it; a step elsewhere leaves it', () => {
  const doc = json(REPLAY);
  const world = start_world(doc.chain);
  const game = start_game(doc);
  game_set_out(game, doc.start, 2);
  game_set_cell(game, doc.start, game.slot);
  game_set_phase(game, PHASE_MAP);
  map_reveal_square(game, doc.start, 1);
  game_map_been(game, doc.start);
  target_toggle(game, doc.start + 3);
  map_step(game, world, DIR_RIGHT);
  assert.equal(game.cell, doc.start + 1);
  assert.equal(game.target, doc.start + 3, 'a place short of it');
  game_set_cell(game, doc.start, game.slot);
  target_toggle(game, doc.start + 1);
  assert.equal(game.target, doc.start + 1, 'one place over, the target is changed');
  map_step(game, world, DIR_RIGHT);
  assert.equal(game.cell, doc.start + 1);
  assert.equal(game.target, -1, 'in it');
});

test('the check button on a Loika makes her the target, and again clears it; the place she was seen in, his own, is none', () => {
  const game = game_new();
  game_set_cell(game, 100, -1);
  her_seen_put(game.her, 5, 130, 1, 0);
  her_seen_put(game.her, 6, 100, 1, 0);
  target_toggle_who(game, 5);
  assert.deepEqual([game.target, game.target_who], [-1, 5]);
  target_toggle_who(game, 5);
  assert.equal(game.target_who, -1);
  target_toggle_who(game, 6);
  assert.equal(game.target_who, -1, 'seen in his own place');
  target_toggle_who(game, 5);
  target_toggle(game, 131);
  assert.deepEqual([game.target, game.target_who], [131, -1], 'a place takes the Loika off');
});

test('arriving in the place she was last seen in clears the Loika target', () => {
  const game = game_new();
  game_set_cell(game, 100, -1);
  her_seen_put(game.her, 5, 130, 1, 0);
  target_toggle_who(game, 5);
  game_set_cell(game, 101, -1);
  target_arrive(game);
  assert.equal(game.target_who, 5);
  game_set_cell(game, 130, -1);
  target_arrive(game);
  assert.equal(game.target_who, -1);
});

test('the end of an expedition clears the target', () => {
  const game = game_new();
  game_set_cell(game, 100, -1);
  target_toggle(game, 130);
  target_clear(game);
  assert.equal(game.target, -1);
});

test('way back makes the flag the target, again clears it, and does nothing at the flag', () => {
  const game = game_new();
  game_set_cell(game, 100, -1);
  game.start_cell = 60;
  target_way_back(game);
  assert.equal(game.target, 60);
  target_way_back(game);
  assert.equal(game.target, -1);
  game_set_cell(game, 60, -1);
  target_way_back(game);
  assert.equal(game.target, -1, 'at the flag it is no target');
});

test('the trail to a haunt clears when he comes to it, when he leaves the place and at the end of the expedition', () => {
  const game = game_new();
  game_set_cell(game, 100, -1);
  haunt_follow_put(game.haunt, 9, 5);
  game.x = 2;
  game.y = 2;
  target_follow_arrive(game);
  assert.equal(game.haunt.follow_x, 9, 'far from it, the trail stays');
  game.x = 8;
  game.y = 4;
  target_follow_arrive(game);
  assert.equal(game.haunt.follow_x, -1, 'a tile from it, the trail is gone');
  haunt_follow_put(game.haunt, 9, 5);
  target_arrive(game);
  assert.equal(game.haunt.follow_x, -1, 'leaving the place ends it');
  haunt_follow_put(game.haunt, 9, 5);
  target_clear(game);
  assert.equal(game.haunt.follow_x, -1, 'the end starts the next walk without it');
});

test('the first target joins the Probe\'s signs with its corner marks and its way', () => {
  const game = game_new();
  game_set_cell(game, 100, -1);
  assert.equal(once_has(game.once, once_met(TILE_TARGET)) + once_has(game.once, once_met(TILE_WAY)), 0);
  target_toggle(game, 130);
  assert.equal(once_has(game.once, once_met(TILE_TARGET)), 1);
  assert.equal(once_has(game.once, once_met(TILE_WAY)), 1);
});
