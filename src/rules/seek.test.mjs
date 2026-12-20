// Unit tests of the creature that comes for fruit (rules/seek.mjs) and of its meal's pod (rules/moment.mjs). Kinds used: Untuva (row 2: it
// eats and sheds at a meal) and Tuikis (row 1: it drinks and does not eat). Run: node --test src/rules/seek.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { scene, scene_of, wild, step_of, GAIT_CREEP, GAIT_WALK } from './wild-scene.test.mjs';
import { ST_IDLE, ST_ALERT, ST_SEEK, ST_EAT, ST_FULL, NAP_T, TILE_KEY, SEEK_KEEP, MOMENT_ACT_EAT } from '../data/creatures.mjs';
import { fruit_add } from '../state/fruit.mjs';
import { once_has } from '../state/once.mjs';
import { ONCE_TEACH_EATS } from '../data/once.mjs';
import { walk_press } from './walk.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';
import { MSG_BLOCK_CREATURE, MSG_NAP_WOKEN, MSG_MEAL_AWAY, MSG_MEAL_EATING, MSG_FED } from '../data/codes.mjs';
import { MSG_DREW_EATING, MSG_DREW_AWAY } from '../data/codes.mjs';
import { WHERE_SIDE } from '../data/where.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { PART_FROM, PART_DAWN, PART_MIDDAY, PART_NIGHT } from '../data/day.mjs';
import { cup_full } from '../state/pieces.mjs';

const TUIKIS = 1;
const UNTUVA = 2;
const HIM_X = 2;
const HIM_Y = 5;

// An Untuva `apart` tiles to his right with one fruit lying `gap` tiles from him on the same row, and the realm's list holding it.
function meal(apart, gap, sp = UNTUVA) {
  const play = scene(24, 11);
  const i = wild(play, { id: 40, sp, x: HIM_X + apart, y: HIM_Y });
  fruit_add(play.pl.fruit, HIM_X + gap, HIM_Y, 1);
  play.g.roster.count = 1;
  play.g.roster.id[0] = 40;
  return { ...play, i };
}

function wait(play, times = 1) {
  for (let k = 0; k < times; k++) creatures_tick(play.g, play.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
}

test('an idle eater comes for a fruit he stands three tiles or more from, and takes its steps', () => {
  const play = meal(12, 5);
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_SEEK);
  assert.equal(play.pl.cr_fid[play.i], play.pl.fruit.id[0]);
  assert.ok(play.pl.cr_x[play.i] < HIM_X + 12, 'it walked toward the fruit');
});

test('a creature that does not eat leaves the fruit', () => {
  const play = meal(6, 4, TUIKIS);
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
});

test('a fruit nearer him than the keep distance is not gone for', () => {
  const play = meal(6, SEEK_KEEP - 1);
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
});

test('beside the fruit it eats it: the fruit leaves the ground and the act is a moment of the walk', () => {
  const play = meal(7, 5);
  play.pl.cr_x[play.i] = HIM_X + 6;
  play.pl.cr_st[play.i] = ST_SEEK;
  play.pl.cr_fid[play.i] = play.pl.fruit.id[0];
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_EAT);
  assert.equal(play.pl.fruit.count, 0);
  assert.equal(play.g.moments, 1);
  assert.equal(play.g.moment.acts[40], MOMENT_ACT_EAT);
});

test('he comes within a tile of the fruit and the creature gives it up', () => {
  const play = meal(8, 5);
  play.pl.cr_st[play.i] = ST_SEEK;
  play.pl.cr_fid[play.i] = play.pl.fruit.id[0];
  play.g.x = HIM_X + 4;
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
  assert.equal(play.pl.fruit.count, 1);
});

test('the fruit is gone before it gets there: it is idle', () => {
  const play = meal(8, 5);
  play.pl.cr_st[play.i] = ST_SEEK;
  play.pl.cr_fid[play.i] = 99;
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
});

test('two going for one fruit: the one that eats it sends the other back to idle at once', () => {
  const play = meal(7, 5);
  const other = wild(play, { id: 41, sp: UNTUVA, x: HIM_X + 9, y: HIM_Y + 2 });
  play.pl.cr_x[play.i] = HIM_X + 6;
  for (const k of [play.i, other]) {
    play.pl.cr_st[k] = ST_SEEK;
    play.pl.cr_fid[k] = play.pl.fruit.id[0];
  }
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_EAT);
  assert.equal(play.pl.cr_st[other], ST_IDLE);
});

