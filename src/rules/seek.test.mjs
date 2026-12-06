// Unit tests of the creature that comes for fruit (rules/seek.mjs) and of its meal's pod (rules/moment.mjs). Kinds used: Untuva (row 2: it
// eats and sheds at a meal) and Tuikis (row 1: it drinks and does not eat). Run: node --test src/rules/seek.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { scene, wild, step_of, GAIT_CREEP } from './wild-scene.test.mjs';
import { ST_IDLE, ST_SEEK, ST_EAT, ST_FULL, TILE_KEY, SEEK_KEEP, MOMENT_ACT_EAT } from '../data/creatures.mjs';
import { fruit_add } from '../state/fruit.mjs';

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

test('a meal ends after two actions: a ready eater is full, then it sheds a tuft and is idle', () => {
  const play = meal(7, 5);
  play.pl.cr_ready[play.i] = 1;
  play.pl.cr_st[play.i] = ST_EAT;
  play.pl.cr_t[play.i] = 2;
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_EAT);
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_FULL);
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
  assert.equal(play.pl.piece.tuft_n, 1);
  assert.equal(play.g.moment.sheds, 1);
  assert.equal(play.g.roster.shed_exp[0], play.g.exp_n);
});

test('an eater not ready to shed is idle after its meal and leaves no tuft', () => {
  const play = meal(7, 5);
  play.pl.cr_st[play.i] = ST_EAT;
  play.pl.cr_t[play.i] = 1;
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
  assert.equal(play.pl.piece.tuft_n, 0);
});

test('a second pod in an expedition is not shed, and a creature does not shed twice', () => {
  const play = meal(7, 5);
  play.pl.cr_ready[play.i] = 1;
  play.g.moment.sheds = 1;
  play.pl.cr_st[play.i] = ST_EAT;
  play.pl.cr_t[play.i] = 1;
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
  assert.equal(play.pl.piece.tuft_n, 0);
});

test('the tuft lies beside it and never on another tuft', () => {
  const play = meal(7, 5);
  play.pl.cr_ready[play.i] = 1;
  play.pl.cr_st[play.i] = ST_FULL;
  const at = play.pl.cr_y[play.i] * TILE_KEY + play.pl.cr_x[play.i];
  wait(play);
  assert.equal(play.pl.piece.tuft_n, 1);
  assert.notEqual(play.pl.piece.tuft_y[0] * TILE_KEY + play.pl.piece.tuft_x[0], at);
});
