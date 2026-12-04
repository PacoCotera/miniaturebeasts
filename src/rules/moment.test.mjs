// Unit tests of a creature's moment (rules/moment.mjs): the act that counts once, who may shed, the pod. Kind used: Untuva (row 2).
// Run: node --test src/rules/moment.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { scene, wild } from './wild-scene.test.mjs';
import { moment_award, moment_shed_allowed, moment_shed, moment_finish } from './moment.mjs';
import { ST_IDLE, ST_FULL, MOMENT_ACT_EAT, MOMENT_ACT_SETTLE } from '../data/creatures.mjs';

const UNTUVA = 2;

// An Untuva in the realm's list, standing in the middle of an open place.
function listed() {
  const play = scene(12, 9);
  const i = wild(play, { id: 40, sp: UNTUVA, x: 6, y: 4 });
  play.g.roster.n = 1;
  play.g.roster.id[0] = 40;
  return { ...play, i };
}

test('an act counts as a moment once an expedition, each act on its own', () => {
  const play = listed();
  moment_award(play.g, play.i, MOMENT_ACT_EAT);
  moment_award(play.g, play.i, MOMENT_ACT_EAT);
  assert.equal(play.g.moments, 1);
  moment_award(play.g, play.i, MOMENT_ACT_SETTLE);
  assert.equal(play.g.moments, 2);
  assert.equal(play.g.moment.acts[40], MOMENT_ACT_EAT | MOMENT_ACT_SETTLE);
});

test('a creature that is neither ready nor has done an act does not shed', () => {
  const play = listed();
  assert.equal(moment_shed_allowed(play.g, play.lv, play.i), 0);
});

test('a ready creature may shed, once: not after it did, not when the expedition has no pod left', () => {
  const play = listed();
  play.pl.cr_ready[play.i] = 1;
  assert.equal(moment_shed_allowed(play.g, play.lv, play.i), 1);
  moment_shed(play.g, play.lv, play.i);
  assert.equal(play.pl.piece.tuft_n, 1);
  assert.equal(moment_shed_allowed(play.g, play.lv, play.i), 0);
  play.g.roster.s[0] = 0;
  assert.equal(moment_shed_allowed(play.g, play.lv, play.i), 0, 'the expedition holds one pod');
});

test('a creature the realm does not list does not shed', () => {
  const play = listed();
  play.pl.cr_ready[play.i] = 1;
  play.g.roster.n = 0;
  assert.equal(moment_shed_allowed(play.g, play.lv, play.i), 0);
});

test('a full creature sheds and is idle; any other state is left alone', () => {
  const play = listed();
  play.pl.cr_ready[play.i] = 1;
  assert.equal(moment_finish(play.g, play.lv, play.i), 0);
  play.pl.cr_st[play.i] = ST_FULL;
  assert.equal(moment_finish(play.g, play.lv, play.i), 1);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
  assert.equal(play.pl.piece.tuft_n, 1);
});
