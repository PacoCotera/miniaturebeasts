// Unit tests of how a wild one's state moves her (render/wild-motion.mjs and wild_pose): the bob, the jiggle and standing still, by state.
// Run: node --test src/render/wild-motion.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { wild_motion, wild_steps, wickle_drop, drinking_of, walk_frame_of, MOTION_STILL, MOTION_BOB, MOTION_SHAKE } from './wild-motion.mjs';
import { fx_new, wild_sync, wild_pose, wild_beat } from './fx.mjs';
import { game_new, game_here, game_set_cell } from '../state/game.mjs';
import { game_cr_clear, game_cr_add } from '../state/creature.mjs';
import { game_cr_state, game_cr_calm, game_cr_move } from '../state/creature-turn.mjs';
import { game_cr_hab_start } from '../state/creature-routine.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import {
  ST_IDLE, ST_ALERT, ST_FLEE, ST_EAT, ST_FULL, ST_SHAKE, ST_GLOW, ST_WATCH, ST_HUDDLE, ST_CURL, ST_SEEK
} from '../data/creatures.mjs';
import { FAM_SWEEPS } from '../data/tileset.mjs';
import { TILE, APRON, T_TALL } from '../data/walk.mjs';
import { HAB_SHAKE, HAB_CALM, HAB_SLEEP } from '../data/habit.mjs';
import { SP_LOIKA, SP_TUIKIS, SP_UNTUVA, SP_AZKON, SP_WICKLE, SP_PEPLOS, SP_TULIKO } from '../data/species.mjs';
import { FACE_ROWS } from '../data/round.mjs';
import { DROP_MS } from './foot-walk.mjs';
import { HOP_AIR } from '../data/creature-tuliko.mjs';
import { strike_ps_set, strike_ps_clear } from '../state/strike.mjs';
import { sunk_height, drink_lean } from './creaturepose.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { WILD_FLINCH_MS, WILD_PLANTED_MS } from '../data/effects.mjs';

function one(sp, st, cell = -1) {
  const g = game_new();
  if (cell >= 0) game_set_cell(g, cell, 0);
  game_cr_clear(g);
  const i = game_cr_add(g, cr_spec({ id: 3, x: 4, y: 4, sp }));
  game_cr_state(g, i, st, 0);
  return { g, i, pl: game_here(g) };
}

test('idle poses bob her, alert, huddle, flight and a meal stand her still, a shake, a full belly and the glow jiggle her', () => {
  for (const st of [ST_IDLE, ST_WATCH, ST_SEEK]) assert.equal(wild_motion(one(SP_LOIKA, st).pl, 0), MOTION_BOB, 'state ' + st);
  for (const st of [ST_ALERT, ST_HUDDLE, ST_FLEE, ST_EAT]) assert.equal(wild_motion(one(SP_LOIKA, st).pl, 0), MOTION_STILL, 'state ' + st);
  for (const st of [ST_SHAKE, ST_FULL, ST_GLOW]) assert.equal(wild_motion(one(SP_LOIKA, st).pl, 0), MOTION_SHAKE, 'state ' + st);
});

test('a Tuikis settled for 3 quiet actions, or curled, stands still; a Loika with as many bobs on', () => {
  const tuikis = one(SP_TUIKIS, ST_IDLE);
  assert.equal(wild_motion(tuikis.pl, 0), MOTION_BOB);
  game_cr_calm(tuikis.g, 0, 3);
  assert.equal(wild_motion(tuikis.pl, 0), MOTION_STILL);
  assert.equal(wild_motion(one(SP_TUIKIS, ST_CURL).pl, 0), MOTION_STILL);
  const loika = one(SP_LOIKA, ST_IDLE);
  game_cr_calm(loika.g, 0, 6);
  assert.equal(wild_motion(loika.pl, 0), MOTION_BOB);
});

