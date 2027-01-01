// Unit tests of the settle and the glow (rules/settle.mjs, rules/moment.mjs's glow): a quiet creature counts, stays put, glows and has its
// moment; his walking, his nearness and his Call undo it; the Tepor settles by a warm stone. Kinds used: Wickle (row 16: settles anywhere),
// Tuikis (row 1: settles in a cave), Tepor (row 4: settles by a warm stone) and Peplos (row 11: settles in fog).
// Run: node --test src/rules/settle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { settle_can } from './settle.mjs';
import { moment_mark } from '../state/moment.mjs';
import { scene, wild, step_of, GAIT_CREEP, GAIT_WALK } from './wild-scene.test.mjs';
import {
  ST_IDLE, ST_ALERT, ST_GLOW, SETTLE_STAYS_AT, SETTLE_GLOW_AT, WARM_GLOW_AT, MOMENT_ACT_SETTLE,
} from '../data/creatures.mjs';
import { SP_SETTLE, SETTLE_NONE, SETTLE_BURROW, SETTLE_ANY, SETTLE_FOG, sp_settle_bonds } from '../data/species.mjs';
import { FEAT_STONE, FEAT_HOLE } from '../data/pieces.mjs';
import { GROUND_CAVE, MAT_D } from '../data/hold.mjs';

const TUIKIS = 1;
const TEPOR = 4;
const PEPLOS = 11;
const WICKLE = 16;
const FAR = 14;

// A place with a creature of kind `sp` standing `apart` tiles to his right, the realm's list holding it; named, as one he has met is.
function quiet(sp, apart = FAR, named = 1) {
  const play = scene(24, 11);
  const i = wild(play, { id: 40, sp, x: play.g.x + apart, y: play.g.y });
  play.g.roster.count = 1;
  play.g.roster.id[0] = 40;
  if (named === 1) {
    play.g.night.named[40] = 1;
    play.g.night.name_no[40] = sp * 256 + 1;
  }
  return { ...play, i };
}

