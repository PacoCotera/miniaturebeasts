// Unit tests of a creature's moment (rules/moment.mjs): the act that counts once, who may shed, the pod. Kind used: Untuva (row 2).
// Run: node --test src/rules/moment.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { scene, wild } from './wild-scene.test.mjs';
import {
  moment_award, moment_taken, moment_shed_allowed, moment_shed, moment_finish, moment_nap_start, moment_nap_act,
} from './moment.mjs';
import { ST_IDLE, ST_FULL, ST_GLOW, NAP_T, MOMENT_ACT_EAT, MOMENT_ACT_SETTLE } from '../data/creatures.mjs';

import { MSG_MEAL_ATE, MSG_SETTLED, SETTLED_FULL, SETTLED_NAME } from '../data/codes.mjs';
import { NOTE_PRI_PLAIN } from '../data/day.mjs';
import { CAP, MAT_D } from '../data/hold.mjs';
import { hold_set_mat } from '../state/hold.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { night_fed_of, night_met_add } from '../state/night.mjs';
import { EARNED_SETTLED } from '../data/night.mjs';

const UNTUVA = 2;
const TUIKIS = 1;   // her settle bonds her when she is named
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
  assert.deepEqual(notes(full.g), [[MSG_SETTLED, UNTUVA, 2 | SETTLED_FULL, NOTE_PRI_PLAIN]], 'hold full, kind known');
});

test('a named one that settles is kept for good; an unnamed one, or a Wickle whose settle never bonds, is not', () => {
  const named = listed(TUIKIS);
  night_met_add(named.g.night, 40, (TUIKIS << 8) + 1);
  moment_award(named.g, named.i, MOMENT_ACT_SETTLE);
  assert.equal(named.g.night.earned[40], EARNED_SETTLED);
  const plain = listed(TUIKIS);
  moment_award(plain.g, plain.i, MOMENT_ACT_SETTLE);
  assert.equal(plain.g.night.earned[40], 0);
  const wickle = listed(WICKLE);
  night_met_add(wickle.g.night, 40, (WICKLE << 8) + 1);
  moment_award(wickle.g, wickle.i, MOMENT_ACT_SETTLE);
  assert.equal(wickle.g.night.earned[40], 0);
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

test('a named Tuikis that settles says her name and her pod: paid, not paid, hold full; her ease up, the kind\'s words', () => {
  const TUIKIS = 1;
  const no = TUIKIS * 256 + 3;
  const said = (g) => g.note_b[g.note_n - 1];
  const named = () => {
    const play = listed(TUIKIS);
    play.g.night.name_no[40] = no;
    play.g.night.named[40] = 1;
    return play;
  };
  const a = named();
  moment_award(a.g, a.i, MOMENT_ACT_SETTLE);
  assert.equal(said(a.g), 1 | (no << SETTLED_NAME), 'paid');
  assert.equal(night_fed_of(a.g.night, 40), 1);
  const b = named();
  b.pl.cr_taken = 1 << TUIKIS;
  moment_award(b.g, b.i, MOMENT_ACT_SETTLE);
  assert.equal(said(b.g), no << SETTLED_NAME, 'not paid, the hold has room: no full flag');
  const c = named();
  hold_set_mat(c.g.hold, MAT_D, CAP);
  moment_award(c.g, c.i, MOMENT_ACT_SETTLE);
  assert.equal(said(c.g), SETTLED_FULL | (no << SETTLED_NAME), 'not paid, the hold full');
  const d = named();
  d.pl.cr_ease[d.i] = 1;
  moment_award(d.g, d.i, MOMENT_ACT_SETTLE);
  assert.equal(said(d.g), 1, 'her ease up: she is not closed into her pod, so the words are the kind\'s');
  assert.equal(night_fed_of(d.g.night, 40), 1, 'and she is bonded as before');
});