test('a meal ends after two actions: a ready eater is full and naps, then its pod lies beside it and it is idle', () => {
  const play = meal(7, 5);
  play.pl.cr_ready[play.i] = 1;
  play.pl.cr_st[play.i] = ST_EAT;
  play.pl.cr_t[play.i] = 2;
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_EAT);
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_FULL);
  wait(play, NAP_T - 1);
  assert.equal(play.pl.cr_st[play.i], ST_FULL, 'still asleep');
  assert.equal(play.pl.pod.count, 0);
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
  assert.equal(play.pl.pod.count, 1);
  assert.equal(play.pl.piece.tuft_n, 0);
  assert.equal(play.g.moment.sheds, 1);
  assert.equal(play.g.roster.shed_exp[0], play.g.exp_n);
});

test('an eater of a meal kind naps after its meal whether or not it may shed, and leaves no tuft', () => {
  const play = meal(7, 5);
  play.pl.cr_st[play.i] = ST_EAT;
  play.pl.cr_t[play.i] = 1;
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_FULL);
  assert.equal(play.pl.piece.tuft_n, 0);
});

test('a second pod in an expedition is not shed, and a creature does not shed twice', () => {
  const play = meal(7, 5);
  play.pl.cr_ready[play.i] = 1;
  play.g.moment.sheds = 1;
  play.pl.cr_st[play.i] = ST_EAT;
  play.pl.cr_t[play.i] = 1;
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_FULL, 'she still naps');
  wait(play, NAP_T);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
  assert.equal(play.pl.pod.count, 0);
  assert.equal(play.pl.piece.tuft_n, 0);
});

test('her pod lies beside her nap tile, not on it', () => {
  const play = meal(7, 5);
  play.pl.cr_ready[play.i] = 1;
  play.pl.cr_st[play.i] = ST_FULL;
  play.pl.cr_t[play.i] = 1;
  const at = play.pl.cr_y[play.i] * TILE_KEY + play.pl.cr_x[play.i];
  wait(play);
  assert.equal(play.pl.pod.count, 1);
  assert.notEqual(play.pl.pod.y[0] * TILE_KEY + play.pl.pod.x[0], at);
});

test('his step within her notice wakes her napping: she is alert, leaves no pod and the line says so', () => {
  const play = meal(2, 5);
  play.pl.cr_ready[play.i] = 1;
  play.pl.cr_st[play.i] = ST_FULL;
  play.pl.cr_t[play.i] = NAP_T;
  creatures_tick(play.g, play.lv, 0, step_of(1, GAIT_WALK));
  assert.equal(play.pl.cr_st[play.i], ST_ALERT);
  assert.deepEqual(notes(play).map((n) => n[0]), [MSG_NAP_WOKEN]);
  wait(play, NAP_T + 2);
  assert.equal(play.pl.pod.count, 0);
  assert.equal(play.g.moment.sheds, 0);
});

test('his press into her tile wakes her napping: the wake line, "!", no pod, and he does not move', () => {
  const play = meal(1, 5);
  play.pl.cr_ready[play.i] = 1;
  play.pl.cr_st[play.i] = ST_FULL;
  play.pl.cr_t[play.i] = NAP_T;
  walk_press(play.g, play.lv, DIR_RIGHT);
  assert.equal(play.pl.cr_st[play.i], ST_ALERT);
  assert.deepEqual(notes(play).map((n) => n[0]), [MSG_NAP_WOKEN]);
  assert.equal(play.g.x, HIM_X);
  wait(play, NAP_T + 2);
  assert.equal(play.pl.pod.count, 0);
});

test('a press into an Untuva that is not napping is refused as before', () => {
  const play = meal(1, 5);
  walk_press(play.g, play.lv, DIR_RIGHT);
  assert.equal(play.g.msg_kind, MSG_BLOCK_CREATURE);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
});

const LOIKA = 0;

// The notes the press has made, as [kind, a, b].
function notes(play) {
  return Array.from({ length: play.g.note_n }, (_, k) => [play.g.note_kind[k], play.g.note_a[k], play.g.note_b[k]]);
}

// An eater beside its fruit, `apart` tiles from him: it eats at its next turn.
function at_fruit(apart, sp) {
  const play = meal(apart, apart - 1, sp);
  play.pl.cr_st[play.i] = ST_SEEK;
  play.pl.cr_fid[play.i] = play.pl.fruit.id[0];
  return play;
}

