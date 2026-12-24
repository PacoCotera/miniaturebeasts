// Unit tests of a creature's moment (rules/moment.mjs): the act that counts once, who may shed, the pod. Kind used: Untuva (row 2).
// Run: node --test src/rules/moment.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { scene, wild } from './wild-scene.test.mjs';
import {
  moment_award, moment_taken, moment_shed_allowed, moment_shed, moment_finish, moment_nap_start, moment_nap_act, moment_naps_tick,
} from './moment.mjs';
import { ST_IDLE, ST_FULL, ST_GLOW, NAP_T, MOMENT_ACT_EAT, MOMENT_ACT_SETTLE } from '../data/creatures.mjs';

import { MSG_MEAL_ATE, MSG_SETTLED } from '../data/codes.mjs';
import { NOTE_PRI_PLAIN } from '../data/day.mjs';
import { CAP, MAT_D, IDK_MEAL, HOW_GROUND, GS_NONE, NO_CELL } from '../data/hold.mjs';
import { hold_set_mat, hold_pod_put_her, hold_pod_set_id, podw_put, podw_set_id } from '../state/hold.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { night_fed_of } from '../state/night.mjs';
import { night_asleep } from './night.mjs';
import { nap_one_mibi } from './nap.mjs';

const UNTUVA = 2;
const AZKON = 6;   // her moment is a meal too (parity/bake-species.mjs)
const RUPAR = 7;   // a meal too, since she takes the Meadows' fourth place
// her settle is a calm: once a place an expedition, as the Tuikis's, and it never bonds her, named or not (her pod comes of her dusk gaze)
const WICKLE = 16;
const KIND_EATS_NO_NAP = 3;   // a kind that eats and does not nap

// An Untuva in the realm's list, standing in the middle of an open place.
function listed(sp = UNTUVA) {
  const play = scene(12, 9);
  const i = wild(play, { id: 40, sp, x: 6, y: 4 });
  play.g.roster.count = 1;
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

test('the meal and the settle are said once each, the Data when the hold has room and the full hold when it has none', () => {
  const notes = (g) => Array.from({ length: g.note_n }, (_, k) => [g.note_kind[k], g.note_a[k], g.note_b[k], g.note_pri[k]]);
  const play = listed();
  moment_award(play.g, play.i, MOMENT_ACT_EAT);
  assert.deepEqual(notes(play.g), [], 'an Untuva naps after her meal: her nap line says it, not "ate your fruit"');
  play.pl.cr_sp[play.i] = KIND_EATS_NO_NAP;
  play.g.moment.acts[40] = 0;
  moment_award(play.g, play.i, MOMENT_ACT_EAT);
  moment_award(play.g, play.i, MOMENT_ACT_EAT);
  assert.deepEqual(notes(play.g), [[MSG_MEAL_ATE, KIND_EATS_NO_NAP, 0, NOTE_PRI_PLAIN]], 'unknown kind; said once');
  play.pl.cr_sp[play.i] = UNTUVA;
  moment_award(play.g, play.i, MOMENT_ACT_SETTLE);
  assert.deepEqual(notes(play.g)[1], [MSG_SETTLED, UNTUVA, 1, NOTE_PRI_PLAIN], 'paid, kind unknown');
  const full = listed();
  hold_set_mat(full.g.hold, MAT_D, CAP);
  dock_known_add(full.g.dock, UNTUVA);
  moment_award(full.g, full.i, MOMENT_ACT_SETTLE);
  assert.deepEqual(notes(full.g), [[MSG_SETTLED, UNTUVA, 2, NOTE_PRI_PLAIN]], 'hold full, kind known');
});

test('a creature that is neither ready nor has done an act does not shed', () => {
  const play = listed();
  assert.equal(moment_shed_allowed(play.g, play.lv, play.i), 0);
});

test('a ready creature may shed, once: not after it did, not when the expedition has no pod left', () => {
  const play = listed();
  play.pl.cr_sp[play.i] = KIND_EATS_NO_NAP;   // a meal kind lays nothing: she is her pod while she naps (below)
  play.pl.cr_ready[play.i] = 1;
  assert.equal(moment_shed_allowed(play.g, play.lv, play.i), 1);
  moment_shed(play.g, play.lv, play.i);
  assert.equal(play.pl.pod.count, 0);
  assert.equal(play.pl.piece.tuft_n, 1);
  assert.equal(moment_shed_allowed(play.g, play.lv, play.i), 0);
  play.g.roster.shed_exp[0] = 0;
  assert.equal(moment_shed_allowed(play.g, play.lv, play.i), 0, 'the expedition holds one pod');
});

test('a creature the realm does not list does not shed', () => {
  const play = listed();
  play.pl.cr_ready[play.i] = 1;
  play.g.roster.count = 0;
  assert.equal(moment_shed_allowed(play.g, play.lv, play.i), 0);
});

test('a full creature of a kind with no nap sheds a tuft and is idle; any other state is left alone', () => {
  const play = listed();
  play.pl.cr_sp[play.i] = 3;   // a kind whose moment is a grab, not a meal: no nap
  play.pl.cr_ready[play.i] = 1;
  assert.equal(moment_finish(play.g, play.lv, play.i), 0);
  play.pl.cr_st[play.i] = ST_FULL;
  assert.equal(moment_finish(play.g, play.lv, play.i), 1);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
  assert.equal(play.pl.piece.tuft_n, 1);
});

test('a herd of Wickles that glow on one action pays its one Data once, takes the place, and bonds none of them', () => {
  const play = listed(WICKLE);
  const herd = [play.i, wild(play, { id: 41, sp: WICKLE, x: 7, y: 4 }), wild(play, { id: 42, sp: WICKLE, x: 8, y: 4 })];
  for (const id of [40, 41, 42]) {   // named, as the Tuikis's bond is (below)
    play.g.night.name_no[id] = WICKLE * 256 + 1;
    play.g.night.named[id] = 1;
  }
  assert.equal(moment_taken(play.pl, play.i), 0);
  for (const i of herd) {
    play.pl.cr_st[i] = ST_GLOW;
    assert.equal(moment_finish(play.g, play.lv, i), 1);
    assert.equal(play.pl.cr_st[i], ST_IDLE);
  }
  assert.equal(play.g.hold.mat[MAT_D], 1);
  assert.equal(play.g.moments, 3, 'each still settles');
  assert.equal(moment_taken(play.pl, play.i), 1);
  assert.equal(play.g.night.fed_n, 0);
});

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
  assert.equal(night_asleep(play.g, 40), 0);
});

