// Unit tests of how a wild creature meets him (rules/notice.mjs): the range it notices his step in, the "!" before it flees, a strike and
// the Call, the creature that eats, and the one that is curious. Kinds used: kind 7 (walking range 3, creeping 1, flees 1) and Tuikis
// (row 1: walking range 4, creeping 2, flees 2). Run: node --test src/rules/notice.test.mjs
import test from 'node:test';
import { MSG_NAP_STRUCK, MSG_NAP_WOKEN } from '../data/codes.mjs';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { scene, wild, step_of, GAIT_CREEP, GAIT_WALK } from './wild-scene.test.mjs';
import { ST_IDLE, ST_ALERT, ST_WATCH, ST_FLEE, ST_APPROACH, ST_EAT, ST_FULL,
  ALERT_T, APPROACH_T, WATCH_T, TILE_KEY } from '../data/creatures.mjs';

const TUIKIS = 1;
const SHY = 16;   // a kind that runs, with the Untuva's old row (walking range 3, creeping 1, flees 1; the Rupar's row too, and she digs)
const HIM_X = 2;
const HIM_Y = 5;

// One creature of `sp` standing `d` tiles to his right, with the fields named; returns the scene and the creature's place in the list.
function meet(sp, d, fields = {}) {
  const s = scene(20, 11);
  const i = wild(s, { id: 40, sp, x: HIM_X + d, y: HIM_Y, ...fields });
  return { ...s, i };
}

function walk(s, extra) {
  creatures_tick(s.g, s.lv, 0, step_of(1, GAIT_WALK, extra));
}

test('his walking step is noticed within the kind\'s range and not beyond it', () => {
  for (const [sp, range] of [[SHY, 3], [TUIKIS, 4]]) {
    const near = meet(sp, range);
    walk(near);
    assert.equal(near.pl.cr_st[near.i], ST_ALERT, 'kind ' + sp + ' at ' + range);
    const far = meet(sp, range + 1);
    walk(far);
    assert.equal(far.pl.cr_st[far.i], ST_IDLE, 'kind ' + sp + ' at ' + (range + 1));
  }
});

test('a bold creature notices a tile nearer, and a curious one is not alarmed by creeping', () => {
  const bold = meet(SHY, 3, { bold: 61 });
  walk(bold);
  assert.equal(bold.pl.cr_st[bold.i], ST_IDLE, 'bold: 3 tiles is out of its range of 2');
  const near = meet(SHY, 2, { bold: 61 });
  walk(near);
  assert.equal(near.pl.cr_st[near.i], ST_ALERT);
  const shy = meet(SHY, 1);
  creatures_tick(shy.g, shy.lv, 0, step_of(1, GAIT_CREEP));
  assert.equal(shy.pl.cr_st[shy.i], ST_ALERT, 'a creeping step is noticed within the creeping range, 1 tile');
  const curious = meet(SHY, 1, { bold: 56 });
  creatures_tick(curious.g, curious.lv, 0, step_of(1, GAIT_CREEP));
  assert.equal(curious.pl.cr_st[curious.i], ST_IDLE);
  const apart = meet(SHY, 2);
  creatures_tick(apart.g, apart.lv, 0, step_of(1, GAIT_CREEP));
  assert.equal(apart.pl.cr_st[apart.i], ST_IDLE, 'a creeping step 2 tiles off is not noticed');
});

test('a wait is no step, and a creature that eats does not look up', () => {
  const waited = meet(SHY, 1);
  creatures_tick(waited.g, waited.lv, 0, step_of(0, GAIT_WALK, { waiting: 1 }));
  assert.equal(waited.pl.cr_st[waited.i], ST_IDLE);
  const eating = meet(SHY, 1, { st: ST_EAT, timer: 3 });
  walk(eating);
  assert.equal(eating.pl.cr_st[eating.i], ST_EAT);
});

test('alert for ALERT_T actions, then at the next step it runs, then it watches him', () => {
  const s = meet(SHY, 3);
  walk(s);
  assert.deepEqual([s.pl.cr_st[s.i], s.pl.cr_t[s.i]], [ST_ALERT, ALERT_T - 1], 'the "!" shows while he can stop');
  assert.equal(s.pl.cr_face[s.i], -1, 'it faces him');
  walk(s);
  assert.deepEqual([s.pl.cr_st[s.i], s.pl.cr_t[s.i]], [ST_WATCH, WATCH_T], 'a run of one tile is over in an action');
  assert.equal(s.pl.cr_x[s.i], HIM_X + 5, 'it ran two tiles, away from him');
  assert.equal(s.pl.cr_y[s.i], HIM_Y);
});

test('an alert creature that is left alone settles back to idle', () => {
  const s = meet(SHY, 3);
  walk(s);
  creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_WALK, { waiting: 1 }));
  assert.equal(s.pl.cr_st[s.i], ST_IDLE);
});

test('a strike within 3 tiles of it sends it running at once; one farther off does not', () => {
  const s = meet(TUIKIS, 3);
  creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_WALK, { strike: HIM_Y * TILE_KEY + HIM_X + 1, waiting: 1 }));
  assert.deepEqual([s.pl.cr_st[s.i], s.pl.cr_t[s.i], s.pl.cr_fl[s.i]], [ST_FLEE, 1, 1], 'a run of 3 tiles: two taken, one left');
  assert.equal(s.pl.cr_x[s.i], HIM_X + 5);
  const far = meet(TUIKIS, 6);
  creatures_tick(far.g, far.lv, 0, step_of(0, GAIT_WALK, { strike: HIM_Y * TILE_KEY + HIM_X, waiting: 1 }));
  assert.equal(far.pl.cr_st[far.i], ST_IDLE);
});

