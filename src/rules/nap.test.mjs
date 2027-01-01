// Unit tests of the nap as the sleeper's pod (rules/nap.mjs): a named napper is her pod and wakes herself; a record that kept both a meal
// pod and her standing is made one mibi. Run: node --test src/rules/nap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { scene, wild } from './wild-scene.test.mjs';
import { moment_award, moment_nap_start, moment_naps_tick } from './moment.mjs';
import { pod_opens } from './night.mjs';
import { nap_one_mibi } from './nap.mjs';
import { NAP_POD } from '../data/codes.mjs';
import { night_asleep } from './night.mjs';
import { ST_IDLE, NAP_T, MOMENT_ACT_EAT } from '../data/creatures.mjs';
import { IDK_MEAL, HOW_GROUND, GS_NONE, NO_CELL } from '../data/hold.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { hold_pod_put_her, hold_pod_set_id, podw_put, podw_put_her, podw_set_id } from '../state/hold.mjs';

const UNTUVA = 2;
const AZKON = 6;
const RUPAR = 7;

// A creature of kind `sp` in the realm's list, standing in an open place.
function listed(sp = UNTUVA) {
  const play = scene(12, 9);
  const i = wild(play, { id: 40, sp, x: 6, y: 4 });
  play.g.roster.count = 1;
  play.g.roster.id[0] = 40;
  play.g.roster.bold[0] = 80;   // a curious one: she must wake as herself
  return { ...play, i };
}

for (const sp of [UNTUVA, AZKON, RUPAR]) {
test('a named napper is her pod for NAP_T actions, then stands on her tile again and no pod stays (kind ' + sp + ')', () => {
  const play = listed(sp);
  play.g.night.name_no[40] = sp * 256 + 1;
  play.g.night.named[40] = 1;
  moment_award(play.g, play.i, MOMENT_ACT_EAT);
  moment_nap_start(play.g, play.lv, play.i, 0);
  assert.equal(play.pl.cr_n, 0, 'she is no longer standing');
  assert.equal(play.pl.pod.count, 1);
  assert.equal(play.pl.pod.sp[0], sp);
  assert.equal(play.pl.pod.loika[0], 40, 'her own: taken up she is gone from the field');
  assert.equal(play.pl.pod.name[0], sp * 256 + 1);
  assert.equal(play.pl.pod.x[0], 6);
  assert.equal(play.pl.pod.y[0], 4);
  assert.equal(night_asleep(play.g, 40), 1);
  for (let k = 0; k < NAP_T; k++) {
    moment_naps_tick(play.g, play.lv);
    assert.equal(play.pl.pod.count, 1, 'still asleep');
  }
  moment_naps_tick(play.g, play.lv);
  assert.equal(play.pl.pod.count, 0, 'no pod is left behind');
  assert.equal(play.pl.cr_n, 1);
  assert.equal(play.pl.cr_id[0], 40);
  assert.equal(play.pl.cr_st[0], ST_IDLE);
  assert.equal(play.pl.cr_x[0], 6);
  assert.equal(play.pl.cr_bold[0], 80, 'she wakes with her own bold, not 0');
  assert.equal(night_asleep(play.g, 40), 0);
});
}

test('a nap pod formed in his sight is counted (a hold ends there); a napper with no pod is not', () => {
  const play = listed(UNTUVA);
  play.g.night.name_no[40] = UNTUVA * 256 + 1;
  play.g.night.named[40] = 1;
  moment_nap_start(play.g, play.lv, play.i, 0);
  assert.equal(play.pl.pod.count, 1);
  assert.equal(play.g.naps_made, 1);
  const other = listed(UNTUVA);   // no name: she naps standing, no pod forms
  moment_nap_start(other.g, other.lv, other.i, 0);
  assert.equal(other.pl.pod.count, 0);
  assert.equal(other.g.naps_made, 0);
});

test('her meal line says she is a pod (NAP_POD) only when she became one: not for a second napper on a tile that holds a pod', () => {
  const play = listed(UNTUVA);
  const second = wild(play, { id: 41, sp: UNTUVA, x: 6, y: 4 });
  for (const id of [40, 41]) {
    play.g.night.name_no[id] = UNTUVA * 256 + id - 39;
    play.g.night.named[id] = 1;
  }
  moment_nap_start(play.g, play.lv, play.i, 0);
  assert.equal(play.g.note_b[play.g.note_n - 1] & NAP_POD, NAP_POD, 'the first one lies down as a pod');
  moment_nap_start(play.g, play.lv, second - 1, 0);   // the first one left the creatures: the second stands one place earlier
  assert.equal(play.pl.pod.count, 1, 'no second pod on the tile');
  assert.equal(play.g.note_b[play.g.note_n - 1] & NAP_POD, 0, 'her line does not promise a pod');
});

// A record of a game that laid a meal pod beside the napper (the owner's save: Wool and her pod in the case): one mibi, never two.
function meal_id(id) {
  return { sp: UNTUVA, idk: IDK_MEAL, ida: id, idb: 3, cell: NO_CELL, name: 0, gs: GS_NONE };
}

test('a record whose case holds her meal pod while she stands: the pod stays, hers, and she is gone from the field', () => {
  const play = listed();
  hold_pod_put_her(play.g.hold, 0, { ground: 0, how: HOW_GROUND, day: 0, loika: NO_LOIKA, bx: 0, by: 0 });
  hold_pod_set_id(play.g.hold, 0, meal_id(40));
  nap_one_mibi(play.g);
  assert.equal(play.pl.cr_n, 0);
  assert.equal(play.g.hold.pod_n, 1);
  assert.equal(play.g.hold.pod_loika[0], 40);
  assert.equal(night_asleep(play.g, 40), 1);
});

test('a record whose ground holds her meal pod while she stands: the pod is gone and she stays; the case holds no mibi twice', () => {
  const play = listed();
  podw_put(play.pl.pod, 7, 4, play.lv.ground, HOW_GROUND);
  podw_set_id(play.pl.pod, 0, meal_id(40));
  nap_one_mibi(play.g);
  assert.equal(play.pl.pod.count, 0);
  assert.equal(play.pl.cr_n, 1);
});

test('a pod of the night that opens wakes her with her own bold (a curious one of the roster), whatever her kind', () => {
  for (const sp of [UNTUVA, AZKON, RUPAR]) {
    const play = listed(sp);
    play.g.roster.bold[0] = 80;
    play.pl.cr_n = 0;
    podw_put_her(play.pl.pod, 6, 4, { ground: play.lv.ground, how: HOW_GROUND, loika: 40, bx: 6, by: 4 });
    podw_set_id(play.pl.pod, 0, { sp, idk: 0, ida: 0, idb: 0, name: 0, gs: 0 });
    pod_opens(play.g, play.lv, 0, 1);
    assert.equal(play.pl.cr_n, 1);
    assert.equal(play.pl.cr_id[0], 40);
    assert.equal(play.pl.cr_bold[0], 80);
  }
});

test('the load repair leaves a pod of another land alone: a standing creature of the same number in this land stays', () => {
  const play = listed();
  hold_pod_put_her(play.g.hold, 0, { ground: 0, how: HOW_GROUND, day: 0, loika: NO_LOIKA, bx: 0, by: 0 });
  hold_pod_set_id(play.g.hold, 0, meal_id(40));
  play.g.hold.pod_atlas[0] = play.g.trip.atlas + 1;
  nap_one_mibi(play.g);
  assert.equal(play.pl.cr_n, 1, 'she still stands');
  assert.equal(play.g.hold.pod_n, 1);
});
