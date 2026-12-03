// Unit tests of the fruit teaching line: when it is due. Run: node --test src/rules/teach.test.mjs
// The line is the reference's loikaTeach :989: a named Loika in sight with ease below gone, the first walk, no fruit in hand, `teach:eats` not spent; no pod in the Case (:905-909).
import test from 'node:test';
import assert from 'node:assert/strict';
import { teach_fruit_due } from './teach.mjs';
import { game_new, game_set_pos, game_set_facing, game_here, game_set_carry } from '../state/game.mjs';
import { night_met_add } from '../state/night.mjs';
import { dock_known_add, dock_mibi_add } from '../state/dock.mjs';
import { once_spend } from '../state/once.mjs';
import { ONCE_TEACH_EATS, ONCE_FRUIT } from '../data/once.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';
import { game_cr_token } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself

function setup() {
  const g = game_new();
  g.phase = PHASE_PLACE;
  g.slot = 0;
  game_set_pos(g, 10, 10);
  game_set_facing(g, DIR_RIGHT);
  game_cr_token(g, 0, cr_spec({ id: 1, x: 12, y: 10, face: 0 }));
  night_met_add(g.night, 1, 1);
  return g;
}

test('due on a first walk for a named Loika in sight, nothing in the hand and the flag not spent', () => {
  assert.equal(teach_fruit_due(setup(), 1), 1);
});

test('due whether or not the Station has identified her kind: that is not what the line asks', () => {
  const g = setup();
  dock_known_add(g.dock, LOIKA_KIND);
  assert.equal(teach_fruit_due(g, 1), 1);
});

test('not due once the flag is spent, and no other flag spends it', () => {
  const g = setup();
  once_spend(g.once, ONCE_FRUIT);
  assert.equal(teach_fruit_due(g, 1), 1, 'the fruit sign is another flag');
  once_spend(g.once, ONCE_TEACH_EATS);
  assert.equal(teach_fruit_due(g, 1), 0);
});

test('not due once a pod is home: a mibi, or a pod the Station gave back', () => {
  const mibi = setup();
  dock_mibi_add(mibi.dock, 5, LOIKA_KIND);
  assert.equal(teach_fruit_due(mibi, 1), 0);
  const back = setup();
  back.dock.ret_seen = 1;
  assert.equal(teach_fruit_due(back, 1), 0);
  const waiting = setup();
  waiting.dock.pend_n = 1;
  assert.equal(teach_fruit_due(waiting, 1), 0);
});

test('not due with no Loika named in sight, fruit in the hand or a pod in the Case', () => {
  assert.equal(teach_fruit_due(setup(), -1), 0);
  const g = setup();
  game_set_carry(g, 1);
  assert.equal(teach_fruit_due(g, 1), 0);
  const p = setup();
  p.hold.pod_n = 1;
  assert.equal(teach_fruit_due(p, 1), 0);
});

test('not due on the reach view, where he stands in no place', () => {
  const g = setup();
  g.slot = -1;
  assert.equal(teach_fruit_due(g, -1), 0);
});

test('not due once she has bolted', () => {
  const g = setup();
  game_here(g).cr_ease[0] = 3;
  assert.equal(teach_fruit_due(g, 1), 0);
});