function wait(play, times = 1) {
  for (let k = 0; k < times; k++) creatures_tick(play.g, play.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
}

function stone_by(play, x, y) {
  play.lv.feat_n = 1;
  play.lv.feat_kind[0] = FEAT_STONE;
  play.lv.feat_x[0] = x;
  play.lv.feat_y[0] = y;
  play.lv.feat_id[0] = 7;
  play.pl.piece.ws[0] = play.g.trip.turn;
  play.pl.piece.wt[0] = -1;
}

test('settle_can: the burrow settles in a cave only, anywhere always, fog in fog only, none never', () => {
  assert.equal(settle_can(SETTLE_BURROW, 1, 0), 1);
  assert.equal(settle_can(SETTLE_BURROW, 0, 1), 0);
  assert.equal(settle_can(SETTLE_ANY, 0, 0), 1);
  assert.equal(settle_can(SETTLE_FOG, 0, 1), 1);
  assert.equal(settle_can(SETTLE_FOG, 1, 0), 0);
  assert.equal(settle_can(SETTLE_NONE, 1, 1), 0);
});

test('a quiet settler far from him counts each action and stays put from the second', () => {
  const play = quiet(WICKLE);
  const x = play.pl.cr_x[play.i];
  wait(play, SETTLE_STAYS_AT);
  assert.equal(play.pl.cr_calm[play.i], SETTLE_STAYS_AT);
  wait(play, 3);
  assert.equal(play.pl.cr_x[play.i], x);
});

test('after SETTLE_GLOW_AT quiet actions it glows, and the next action is its moment: the act, a Data and idle again', () => {
  const play = quiet(WICKLE);
  wait(play, SETTLE_GLOW_AT);
  assert.equal(play.pl.cr_st[play.i], ST_GLOW);
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
  assert.equal(play.pl.cr_calm[play.i], 0);
  assert.equal((play.g.moment.acts[40] & MOMENT_ACT_SETTLE) !== 0, true);
  assert.equal(play.g.hold.mat[MAT_D], 1);
});

test('he walks, and the count starts over', () => {
  const play = quiet(WICKLE);
  wait(play, 4);
  creatures_tick(play.g, play.lv, 0, step_of(1, GAIT_WALK));
  assert.equal(play.pl.cr_calm[play.i], 0);
});

test('he stands within two tiles, and the count starts over', () => {
  const play = quiet(WICKLE, 2);
  wait(play, 3);
  assert.equal(play.pl.cr_calm[play.i], 0);
});

test('his Call startles a settler that has settled: it shows "!" and stops settling', () => {
  const play = quiet(WICKLE, 6);
  play.pl.cr_calm[play.i] = SETTLE_STAYS_AT;
  creatures_tick(play.g, play.lv, 0, step_of(0, GAIT_CREEP, { reach: 7 }));
  assert.equal(play.pl.cr_st[play.i], ST_ALERT);
  assert.equal(play.pl.cr_calm[play.i], 0);
  assert.equal(play.pl.cr_go[play.i], 0);
});

test('the Tuikis settles in a cave and does not settle in the open', () => {
  const open = quiet(TUIKIS);
  wait(open, 3);
  assert.equal(open.pl.cr_calm[open.i], 0);
  const cave = quiet(TUIKIS);
  cave.lv.ground = GROUND_CAVE;
  wait(cave, 3);
  assert.equal(cave.pl.cr_calm[cave.i], 3);
});

test('a Tuikis whose count was running and who stands where she cannot settle starts it over, so it never holds her still there', () => {
  const open = quiet(TUIKIS);
  open.pl.cr_calm[open.i] = 20;
  wait(open, 1);
  assert.equal(open.pl.cr_calm[open.i], 0);
});

// A hole piece at (x, y) of the place.
function hole_at(play, x, y) {
  play.lv.feat_n = 1;
  play.lv.feat_kind[0] = FEAT_HOLE;
  play.lv.feat_x[0] = x;
  play.lv.feat_y[0] = y;
}

test('the Tuikis settles in the open within two tiles of a free hole, and not three, nor by one that holds a hider', () => {
  const near = quiet(TUIKIS);
  hole_at(near, near.pl.cr_x[near.i], near.pl.cr_y[near.i]);
  wait(near, 3);
  assert.equal(near.pl.cr_calm[near.i], 3);
  const far = quiet(TUIKIS);
  hole_at(far, far.pl.cr_x[far.i] + 5, far.pl.cr_y[far.i]);
  wait(far, 3);
  assert.equal(far.pl.cr_calm[far.i], 0);
  const held = quiet(TUIKIS);
  const hider = wild(held, { id: 41, sp: TUIKIS, x: held.pl.cr_x[held.i] + 1, y: held.pl.cr_y[held.i] });
  held.pl.cr_hide[hider] = 3;
  hole_at(held, held.pl.cr_x[held.i] + 1, held.pl.cr_y[held.i]);
  wait(held, 3);
  assert.equal(held.pl.cr_calm[held.i], 0);
});

test('the kinds whose settle bonds: the Tuikis and the Peplos, not the Wickle, nor the Rupar, who never settles', () => {
  const RUPAR = 7;
  assert.deepEqual([TUIKIS, PEPLOS, WICKLE, RUPAR, TEPOR].map(sp_settle_bonds), [1, 1, 0, 1, 0]);
  assert.equal(SP_SETTLE[RUPAR], SETTLE_NONE);
});

test('a Tuikis he has not met does not settle: no count, glow, Data or act; once named, the count starts and she bonds', () => {
  const unmet = quiet(TUIKIS, FAR, 0);
  unmet.lv.ground = GROUND_CAVE;
  wait(unmet, SETTLE_GLOW_AT + 2);
  assert.equal(unmet.pl.cr_calm[unmet.i], 0, 'no count');
  assert.equal(unmet.pl.cr_st[unmet.i], ST_IDLE);
  assert.equal(unmet.g.hold.mat[MAT_D], 0);
  assert.equal(unmet.g.moment.acts[40] & MOMENT_ACT_SETTLE, 0);
  assert.equal(unmet.pl.cr_taken, 0, 'her kind keeps its settle of the place');
  const play = unmet;
  play.g.night.named[40] = 1;
  play.g.night.name_no[40] = TUIKIS * 256 + 1;
  wait(play, SETTLE_GLOW_AT);
  assert.equal(play.pl.cr_st[play.i], ST_GLOW, 'named after, she settles');
  wait(play);
  assert.equal(play.g.hold.mat[MAT_D], 1);
  assert.equal(play.g.night.fed_n, 1, 'and bonds');
});

test('a kind whose settle does not bond (the Wickle) settles named or not', () => {
  const play = quiet(WICKLE, FAR, 0);
  wait(play, SETTLE_GLOW_AT);
  assert.equal(play.pl.cr_st[play.i], ST_GLOW);
});

test('the Peplos does not settle out of the fog', () => {
  const play = quiet(PEPLOS);
  play.pl.cr_calm[play.i] = 1;
  wait(play);
  assert.equal(play.pl.cr_calm[play.i], 0);
});

test('a creature that has itself settled here does not glow again, a later one of its kind does', () => {
  const play = quiet(TUIKIS);
  play.lv.ground = GROUND_CAVE;
  play.pl.cr_taken = 1 << TUIKIS;
  moment_mark(play.g.moment, 40, MOMENT_ACT_SETTLE);
  wait(play, SETTLE_GLOW_AT + 1);
  assert.equal(play.g.moments, 0);
  const later = quiet(TUIKIS);
  later.lv.ground = GROUND_CAVE;
  later.pl.cr_taken = 1 << TUIKIS;
  wait(later, SETTLE_GLOW_AT + 1);
  assert.equal(later.g.moments, 1);
});

test('the glowing creature that sheds spends its kind\'s moment in the place', () => {
  const play = quiet(TUIKIS);
  play.lv.ground = GROUND_CAVE;
  play.pl.cr_ready[play.i] = 1;
  wait(play, SETTLE_GLOW_AT + 1);
  assert.equal(play.pl.cr_taken, 1 << TUIKIS);
  assert.equal(play.g.moment.sheds, 1);
});

test('a Tepor beside a warm stone glows after WARM_GLOW_AT quiet actions', () => {
  const play = quiet(TEPOR);
  stone_by(play, play.pl.cr_x[play.i] + 1, play.pl.cr_y[play.i]);
  wait(play, WARM_GLOW_AT);
  assert.equal(play.pl.cr_st[play.i], ST_GLOW);
});

test('a Tepor away from a warm stone counts nothing', () => {
  const play = quiet(TEPOR);
  stone_by(play, play.pl.cr_x[play.i] + 3, play.pl.cr_y[play.i]);
  wait(play, WARM_GLOW_AT);
  assert.equal(play.pl.cr_warm[play.i], 0);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
});