test('a habit stands her still through her tell, jiggles her for the first three beats of a shake and bobs her otherwise', () => {
  const shake = one(SP_LOIKA, ST_IDLE);
  game_cr_hab_start(shake.g, 0, HAB_SHAKE, 0, 2);
  assert.equal(wild_motion(shake.pl, 0), MOTION_STILL, 'tell');
  shake.pl.cr_hab_n[0] = 3;
  assert.equal(wild_motion(shake.pl, 0), MOTION_SHAKE, 'beat 1');
  shake.pl.cr_hab_n[0] = 5;
  assert.equal(wild_motion(shake.pl, 0), MOTION_BOB, 'beat 3');
  const calm = one(SP_LOIKA, ST_IDLE);
  game_cr_hab_start(calm.g, 0, HAB_CALM, 3, 2);
  assert.equal(wild_motion(calm.pl, 0), MOTION_STILL, 'calm beat 1');
  calm.pl.cr_hab_n[0] = 4;
  assert.equal(wild_motion(calm.pl, 0), MOTION_BOB, 'calm beat 2');
  const sleep = one(SP_LOIKA, ST_IDLE);
  game_cr_hab_start(sleep.g, 0, HAB_SLEEP, 2, 2);
  assert.equal(wild_motion(sleep.pl, 0), MOTION_BOB, 'sleep beat 0');
});

test('only a wild one idle, seeking, approaching, fleeing or watching slides in her step frames', () => {
  assert.equal(wild_steps(ST_IDLE), 1);
  assert.equal(wild_steps(ST_FLEE), 1);
  assert.equal(wild_steps(ST_EAT), 0);
  assert.equal(wild_steps(ST_SHAKE), 0);
});

test('a shaking wild one jiggles a pixel aside sixteen times a second, a still one never, and with less motion none does', () => {
  const shaking = one(SP_TUIKIS, ST_SHAKE);   // a plain Loika's shake is her signed frames, not a pixel
  const fx = fx_new();
  wild_sync(fx, shaking.g, 0, 1);
  assert.equal(wild_pose(fx, shaking.g, 0, 10, 1).dx, -1);
  assert.equal(wild_pose(fx, shaking.g, 0, 70, 1).dx, 1);
  assert.equal(wild_pose(fx, shaking.g, 0, 70, 0).dx, 0);
  const alert = one(SP_LOIKA, ST_ALERT);
  const fx_alert = fx_new();
  wild_sync(fx_alert, alert.g, 0, 1);
  for (let now = 0; now < 5000; now += 70) {
    const pose = wild_pose(fx_alert, alert.g, 0, now, 1);
    assert.deepEqual([pose.dx, pose.dy], [0, 0]);
  }
});

test('a Loika or a Tuikis fleeing in ST_FLEE shows her four flee frames, 100 ms each, only while she slides; then her walk or idle', () => {
  for (const sp of [SP_LOIKA, SP_TUIKIS]) {
    const dash = one(sp, ST_FLEE);
    const fx = fx_new();
    wild_sync(fx, dash.g, 0, 1);
    assert.equal(wild_pose(fx, dash.g, 0, 1000, 1).flee, -1, 'standing');
    game_cr_move(dash.g, 0, 6, 4, 1);
    wild_sync(fx, dash.g, 2000, 1);
    assert.equal(wild_pose(fx, dash.g, 0, 2000, 1).flee, Math.floor(2000 / 100) % 4);
    assert.equal(wild_pose(fx, dash.g, 0, 2100, 1).flee, Math.floor(2100 / 100) % 4);
    assert.equal(wild_pose(fx, dash.g, 0, 2000, 0).flee, -1, 'less motion');
    assert.equal(wild_pose(fx, dash.g, 0, 2400, 1).flee, -1, 'her slide is over');
    // the page redraws when this key changes: it must change when the dash ends, whatever her idle frame is then (else her last
    // flee frame stays on the screen until the next act)
    const slide = new Set();
    for (let t = 2000; t < 2170; t += 5) slide.add(wild_beat(fx, dash.g, t, 1));
    for (let t = 2200; t < 4400; t += 7) assert.equal(slide.has(wild_beat(fx, dash.g, t, 1)), false, 'after the slide at ' + t);
    const walk = one(sp, ST_IDLE);
    const fx_walk = fx_new();
    wild_sync(fx_walk, walk.g, 0, 1);
    game_cr_move(walk.g, 0, 6, 4, 1);
    wild_sync(fx_walk, walk.g, 2000, 1);
    assert.equal(wild_pose(fx_walk, walk.g, 0, 2000, 1).flee, -1, 'a walk is not a dash');
  }
});

