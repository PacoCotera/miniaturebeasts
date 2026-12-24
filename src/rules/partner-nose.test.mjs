// Unit tests of the Untuva's nose (rules/partner-nose.mjs): she smells a buried pod within her reach, goes to it, waits, comes to heel
// when it is dug up or when he says come, and never goes back to a pod already shown. Made-up open places.
// Run: node --test src/rules/partner-nose.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { partner_pick, partner_arrive, partner_come } from './partner.mjs';
import { walk_press } from './walk.mjs';
import { finds_action, finds_confirm } from './finds.mjs';
import { game_new, game_set_pos, game_set_cell, game_set_phase, game_set_facing, game_here } from '../state/game.mjs';
import { dock_mibi_add, dock_mibi_set, dock_carry_add } from '../state/dock.mjs';
import { podw_put, podw_set_buried } from '../state/hold.mjs';
import { partner_heel, partner_nosing } from '../state/partner-lights.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { sites_new } from '../state/sites.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_RIGHT, DIR_LEFT, DIR_UP, DIR_DOWN } from '../data/walk.mjs';
import { CHECK_DIG_POD, MSG_SIGN_NOSE_HERE, MSG_SIGN_NOSE_NEAR } from '../data/codes.mjs';
import { SP_LOIKA, SP_UNTUVA } from '../data/species.mjs';
import { PARTNER_NOSE } from '../data/partner.mjs';

const NOW = 5000;
const says = { born: 0, grow_at: NOW - 1, since: 0, since_floor: 0, bonded: 0, name: new Uint8Array(16), name_at: 0 };

function setup(kind) {
  const game = game_new();
  dock_mibi_add(game.dock, 1, kind, 0);
  dock_mibi_set(game.dock, 0, says);
  dock_carry_add(game.dock, 1);
  const lv = level_make(place_hand(10, 6), Uint8Array.from([0, 1]));
  lv.veilable.fill(1);
  lv.cw = { sites: sites_new(), seed: 7, prop_n: 0, prop_x: [], prop_y: [], prop_fam: [] };
  partner_pick(game, NOW);
  game_set_cell(game, 40, 40);
  game_set_phase(game, PHASE_PLACE);
  game_set_pos(game, 1, 2);
  partner_arrive(game, 1, 2);
  return [game, lv];
}

function bury(game, x, y) {
  const pods = game_here(game).pod;
  podw_put(pods, x, y, 0, 0);
  podw_set_buried(pods, pods.count - 1, 1, 1);
  return pods.count - 1;
}

test('an Untuva at his heel smells a buried pod within 3 tiles, shows it, and walks to its tile one tile for a step', () => {
  const [game, lv] = setup(SP_UNTUVA);
  const at = bury(game, 5, 2);
  walk_press(game, lv, DIR_RIGHT);   // he is on 2; she on 1: the pod is 4 tiles from her: out of reach
  assert.equal(game_here(game).pod.hid[at], 1);
  walk_press(game, lv, DIR_RIGHT);   // he is on 3; she on 2: 3 tiles
  const place = game_here(game);
  assert.equal(place.pod.hid[at], 0, 'shown as a Call shows it');
  assert.equal(place.pod.out[at], 1);
  assert.equal(partner_nosing(game), 1);
  assert.equal(partner_heel(game), 0, 'no help, no extra tile while she waits');
  assert.equal(game.note_kind[game.note_n - 1], MSG_SIGN_NOSE_NEAR, 'he is two tiles from the pod: "close by"');
  const at_him = () => place.pt_x === game.x && place.pt_y === game.y;
  const [from_x, from_y] = [place.pt_x, place.pt_y];
  walk_press(game, lv, DIR_RIGHT);
  assert.equal(Math.abs(place.pt_x - from_x) + Math.abs(place.pt_y - from_y), 1, 'she goes one tile for each step of his');
  assert.equal(at_him(), false);
  for (const dir of [DIR_UP, DIR_UP, DIR_DOWN, DIR_DOWN, DIR_UP, DIR_UP]) walk_press(game, lv, dir);   // he paces up and down; she walks on
  assert.deepEqual([place.pt_x, place.pt_y], [5, 2], `she is on the pod and waits there (${game.x},${game.y})`);
  assert.equal(game.spent, 9, 'only his steps cost a light');
});

test('a pod farther off than the nose, an unburied one and a shown one are not smelled; a Loika has no nose', () => {
  const [game, lv] = setup(SP_UNTUVA);
  const far = bury(game, 9, 5);
  const plain = bury(game, 2, 2);
  game_here(game).pod.bur[plain] = 0;
  const shown = bury(game, 1, 3);
  game_here(game).pod.hid[shown] = 0;
  walk_press(game, lv, DIR_RIGHT);
  assert.equal(game_here(game).pod.hid[far], 1);
  assert.equal(game_here(game).pod.hid[plain], 1);
  assert.equal(partner_nosing(game), 0);
  const [loika, lv2] = setup(SP_LOIKA);
  const pod = bury(loika, 3, 2);
  walk_press(loika, lv2, DIR_RIGHT);
  assert.equal(game_here(loika).pod.hid[pod], 1);
});

test('the check button digs the pod she waits on, and she is at his heel again; the line is "close by" when he is farther off', () => {
  const [game, lv] = setup(SP_UNTUVA);
  bury(game, 4, 2);
  walk_press(game, lv, DIR_LEFT);   // refused at the edge: nothing smelled yet
  game_set_pos(game, 1, 1);
  walk_press(game, lv, DIR_RIGHT);
  assert.equal(game.note_kind[game.note_n - 1], MSG_SIGN_NOSE_NEAR, 'he is two tiles from the pod');
  while (game_here(game).pt_x !== 4) walk_press(game, lv, DIR_RIGHT);
  const place = game_here(game);
  game_set_pos(game, 3, 2);
  game_set_facing(game, DIR_RIGHT);
  assert.equal(finds_action(game, lv), CHECK_DIG_POD, 'she is on it and the pod is still the thing to dig');
  finds_confirm(game, lv);
  assert.equal(place.pod.count, 0);
  assert.deepEqual([partner_heel(game), partner_nosing(game)], [1, 0]);
});

test('"come" before the dig: she is at his heel and does not go back to the pod, which stays shown', () => {
  const [game, lv] = setup(SP_UNTUVA);
  const at = bury(game, 3, 2);
  walk_press(game, lv, DIR_RIGHT);
  assert.equal(partner_nosing(game), 1);
  partner_come(game);
  assert.equal(game_here(game).pod.hid[at], 0);
  walk_press(game, lv, DIR_RIGHT);
  walk_press(game, lv, DIR_RIGHT);
  assert.deepEqual([partner_heel(game), partner_nosing(game)], [1, 0]);
});

test('a cliff between: she stops on the nearest tile and the pod still shows', () => {
  const [game, lv] = setup(SP_UNTUVA);
  const at = bury(game, 5, 2);
  for (let row = 0; row < 6; row++) lv.line[row * 10 + 4] = 1;   // a wall across the place at column 4
  const place = game_here(game);
  for (let i = 0; i < 4; i++) walk_press(game, lv, i % 2 === 0 ? DIR_RIGHT : DIR_LEFT);
  assert.equal(place.pod.hid[at], 0);
  assert.equal(place.pt_stay, PARTNER_NOSE);
  assert.equal(place.pt_x, 3, 'on the nearest tile this side of the wall');
});
