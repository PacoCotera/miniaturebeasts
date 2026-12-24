// Unit tests of the step a wild creature takes (rules/cr-step.mjs): the tile it may stand on, and the greedy step toward a tile.
// Run: node --test src/rules/cr-step.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { TILE_KEY } from '../data/creatures.mjs';
import { cr_can_stand, cr_manhattan, cr_step_toward } from './cr-step.mjs';
import { game_set_phase } from '../state/game.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { scene, wild } from './wild-scene.test.mjs';

const UNTUVA = 2;

test('the walking distance is the sum of the two differences', () => {
  assert.equal(cr_manhattan(1, 2, 4, 6), 7);
  assert.equal(cr_manhattan(4, 6, 1, 2), 7);
});

test('a creature stands on open ground, not outside the place, not on him and not on another creature', () => {
  const s = scene(10, 5);
  const i = wild(s, { id: 40, sp: UNTUVA, x: 5, y: 2 });
  wild(s, { id: 41, sp: UNTUVA, x: 6, y: 2 });
  assert.equal(cr_can_stand(s.g, s.lv, i, 5, 3), 1);
  assert.equal(cr_can_stand(s.g, s.lv, i, 10, 2), 0, 'outside the place');
  assert.equal(cr_can_stand(s.g, s.lv, i, -1, 2), 0, 'outside the place');
  assert.equal(cr_can_stand(s.g, s.lv, i, s.g.x, s.g.y), 0, 'his tile');
  assert.equal(cr_can_stand(s.g, s.lv, i, 6, 2), 0, 'another creature\'s tile');
});

test('a creature does not stand on the partner\'s tile, at his heel or staying; with none it is free', () => {
  const s = scene(10, 5);
  const i = wild(s, { id: 40, sp: UNTUVA, x: 5, y: 2 });
  assert.equal(cr_can_stand(s.g, s.lv, i, 5, 3), 1, 'no partner');
  game_set_phase(s.g, PHASE_PLACE);
  s.g.partner = 0;
  s.pl.pt_x = 5;
  s.pl.pt_y = 3;
  assert.equal(cr_can_stand(s.g, s.lv, i, 5, 3), 0, 'her tile');
  assert.equal(cr_can_stand(s.g, s.lv, i, 4, 3), 1, 'the tile beside her');
});

test('a step toward a tile is one tile nearer to it', () => {
  const s = scene(10, 5);
  const i = wild(s, { id: 40, sp: UNTUVA, x: 8, y: 2 });
  cr_step_toward(s.g, s.lv, i, 2 * TILE_KEY + 2, 0);
  assert.equal(cr_manhattan(s.pl.cr_x[i], s.pl.cr_y[i], 2, 2), 5);
});
