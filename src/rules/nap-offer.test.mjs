// Unit tests of the words' offer on her nap's fourth beat (rules/nap-offer.mjs). Run: node --test src/rules/nap-offer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { scene, wild } from './wild-scene.test.mjs';
import { nap_takes_her, nap_beat_flag } from './nap-offer.mjs';
import { HAB_NAP } from '../data/habit.mjs';
import { BEAT_TAKES_HER, NAP_CURL_BEAT } from '../data/nap.mjs';
import { MSG_HAB_BEAT, MSG_HAB_TELL } from '../data/codes.mjs';
import { DIR_DX } from '../data/walk.mjs';

const UNTUVA = 2;
const EAST = DIR_DX.indexOf(1);

// A named Untuva playing her nap on (6, 4), him beside her on (5, 4) facing her.
function beside() {
  const play = scene(12, 9);
  const i = wild(play, { id: 40, sp: UNTUVA, x: 6, y: 4 });
  play.g.night.name_no[40] = UNTUVA * 256 + 1;
  play.g.night.named[40] = 1;
  play.pl.cr_hab[i] = HAB_NAP;
  play.pl.cr_hab_n[i] = NAP_CURL_BEAT;   // lying down in the beats of her nap
  play.g.x = 5;
  play.g.y = 4;
  play.g.facing = EAST;
  return { ...play, i };
}

test('beside her and facing her, his next press takes her up (a hold ends on her pod, so no note is needed)', () => {
  const play = beside();
  assert.equal(nap_takes_her(play.g, play.i), true);
  assert.equal(nap_beat_flag(play.g, MSG_HAB_BEAT), BEAT_TAKES_HER);
});

test('the words add nothing to a line that is no beat, or when he does not face her', () => {
  const play = beside();
  assert.equal(nap_beat_flag(play.g, MSG_HAB_TELL), 0);
  play.g.facing = (EAST + 1) % DIR_DX.length;
  assert.equal(nap_takes_her(play.g, play.i), false);
  assert.equal(nap_beat_flag(play.g, MSG_HAB_BEAT), 0);
});

test('an unnamed one is no take', () => {
  const play = beside();
  play.g.night.name_no[40] = 0;
  assert.equal(nap_takes_her(play.g, play.i), false);
});

test('facing another creature while she naps beside them is no take, whoever it is', () => {
  const play = beside();
  play.pl.cr_x[play.i] = 7;   // she lies a tile further on
  wild(play, { id: 41, sp: UNTUVA, x: 6, y: 4 });
  play.g.night.name_no[41] = UNTUVA * 256 + 2;
  play.g.night.named[41] = 1;
  assert.equal(nap_takes_her(play.g, play.i), false);
  assert.equal(nap_beat_flag(play.g, MSG_HAB_BEAT), 0);
});