test('a meal off the screen says "Something ate the fruit" and where, by the reference\'s whereWord (:3742)', () => {
  const play = at_fruit(14, UNTUVA);
  wait(play);
  const away = notes(play).filter((n) => n[0] === MSG_MEAL_AWAY);
  assert.deepEqual(away, [[MSG_MEAL_AWAY, WHERE_SIDE + 1, 0]], 'twelve tiles east of him: "to the east"');
  assert.equal(notes(play).some((n) => n[0] === MSG_MEAL_EATING), false, 'the kind\'s own line is for a meal he sees');
});

test('a meal on the screen says the kind eats, not the away line', () => {
  const play = at_fruit(5, UNTUVA);
  wait(play);
  assert.equal(notes(play).some((n) => n[0] === MSG_MEAL_EATING), true);
  assert.equal(notes(play).some((n) => n[0] === MSG_MEAL_AWAY), false);
});

test('a Loika that eats the fruit lying on the ground is fed for the day, no Data (:3115-3117)', () => {
  const play = at_fruit(5, LOIKA);
  assert.equal(play.g.night.fed[40], 0);
  wait(play);
  assert.equal(play.g.night.fed[40], 1);
  assert.equal(once_has(play.g.once, ONCE_TEACH_EATS), 1, 'the fruit teaching line is spent');
  assert.equal(notes(play).some((n) => n[0] === MSG_FED && n[1] === 40), true);
  assert.equal(play.g.hold.mat[0], 0, 'feeding pays no Data');
});

test('a Loika that ate once is fed the once: a second fruit the same walk says nothing more', () => {
  const play = at_fruit(5, LOIKA);
  wait(play);
  const first = notes(play).filter((n) => n[0] === MSG_FED).length;
  fruit_add(play.pl.fruit, HIM_X + 5, HIM_Y + 1, 1);
  play.pl.cr_st[play.i] = ST_SEEK;
  play.pl.cr_fid[play.i] = play.pl.fruit.id[0];
  wait(play, 3);
  assert.equal(notes(play).filter((n) => n[0] === MSG_FED).length, first);
});

// A Tuikis `apart` tiles to his right and a cup `gap` tiles from him on the same row, full or not, at the part of day given.
function dew(apart, gap, part = PART_DAWN, full = 1) {
  const p = place_hand(24, 11);
  const slot = place_hand_piece(p, 0, FEAT_CUP, 0, HIM_X + gap, HIM_Y);
  p.fit[0].feat_full[slot] = full;
  const play = scene_of(p);
  play.g.spent = PART_FROM[part];
  const i = wild(play, { id: 40, sp: TUIKIS, x: HIM_X + apart, y: HIM_Y });
  play.g.roster.count = 1;
  play.g.roster.id[0] = 40;
  return { ...play, i };
}

test('a drinker comes for a full cup at dawn, drinks beside it and leaves it full', () => {
  const play = dew(12, 5);
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_SEEK);
  assert.equal(play.pl.cr_fid[play.i], 0);
  play.pl.cr_x[play.i] = HIM_X + 6;
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_EAT);
  assert.equal(cup_full(play.lv, play.pl.piece, 0), true, 'the cup is not emptied');
  assert.equal(play.g.moment.acts[40], MOMENT_ACT_EAT);
  assert.deepEqual(notes(play).map((n) => n[0]), [MSG_DREW_EATING], 'one line, and no "ate your fruit"');
});

test('a drinker leaves an empty cup, a cup at midday or at night, and a cup nearer him than the keep distance', () => {
  for (const play of [dew(12, 5, PART_DAWN, 0), dew(12, 5, PART_MIDDAY), dew(12, 5, PART_NIGHT), dew(6, SEEK_KEEP - 1)]) {
    wait(play);
    assert.equal(play.pl.cr_st[play.i], ST_IDLE);
  }
});

test('a drinker that has drunk this expedition does not come again', () => {
  const play = dew(12, 5);
  play.g.moment.acts[40] = MOMENT_ACT_EAT;
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
});

test('a drinker gives the cup up when he comes within a tile of it; off the screen the line says where', () => {
  const near = dew(8, 5);
  near.pl.cr_st[near.i] = ST_SEEK;
  near.pl.cr_fid[near.i] = 0;
  near.g.x = HIM_X + 4;
  wait(near);
  assert.equal(near.pl.cr_st[near.i], ST_IDLE);
  const far = dew(14, 13);
  far.pl.cr_st[far.i] = ST_SEEK;
  far.pl.cr_fid[far.i] = 0;
  far.pl.cr_x[far.i] = HIM_X + 12;
  wait(far);
  assert.deepEqual(notes(far), [[MSG_DREW_AWAY, WHERE_SIDE + 1, 0]]);
});