test('his Call startles what it reaches: a shy one shows "!" and runs, a bold one comes', () => {
  const shy = meet(SHY, 4);
  creatures_tick(shy.g, shy.lv, 0, step_of(0, GAIT_WALK, { reach: 5, waiting: 1 }));
  assert.deepEqual([shy.pl.cr_st[shy.i], shy.pl.cr_go[shy.i]], [ST_ALERT, 1]);
  creatures_tick(shy.g, shy.lv, 0, step_of(0, GAIT_WALK, { waiting: 1 }));
  assert.equal(shy.pl.cr_st[shy.i] === ST_FLEE || shy.pl.cr_st[shy.i] === ST_WATCH, true, 'the "!" over, it runs');
  const bold = meet(SHY, 4, { bold: 70 });
  creatures_tick(bold.g, bold.lv, 0, step_of(0, GAIT_WALK, { reach: 5, waiting: 1 }));
  assert.deepEqual([bold.pl.cr_st[bold.i], bold.pl.cr_t[bold.i], bold.pl.cr_x[bold.i]], [ST_APPROACH, APPROACH_T - 1, HIM_X + 3]);
  const out = meet(SHY, 6);
  creatures_tick(out.g, out.lv, 0, step_of(0, GAIT_WALK, { reach: 5, waiting: 1 }));
  assert.equal(out.pl.cr_st[out.i], ST_IDLE, 'beyond the Call\'s reach');
});

// ---- the Untuva: nothing startles her (her life page, step 1) ----
const UNTUVA = 2;
const SP_AZKON = 6;
const nothing_moves = (s) => [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];

test('an Untuva he walks toward shows no "!", stays on her tile and looks up at him, step after step', () => {
  const s = meet(UNTUVA, 3);
  const flight = s.pl.cr_fl[s.i];
  for (let k = 0; k < 4; k++) {
    walk(s);
    assert.deepEqual([s.pl.cr_st[s.i], s.pl.cr_t[s.i], s.pl.cr_fl[s.i]], [ST_WATCH, WATCH_T, flight], 'step ' + k);
    assert.deepEqual(nothing_moves(s), [HIM_X + 3, HIM_Y]);
    assert.equal(s.pl.cr_face[s.i], -1, 'she faces him');
  }
});

test('an Untuva that is startled again (his Call twice) or shown a strike near her never runs; she watches', () => {
  const s = meet(UNTUVA, 3);
  creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_WALK, { strike: HIM_Y * TILE_KEY + HIM_X + 3, waiting: 1 }));
  assert.deepEqual([s.pl.cr_st[s.i], nothing_moves(s)], [ST_WATCH, [HIM_X + 3, HIM_Y]], 'a strike near');
  const alert = meet(UNTUVA, 3, { st: ST_ALERT, timer: 0, go: 1 });
  creatures_tick(alert.g, alert.lv, 0, step_of(0, GAIT_WALK, { waiting: 1 }));
  assert.deepEqual([alert.pl.cr_st[alert.i], nothing_moves(alert)], [ST_WATCH, [HIM_X + 3, HIM_Y]], 'an alert one that was to go');
});

test('a strike near a napping Untuva wakes her as his step does (no pod, her line), and she then stands and watches', () => {
  const strike = step_of(0, GAIT_WALK, { strike: HIM_Y * TILE_KEY + HIM_X + 3, waiting: 1 });
  const s = meet(UNTUVA, 3, { st: ST_FULL, timer: 5 });
  const stepped = meet(UNTUVA, 3, { st: ST_FULL, timer: 5 });
  walk(stepped);
  creatures_tick(s.g, s.lv, 0, strike);
  const shows = (q) => [q.pl.cr_st[q.i], q.pl.cr_t[q.i], q.g.msg_n];
  assert.deepEqual(shows(s), shows(stepped), 'as his step');
  assert.deepEqual([s.g.note_kind[0], stepped.g.note_kind[0]], [MSG_NAP_STRUCK, MSG_NAP_WOKEN], 'her line: the strike, or his step');
  assert.equal(s.pl.cr_st[s.i], ST_ALERT);
  for (let k = 0; k < 9 && s.pl.cr_st[s.i] === ST_ALERT; k++) creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_WALK, { waiting: 1 }));
  assert.deepEqual([s.pl.cr_st[s.i], nothing_moves(s)], [ST_WATCH, [HIM_X + 3, HIM_Y]]);
});

test('an Untuva goes on with her day: when he stands still her watch ends in idle', () => {
  const s = meet(UNTUVA, 3);
  walk(s);
  for (let k = 0; k < WATCH_T + 1; k++) creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_WALK, { waiting: 1 }));
  assert.equal(s.pl.cr_st[s.i], ST_IDLE);
});

test('an Untuva that is eating is not looked up from, as before', () => {
  const s = meet(UNTUVA, 1, { st: ST_EAT, timer: 3 });
  walk(s);
  assert.equal(s.pl.cr_st[s.i], ST_EAT);
});

test('the Azkon still shows "!" for his step (her "!" stays) and then stands and watches', () => {
  const s = meet(SP_AZKON, 3);
  walk(s);
  assert.equal(s.pl.cr_st[s.i], ST_ALERT);
  walk(s);
  assert.deepEqual([s.pl.cr_st[s.i], nothing_moves(s)], [ST_WATCH, [HIM_X + 3, HIM_Y]]);
});