test('an Untuva flinches WILD_FLINCH_MS when a strike is warned within 3 tiles, then idles; far, asleep, other kind: none', () => {
  const warn = (g, x, y) => strike_ps_set(g.strike, { cell: g.cell, x, y, at: g.acts + 1, peak: 0 });
  const near = one(SP_UNTUVA, ST_IDLE, 40);
  const fx = fx_new();
  wild_sync(fx, near.g, 0, 1);
  assert.equal(wild_pose(fx, near.g, 0, 100, 1).flinch, -1, 'no strike warned');
  warn(near.g, 6, 5);   // two tiles from her (4, 4)
  wild_sync(fx, near.g, 1000, 1);
  assert.equal(wild_pose(fx, near.g, 0, 1000, 1).flinch, 0, 'the moment it is warned');
  assert.equal(wild_pose(fx, near.g, 0, 1000 + WILD_FLINCH_MS - 1, 1).flinch, 0, 'held');
  assert.equal(wild_pose(fx, near.g, 0, 1000 + WILD_FLINCH_MS, 1).flinch, -1, 'then her idle, though the mark still waits');
  const keys = new Set();
  for (let t = 1000; t < 1000 + WILD_FLINCH_MS; t += 7) keys.add(wild_beat(fx, near.g, t, 1));
  for (let t = 1000 + WILD_FLINCH_MS; t < 4000; t += 7) assert.equal(keys.has(wild_beat(fx, near.g, t, 1)), false, 'redrawn when it ends');
  assert.equal(wild_pose(fx, near.g, 0, 1100, 0).flinch, -1, 'less motion: none');
  strike_ps_clear(near.g.strike, near.g.cell);
  wild_sync(fx, near.g, 5000, 1);
  warn(near.g, 6, 5);
  wild_sync(fx, near.g, 6000, 1);
  assert.equal(wild_pose(fx, near.g, 0, 6000, 1).flinch, 0, 'a second warned strike flinches again');
  const far = one(SP_UNTUVA, ST_IDLE, 40);
  warn(far.g, 8, 4);
  const fx_far = fx_new();
  wild_sync(fx_far, far.g, 0, 1);
  assert.equal(wild_pose(fx_far, far.g, 0, 0, 1).flinch, -1, 'four tiles off');
  for (const [sp, st] of [[SP_UNTUVA, ST_FULL], [SP_UNTUVA, ST_CURL], [SP_LOIKA, ST_IDLE], [SP_TUIKIS, ST_IDLE]]) {
    const other = one(sp, st, 40);
    warn(other.g, 5, 4);
    const fx_other = fx_new();
    wild_sync(fx_other, other.g, 0, 1);
    assert.equal(wild_pose(fx_other, other.g, 0, 0, 1).flinch, -1, 'kind ' + sp + ' state ' + st);
  }
});