test('an unnamed napper naps standing for NAP_T actions and wakes: no pod lies anywhere (kind ' + sp + ')', () => {
  const play = listed(sp);
  moment_award(play.g, play.i, MOMENT_ACT_EAT);
  moment_nap_start(play.g, play.lv, play.i, 0);
  assert.equal(play.pl.cr_st[play.i], ST_FULL);
  assert.equal(moment_finish(play.g, play.lv, play.i), 0);
  for (let k = 0; k < NAP_T - 1; k++) {
    assert.equal(moment_nap_act(play.g, play.lv, play.i), 1);
    assert.equal(play.pl.cr_st[play.i], ST_FULL);
  }
  assert.equal(moment_nap_act(play.g, play.lv, play.i), 1);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
  assert.equal(play.pl.pod.count, 0);
  assert.equal(play.pl.piece.tuft_n, 0);
  assert.equal(moment_nap_act(play.g, play.lv, play.i), 0, 'awake');
});
}

test('a Tuikis that settles later in a place still settles: no Data, a settled line, and a named one bonds', () => {
  const TUIKIS = 1;
  const play = listed(TUIKIS);
  const second = wild(play, { id: 41, sp: TUIKIS, x: 8, y: 4 });
  play.g.roster.count = 2;
  play.g.roster.id[1] = 41;
  play.g.night.name_no[41] = 1;
  play.g.night.named[41] = 1;
  moment_award(play.g, play.i, MOMENT_ACT_SETTLE);
  play.pl.cr_taken = 1 << TUIKIS;
  const data = play.g.hold.mat[MAT_D];
  assert.equal(data > 0, true, 'the first of the place pays');
  moment_award(play.g, second, MOMENT_ACT_SETTLE);
  assert.equal(play.g.hold.mat[MAT_D], data, 'the second pays no Data');
  assert.equal(play.g.note_b[play.g.note_n - 1] & 1, 0, 'its line says it paid none');
  assert.equal(night_fed_of(play.g.night, 41), 1, 'a named one bonds');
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