test('a startled Azkon shows her setting frame, holds her planted one while she watches, and sets back through the first to idle', () => {
  const az = one(SP_AZKON, ST_IDLE);
  const fx = fx_new();
  const frame = (t, motion = 1) => wild_pose(fx, az.g, 0, t, motion).planted;
  wild_sync(fx, az.g, 0, 1);
  assert.equal(frame(100), -1, 'idle');
  game_cr_state(az.g, 0, ST_WATCH, 0);
  wild_sync(fx, az.g, 1000, 1);
  assert.equal(frame(1000), 0, 'the drop');
  assert.equal(frame(1000 + WILD_PLANTED_MS - 1), 0, 'set');
  assert.equal(frame(1000 + WILD_PLANTED_MS), 1, 'held');
  assert.equal(frame(9000), 1, 'held as long as she watches');
  assert.equal(frame(9000, 0), 1, 'less motion: the held frame only');
  assert.equal(frame(1000, 0), 1, 'less motion: no drop');
  const keys = new Set();
  for (let t = 1000; t < 1000 + WILD_PLANTED_MS; t += 7) keys.add(wild_beat(fx, az.g, t, 1));
  assert.equal(keys.has(wild_beat(fx, az.g, 1000 + WILD_PLANTED_MS, 1)), false, 'redrawn when the drop ends');
  game_cr_state(az.g, 0, ST_IDLE, 0);
  wild_sync(fx, az.g, 9500, 1);
  assert.equal(frame(9500), 0, 'letting go: the setting frame');
  assert.equal(frame(9500 + WILD_PLANTED_MS - 1), 0);
  assert.equal(frame(9500 + WILD_PLANTED_MS), -1, 'then her idle');
  assert.equal(frame(9500, 0), -1, 'less motion: none after');
  game_cr_state(az.g, 0, ST_WATCH, 0);
  wild_sync(fx, az.g, 20000, 1);
  game_cr_state(az.g, 0, ST_EAT, 0);
  wild_sync(fx, az.g, 20100, 1);
  assert.equal(frame(20100), -1, 'a meal is not a stance');
  for (const sp of [SP_LOIKA, SP_UNTUVA, SP_TUIKIS]) {
    const other = one(sp, ST_WATCH);
    const fx_other = fx_new();
    wild_sync(fx_other, other.g, 0, 1);
    assert.equal(wild_pose(fx_other, other.g, 0, 0, 1).planted, -1, 'kind ' + sp);
  }
});

test('an Azkon planted in rain (huddle) shows her setting frame, then holds her planted one; less motion: the held frame only', () => {
  const az = one(SP_AZKON, ST_IDLE);
  const fx = fx_new();
  wild_sync(fx, az.g, 0, 1);
  game_cr_state(az.g, 0, ST_HUDDLE, 0);
  wild_sync(fx, az.g, 1000, 1);
  const frame = (t, motion = 1) => wild_pose(fx, az.g, 0, t, motion).planted;
  assert.equal(frame(1000), 0);
  assert.equal(frame(1000 + WILD_PLANTED_MS), 1);
  assert.equal(frame(30000), 1);
  assert.equal(frame(1000, 0), 1);
});

test('a Wickle in tall grass (the ground or a grass prop) is drawn 4 px lower while she'
  + ' moves, not lowered while she keeps still; elsewhere and any other kind, none', () => {
  const lv = { grid: { width: 6, height: 6, tiles: new Uint8Array(36) }, cw: { prop_n: 1, prop_x: [3], prop_y: [2], prop_fam: [FAM_SWEEPS] } };
  lv.grid.tiles[4 * 6 + 1] = T_TALL;
  const at = (sp, x, y, step) => {
    const { i, pl } = one(sp, ST_IDLE);
    return wickle_drop(lv, pl, i, { x: (x + APRON) * TILE + 3, y: (y + APRON) * TILE, step });
  };
  assert.deepEqual([at(SP_WICKLE, 1, 4, -1), at(SP_WICKLE, 3, 2, -1), at(SP_WICKLE, 0, 0, -1)], [0, 0, 0]);
  assert.deepEqual([at(SP_WICKLE, 1, 4, 0), at(SP_WICKLE, 3, 2, 1), at(SP_WICKLE, 0, 0, 0)], [4, 4, 0]);
  assert.equal(at(SP_LOIKA, 1, 4, -1), 0);
});

test('a Wickle asleep curled in tall grass is not lowered, never sunk behind her clump; out of grass, none', () => {
  const lv = { grid: { width: 6, height: 6, tiles: new Uint8Array(36) }, cw: { prop_n: 0, prop_x: [], prop_y: [], prop_fam: [] } };
  lv.grid.tiles[4 * 6 + 1] = T_TALL;
  const { i, pl } = one(SP_WICKLE, ST_IDLE);
  const pose = (x, y, asleep) => ({ x: (x + APRON) * TILE + 3, y: (y + APRON) * TILE, step: -1, asleep });
  assert.equal(wickle_drop(lv, pl, i, pose(1, 4, 1)), 0);
  assert.equal(wickle_drop(lv, pl, i, pose(0, 0, 1)), 0);
  assert.equal(wickle_drop(lv, pl, i, pose(1, 4, 0)), 0);
});

test('a Wickle at a dew cup drinks, as the Tuikis and the Peplos do', () => {
  assert.ok(drinking_of(one(SP_WICKLE, ST_EAT).pl, 0));
  assert.ok(!drinking_of(one(SP_WICKLE, ST_IDLE).pl, 0));
});

test('a Wickle drawn lower in the grass loses the rows below her soles\' line; at a cup she is drawn 20 px nearer, both ways', () => {
  const pic = new Uint8Array(48 * 48);
  pic[10 * 48 + 5] = 1; pic[39 * 48 + 7] = 2;   // her top at row 10 and her soles' line under row 39
  assert.deepEqual([0, 4, 12].map((d) => sunk_height(pic, 48, { sink: 1, y: d })), [40, 36, 28]);
  for (const side of [-1, 1]) {
    const { i, pl } = one(SP_WICKLE, ST_EAT);
    const lv = { feat_n: 1, feat_kind: [FEAT_CUP], feat_x: [4 + side], feat_y: [4], cw: null };
    pl.cr_fid[i] = 0;
    assert.equal(drink_lean(lv, pl, i, { drink: 1, lean: 1, x: 0, y: 0 }).x, 20 * side);
    assert.equal(drink_lean(lv, pl, i, { drink: 1, lean: 0, x: 0, y: 0 }).x, 0 * side);
  }
});

test('a Peplos leans only toward a dew cup on the tile beside her, not one a corner away or far off', () => {
  const { i, pl } = one(SP_PEPLOS, ST_EAT);
  pl.cr_fid[i] = 0;
  const pose = { drink: 1, lean: 1, x: 0, y: 0 };
  const lv = (x, y) => ({ feat_n: 1, feat_kind: [FEAT_CUP], feat_x: [x], feat_y: [y], cw: null });
  assert.equal(drink_lean(lv(5, 4), pl, i, pose).x, 20);
  assert.equal(drink_lean(lv(3, 4), pl, i, pose).x, -20);
  assert.equal(drink_lean(lv(5, 3), pl, i, pose).x, 0);
  assert.equal(drink_lean(lv(9, 4), pl, i, pose).x, 0);
});

test('a Tuliko whose tile goes down a face is drawn the whole way on her drop picture; a step of one tile is not a drop', () => {
  const down = one(SP_TULIKO, ST_IDLE);
  const fx = fx_new();
  wild_sync(fx, down.g, 0, 1);
  game_cr_move(down.g, 0, 4, 4 + FACE_ROWS + 1, 0);
  wild_sync(fx, down.g, 1000, 1);
  const mid = wild_pose(fx, down.g, 0, 1000 + DROP_MS / 2, 1);
  assert.equal(mid.hop, HOP_AIR);
  const lip = (4 + APRON) * TILE, foot = (4 + FACE_ROWS + 1 + APRON) * TILE;
  assert.ok(mid.y > lip + TILE && mid.y < foot, 'she is between the lip and the foot: ' + mid.y);
  const done = wild_pose(fx, down.g, 0, 1000 + DROP_MS + 10, 1);
  assert.equal(done.hop, -1);
  assert.equal(done.y, foot);
  const step = one(SP_TULIKO, ST_IDLE);
  const fx_step = fx_new();
  wild_sync(fx_step, step.g, 0, 1);
  game_cr_move(step.g, 0, 4, 5, 0);
  wild_sync(fx_step, step.g, 1000, 1);
  assert.equal(wild_pose(fx_step, step.g, 0, 1100, 1).hop, -1);
});

test('her partner at his heel plays the wild one\'s own walk frames', () => {
  assert.equal(walk_frame_of(0, 85 * 7, -1), 4 + (7 % 6));   // a Loika steps on her six walk frames, one each 85 ms
  assert.equal(walk_frame_of(16, 0, -1), 4);                 // the Wickle: her lean pair, idle between, one each 55 ms
  assert.equal(walk_frame_of(16, 55, -1), 0);
  assert.equal(walk_frame_of(16, 110, -1), 5);
  assert.equal(walk_frame_of(19, 75 * 2, -1), 6);            // the Tuliko: her pictures 4 to 9, one each 75 ms
});
