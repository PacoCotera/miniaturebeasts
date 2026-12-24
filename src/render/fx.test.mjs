// Unit tests of the effects: each event of the loop makes what its row says, where it says, and what has played out is dropped. Run: node --test src/render/fx.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fx_new, fx_events, fx_expire, fx_live, fx_bump_dx, wild_sync, wild_pose, wild_beat, wild_sliding, FLOAT_POD, fx_snapshot, fx_sweep,
  fx_strike, fx_mapflash,
} from './fx.mjs';
import { fx_draw } from './fx-draw.mjs';
import { port_of } from './blit.mjs';
import { game_new, game_set_pos, game_set_facing, game_emit, game_events_clear, game_here } from '../state/game.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { EV_MOVED, EV_REFUSED, EV_CALLED, EV_TOOK, EV_TOOK_POD, EV_PUSHED, EV_TOOK_LEFT, EV_FED, EV_TOOK_HER, EV_PLATE_LOST,
  EV_HEARD } from '../data/codes.mjs';
import { RING_HEARD_MS } from '../data/ring.mjs';
import { MAT_S, MAT_D, FEAT_SLAB, UNDER_MAT, UNDER_NONE } from '../data/hold.mjs';
import { PLATE_BLINK_MS } from '../data/strike.mjs';
import { DIR_RIGHT, FEAT_BUSH } from '../data/walk.mjs';
import { VIEW_W, VIEW_H, TILE, APRON, PAWN_DX, EDGE_M } from '../data/walk.mjs';
import { BURST_MS, BURST_FRAME_MS, FLASH_MS, FLOAT_MS, GLINT_MS, BUMP_MS, PULSE_MS, FX_NOTHING, WILD_TWEEN_MS, FX_MAPFLASH_MAX, WILD_ALERT_MS }
  from '../data/effects.mjs';
import { MAPSTRIKE_MS, MAPFLASH_MS } from '../data/map.mjs';
import { game_cr_clear, game_cr_add } from '../state/creature.mjs';
import { game_cr_move, game_cr_state } from '../state/creature-turn.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { SP_TUIKIS, SP_AZKON, SP_RUPAR, SP_WICKLE, SP_TULIKO } from '../data/species.mjs';
import { ST_EAT, ST_ALERT, ST_SHAKE, ST_SEEK, ST_IDLE } from '../data/creatures.mjs';
import { eat_vector, near_code, LEAN_TULIKO } from './eat-fruit.mjs';
import { ghost_of } from './wild-motion.mjs';
import { night_eat_set } from '../state/night.mjs';
import { fruit_add, fruit_remove } from '../state/fruit.mjs';
import { game_cr_fid, game_cr_face } from '../state/creature-turn.mjs';

const blocked = Uint8Array.from([0, 1]);
function field(w, h, feats) {
  const p = place_hand(w, h);
  for (const f of feats || []) place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
  return level_make(p, blocked);
}
const ART = { glint: { width: 3, height: 3, pixels: Uint16Array.from([FX_NOTHING, 43, FX_NOTHING, 43, 43, 43, FX_NOTHING, 43, FX_NOTHING]) } };

function press(g, lv, fx, now, motion, make) {
  game_events_clear(g);
  make(g);
  fx_events(fx, g, lv, { now, motion, reach: 7 });
}

test('a take of fruit bursts at its bush; with less motion asked for nothing bursts', () => {
  const lv = field(20, 20, [{ kind: FEAT_BUSH, id: 0, x: 6, y: 5 }]);
  const g = game_new();
  game_set_pos(g, 5, 5);
  const fx = fx_new();
  press(g, lv, fx, 1000, 1, (gg) => game_emit(gg, EV_TOOK, 0, 0));
  assert.equal(fx.burst_n, 1);
  assert.deepEqual([fx.burst_x[0], fx.burst_y[0], fx.burst_at[0]], [6, 5, 1000]);
  const still = fx_new();
  press(g, lv, still, 1000, 0, (gg) => game_emit(gg, EV_TOOK, 0, 0));
  assert.equal(still.burst_n, 0);
});

test('a pod taken bursts and floats a pod over the tile he faces; what a slab left floats its +N and rings its counter', () => {
  const lv = field(20, 20);
  const g = game_new();
  game_set_pos(g, 5, 5);
  game_set_facing(g, DIR_RIGHT);
  const fx = fx_new();
  press(g, lv, fx, 500, 1, (gg) => game_emit(gg, EV_TOOK_POD, 0, 0));
  assert.deepEqual([fx.burst_x[0], fx.burst_y[0], fx.float_x[0], fx.float_y[0], fx.float_k[0]], [6, 5, 6, 5, FLOAT_POD]);
  press(g, lv, fx, 600, 1, (gg) => game_emit(gg, EV_TOOK_LEFT, MAT_S, 3));
  assert.equal(fx.float_n, 2);
  assert.deepEqual([fx.float_k[1], fx.float_v[1]], [MAT_S, 3]);
  assert.equal(fx.pop_at[MAT_S], 600);
  assert.equal(fx.pop_at[MAT_D], -1);
  press(g, lv, fx, 700, 1, (gg) => game_emit(gg, EV_TOOK_LEFT, MAT_D, 0));
  assert.equal(fx.float_n, 2, 'nothing taken, nothing floats');
  press(g, lv, fx, 800, 1, (gg) => game_emit(gg, EV_TOOK_HER, 4, 0));
  assert.equal(fx.float_n, 3);
});

test('a pushed slab bursts and glints on the ground it left when something lay under it, and not at all when nothing did', () => {
  const lv = field(20, 20, [{ kind: FEAT_SLAB, id: 0, x: 6, y: 5 }]);
  const g = game_new();
  game_set_pos(g, 5, 5);
  game_set_facing(g, DIR_RIGHT);
  const here = game_here(g);
  here.slab.moved[0] = 1; here.slab.x[0] = 7; here.slab.y[0] = 5;
  const fx = fx_new();
  press(g, lv, fx, 100, 1, (gg) => game_emit(gg, EV_PUSHED, 0, UNDER_MAT));
  assert.deepEqual([fx.burst_x[0], fx.burst_y[0], fx.glint_x[0], fx.glint_y[0]], [6, 5, 6, 5]);
  assert.deepEqual([fx.glide.from_x, fx.glide.to_x, fx.glide.from_y, fx.glide.to_y], [(6 + APRON) * TILE, (7 + APRON) * TILE, (5 + APRON) * TILE, (5 + APRON) * TILE]);
  const bare = fx_new();
  press(g, lv, bare, 100, 1, (gg) => game_emit(gg, EV_PUSHED, 0, UNDER_NONE));
  assert.deepEqual([bare.burst_n, bare.glint_n], [0, 0]);
  assert.deepEqual([bare.glide.from_x, bare.glide.to_x], [(6 + APRON) * TILE, (7 + APRON) * TILE]);
});

test('a step, a feeding without her in the place and the other events make nothing; a refusal bumps and the Call rings', () => {
  const lv = field(20, 20);
  const g = game_new();
  game_set_pos(g, 5, 5);
  const fx = fx_new();
  press(g, lv, fx, 100, 1, (gg) => { game_emit(gg, EV_MOVED, 6, 5); game_emit(gg, EV_FED, 99, 0); });
  assert.equal(fx_live(fx, 100), 0);
  press(g, lv, fx, 200, 1, (gg) => game_emit(gg, EV_REFUSED, 1, 0));
  assert.equal(fx.bump_at, 200);
  assert.ok(fx_bump_dx(fx, 200) === -1 && fx_bump_dx(fx, 240) === 1 && fx_bump_dx(fx, 200 + BUMP_MS) === 0);
  press(g, lv, fx, 300, 1, (gg) => game_emit(gg, EV_CALLED, 12, 0));
  assert.equal(fx.pulse_at, 300);
  assert.equal(fx.pulse_r, 7);
});

test('the Call makes the corner map flash for three frames of the burst\'s rate; with less motion it makes none', () => {
  const lv = field(20, 20);
  const g = game_new();
  game_set_pos(g, 5, 5);
  const fx = fx_new();
  press(g, lv, fx, 500, 1, (gg) => game_emit(gg, EV_CALLED, 12, 0));
  assert.equal(fx.flash_at, 500);
  assert.equal(FLASH_MS, 3 * BURST_FRAME_MS);
  fx_expire(fx, 500 + FLASH_MS - 1);
  assert.equal(fx.flash_at, 500, 'still flashing in the last frame');
  assert.equal(fx_live(fx, 500 + FLASH_MS - 1), 1);
  fx_expire(fx, 500 + FLASH_MS);
  assert.equal(fx.flash_at, -1, 'over after three frames');
  const steady = fx_new();
  press(g, lv, steady, 500, 0, (gg) => game_emit(gg, EV_CALLED, 12, 0));
  assert.equal(steady.flash_at, -1, 'no flash with less motion');
  press(g, lv, steady, 600, 1, (gg) => game_emit(gg, EV_MOVED, 6, 5));
  assert.equal(steady.flash_at, -1, 'a step flashes nothing');
});

test('a plate lost starts its blink in the top bar (the same with less motion asked for) and it is dropped after 700 ms', () => {
  const lv = field(20, 20);
  const g = game_new();
  const fx = fx_new();
  press(g, lv, fx, 1000, 0, (gg) => game_emit(gg, EV_PLATE_LOST, 2, 3));
  assert.deepEqual([fx.plate_at, fx.plate_i], [1000, 2]);
  assert.equal(fx_live(fx, 1100), 1);
  fx_expire(fx, 1000 + PLATE_BLINK_MS - 1);
  assert.equal(fx.plate_at, 1000);
  fx_expire(fx, 1000 + PLATE_BLINK_MS);
  assert.equal(fx.plate_at, -1);
});

test('what has played out is dropped on its time', () => {
  const lv = field(20, 20);
  const g = game_new();
  game_set_pos(g, 5, 5);
  const fx = fx_new();
  press(g, lv, fx, 0, 1, (gg) => { game_emit(gg, EV_TOOK_POD, 0, 0); game_emit(gg, EV_CALLED, 0, 0); });
  fx_expire(fx, BURST_MS - 1);
  assert.equal(fx.burst_n, 1);
  fx_expire(fx, BURST_MS);
  assert.equal(fx.burst_n, 0);
  assert.equal(fx.pulse_at, -1, 'the pulse is 300 ms');
  assert.equal(fx.float_n, 1);
  fx_expire(fx, FLOAT_MS);
  assert.equal(fx.float_n, 0);
  assert.equal(fx_live(fx, FLOAT_MS), 0);
  assert.ok(PULSE_MS < BURST_MS && GLINT_MS < FLOAT_MS);
});

test('a burst is four frames: a cream ring, then a dashed amber one, and it is painted inside the view', () => {
  const lv = field(20, 20);
  const g = game_new();
  game_set_pos(g, 5, 5);
  game_set_facing(g, DIR_RIGHT);
  const fx = fx_new();
  press(g, lv, fx, 0, 1, (gg) => game_emit(gg, EV_TOOK_POD, 0, 0));
  const cam = { x: 0, y: 0 };
  const a = new Uint8Array(VIEW_W * VIEW_H);
  fx_draw(port_of(a, cam), fx, ART, 0);
  const cx = (6 + APRON) * TILE + (TILE >> 1);
  const cy = (5 + APRON) * TILE + (TILE >> 1);
  assert.equal(a[cy * VIEW_W + cx + 8], 43, 'the first ring is cream at 8');
  const b = new Uint8Array(VIEW_W * VIEW_H);
  fx_draw(port_of(b, cam), fx, ART, 170);
  assert.ok(b.some((v) => v === 40) && !b.some((v) => v === 43), 'the third frame is amber only');
  const c = new Uint8Array(VIEW_W * VIEW_H);
  fx_draw(port_of(c, cam), fx, ART, BURST_MS);
  assert.equal(c.reduce((s, v) => s + v, 0), 0, 'nothing is left after its time');
});

test('a glint is the signed piece at the tile, after its delay', () => {
  const lv = field(20, 20, [{ kind: FEAT_BUSH, id: 0, x: 3, y: 3 }]);
  const g = game_new();
  game_set_pos(g, 5, 5);
  const fx = fx_new();
  press(g, lv, fx, 0, 1, () => {});
  fx.glint_x[0] = 6; fx.glint_y[0] = 5; fx.glint_at[0] = 350; fx.glint_n = 1;
  const a = new Uint8Array(VIEW_W * VIEW_H);
  fx_draw(port_of(a, { x: 0, y: 0 }), fx, ART, 100);
  assert.equal(a.reduce((s, v) => s + v, 0), 0, 'not yet');
  fx_draw(port_of(a, { x: 0, y: 0 }), fx, ART, 400);
  assert.equal(a.reduce((s, v) => s + v, 0), 43 * 5);
});

test('a wild one slides to her new tile in 170 ms with her step frames, stands with a bob, and stands still with less motion', () => {
  const g = game_new();
  game_cr_clear(g);
  const i = game_cr_add(g, cr_spec({ id: 7, x: 4, y: 4 }));
  const fx = fx_new();
  wild_sync(fx, g, 0, 1);
  let p = wild_pose(fx, g, i, 1000, 1);
  assert.equal(p.x, (4 + APRON) * TILE);
  assert.equal(p.step, -1);
  game_cr_move(g, i, 6, 4, 1);
  wild_sync(fx, g, 2000, 1);
  p = wild_pose(fx, g, i, 2000, 1);
  assert.deepEqual([p.x, p.step], [(4 + APRON) * TILE, 0]);
  assert.equal(wild_sliding(fx, 2050), 1);
  p = wild_pose(fx, g, i, 2000 + WILD_TWEEN_MS / 2, 1);
  assert.deepEqual([p.x, p.step], [(5 + APRON) * TILE, 1]);
  p = wild_pose(fx, g, i, 2000 + WILD_TWEEN_MS, 1);
  assert.deepEqual([p.x, p.step], [(6 + APRON) * TILE, -1]);
  assert.equal(wild_sliding(fx, 2000 + WILD_TWEEN_MS), 0);
  const still = wild_pose(fx, g, i, 2000 + WILD_TWEEN_MS, 0);
  assert.deepEqual([still.x, still.step, still.dy], [(6 + APRON) * TILE, -1, 0]);
  for (let t = 5000; t < 7000; t += 50) assert.equal(wild_pose(fx, g, i, t, 1).dy, 0, 'her game frames take the bob\'s place');
  const other = game_cr_add(g, cr_spec({ id: 8, x: 8, y: 8, sp: 3 }));
  wild_sync(fx, g, 2000 + WILD_TWEEN_MS, 1);
  let seen0 = 0;
  let seen1 = 0;
  for (let t = 5000; t < 7000; t += 50) { if (wild_pose(fx, g, other, t, 1).dy === 0) seen0 += 1; else seen1 += 1; }
  assert.ok(seen0 > 0 && seen1 > 0, 'another kind bobs');
  assert.equal(wild_beat(fx, g, 5000, 0), 0);
  assert.ok(PAWN_DX > 0);
});

test('a Loika\'s game frames: four idle ones a beat (417 ms), six walk ones a half step (85 ms), no bob', () => {
  const g = game_new();
  game_cr_clear(g);
  const i = game_cr_add(g, cr_spec({ id: 0, x: 4, y: 4 }));
  const fx = fx_new();
  wild_sync(fx, g, 0, 1);
  const idles = new Set();
  for (let t = 5000; t < 7500; t += 50) idles.add(wild_pose(fx, g, i, t, 1).idle);
  assert.deepEqual([...idles].sort(), [0, 1, 2, 3]);
  const first = wild_pose(fx, g, i, 5000, 1);
  assert.equal(first.game, 1);
  assert.ok(first.at < 4);
  assert.equal(first.bob, 1);
  assert.equal(wild_pose(fx, g, i, 5000, 1).frame, wild_pose(fx, g, i, 5416, 1).frame);
  assert.equal(wild_pose(fx, g, i, 5000, 1).frame, (wild_pose(fx, g, i, 5417, 1).frame + 3) & 3);
  game_cr_move(g, i, 6, 4, 1);
  wild_sync(fx, g, 8500, 1);
  const a = wild_pose(fx, g, i, 8500, 1).at;
  const b = wild_pose(fx, g, i, 8585, 1).at;
  assert.ok(a >= 4 && a < 10);
  assert.equal(b - 4, (a - 4 + 1) % 6);
  assert.ok(wild_pose(fx, g, i, 8500 + WILD_TWEEN_MS, 1).at < 4);
});

test('an Untuva draws her game frames as a Loika does (idle a beat, walk a half step) and eats in her four eat frames, '
  + 'but has no alert or shake picture', () => {
  const g = game_new();
  game_cr_clear(g);
  const i = game_cr_add(g, cr_spec({ id: 0, x: 4, y: 4, sp: 2 }));
  const eater = game_cr_add(g, cr_spec({ id: 1, x: 6, y: 6, sp: 2, st: ST_EAT }));
  const fx = fx_new();
  wild_sync(fx, g, 5000, 1);
  const idles = new Set(), eaten = [];
  for (let t = 5000; t < 7500; t += 50) {
    const pose = wild_pose(fx, g, i, t, 1);
    idles.add(pose.idle);
    assert.deepEqual([pose.game, pose.dy, pose.eat, pose.alert, pose.shake], [1, 0, -1, -1, -1]);
    const eating = wild_pose(fx, g, eater, t, 1);
    assert.deepEqual([eating.alert, eating.shake], [-1, -1]);
    if (eaten[eaten.length - 1] !== eating.eat) eaten.push(eating.eat);
  }
  assert.deepEqual(eaten, [0, 1, 2, 3], 'once through, in order, the last held');
  assert.deepEqual([...idles].sort(), [0, 1, 2, 3]);
  game_cr_move(g, i, 6, 4, 1);
  wild_sync(fx, g, 8500, 1);
  const a = wild_pose(fx, g, i, 8500, 1).at;
  assert.ok(a >= 4 && a < 10);
  assert.equal(wild_pose(fx, g, i, 8585, 1).at - 4, (a - 4 + 1) % 6);
});

test('a Tuikis at a cup drinks: idle, down, low held, up on her last action, leaning in and out; no alert or shake picture', () => {
  const g = game_new();
  game_cr_clear(g);
  const drinker = game_cr_add(g, cr_spec({ id: 1, x: 6, y: 6, sp: SP_TUIKIS, st: ST_EAT, timer: 2 }));
  const alert = game_cr_add(g, cr_spec({ id: 2, x: 8, y: 8, sp: SP_TUIKIS, st: ST_ALERT }));
  const fx = fx_new();
  wild_sync(fx, g, 5000, 1);
  const drunk = [];
  let last_lean = 0;
  for (let t = 5000; t < 7500; t += 50) {
    const drinking = wild_pose(fx, g, drinker, t, 1);
    assert.deepEqual([drinking.alert, drinking.shake, drinking.eat], [-1, -1, -1]);
    if (drunk[drunk.length - 1] !== drinking.drink) drunk.push(drinking.drink);
    assert.ok(drinking.lean >= last_lean && drinking.lean <= 1, 'the lean only grows while she drinks');
    last_lean = drinking.lean;
    const other = wild_pose(fx, g, alert, t, 1);
    assert.deepEqual([other.eat, other.drink, other.alert, other.shake], [-1, -1, -1, -1]);
  }
  assert.deepEqual(drunk, [-1, 0, 1], 'her idle, down, then low held');
  assert.equal(last_lean, 1);
  game_here(g).cr_t[drinker] = 1;
  wild_sync(fx, g, 7500, 1);
  assert.deepEqual([wild_pose(fx, g, drinker, 7500, 1).drink, wild_pose(fx, g, drinker, 7500, 1).lean], [2, 1]);
  const out = wild_pose(fx, g, drinker, 7500 + 417, 1);
  assert.deepEqual([out.drink, out.lean], [2, 0], 'the lean eases out over the up frame');
  const still = wild_pose(fx, g, drinker, 7600, 0);
  assert.deepEqual([still.drink, still.lean], [1, 1], 'less motion holds the low frame');
});

test('an Azkon eating fruit beside her, from any of the eight tiles, plays her clip once through, leaned so her mouth meets it, '
  + 'after an earlier step and though the rules end her meal first', () => {
  const lean = (face, code) => { const v = { x: 0, y: 0 }; eat_vector(face, code, v); return [v.x, v.y]; };
  assert.deepEqual([lean(1, near_code(1, 0)), lean(-1, near_code(-1, 0))], [[19, 0], [-36, 0]], 'the two straight cases of before');
  assert.deepEqual([lean(1, near_code(1, -1)), lean(-1, near_code(-1, 1)), lean(1, near_code(0, 1))], [[19, -48], [-36, 48], [-29, 48]]);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, 1], [-1, -1]]) {
    const g = game_new();
    game_cr_clear(g);
    const azkon = game_cr_add(g, cr_spec({ id: 5, x: 5, y: 6, sp: SP_AZKON, st: ST_IDLE }));
    const fx = fx_new();
    wild_sync(fx, g, 100, 1);
    game_cr_move(g, azkon, 6, 6, 1);
    wild_sync(fx, g, 200, 1);   // she stepped, long before: her slide's ends stay apart
    fruit_add(game_here(g).fruit, 6 + dx, 6 + dy, 0);
    wild_sync(fx, g, 20000, 1);   // the fruit lies beside her; she has not set out
    fruit_remove(game_here(g).fruit, 0);
    game_cr_state(g, azkon, ST_EAT, 2);
    if (dx !== 0) game_cr_face(g, azkon, dx);
    wild_sync(fx, g, 20100, 1);
    const seen = [];
    for (let t = 20100; t < 20100 + 5 * 417; t += 40) {
      if (t >= 20100 + 417) game_cr_state(g, azkon, ST_IDLE, 0);   // the rules end her meal before her clip does
      wild_sync(fx, g, t, 1);
      const pose = wild_pose(fx, g, azkon, t, 1);
      assert.equal(pose.ghost, pose.eat >= 0 && pose.eat <= 1 ? near_code(dx, dy) : 0, 'her fruit lies on its tile until her bite');
      if (pose.eat >= 0) seen.push([pose.eat, pose.lean]);
      if (t === 20520) assert.equal(wild_pose(fx, g, azkon, t, 0).lean, 1, 'less motion holds it');
    }
    assert.deepEqual([...new Set(seen.map((one) => one[0]))], [0, 1, 2, 3], 'her four frames once through, from her first');
    assert.equal(Math.max(...seen.map((one) => one[1])), 1);
    assert.ok(seen[seen.length - 1][1] < 0.3, 'back on her tile over her last frame');
    wild_sync(fx, g, 20100 + 417 * 5, 1);
    assert.equal(wild_pose(fx, g, azkon, 20100 + 417 * 5, 1).eat, -1, 'her clip over, she stands');
  }
  // a new creature in a slot starts clean: a stale up bit of the one before it is not hers
  const g = game_new();
  game_cr_clear(g);
  const fx = fx_new();
  fx.wild_eating = 0x10001;
  fx.wild_alerted = 0x10001;
  game_cr_add(g, cr_spec({ id: 9, x: 6, y: 6, sp: SP_TUIKIS }));
  wild_sync(fx, g, 1000, 1);
  assert.deepEqual([fx.wild_eating, fx.wild_alerted], [0, 0]);
});

test('a Rupar eats in her four eat frames, once through in order, and has no alert or shake picture', () => {
  const g = game_new();
  game_cr_clear(g);
  const eater = game_cr_add(g, cr_spec({ id: 1, x: 6, y: 6, sp: SP_RUPAR, st: ST_EAT }));
  const alert = game_cr_add(g, cr_spec({ id: 2, x: 8, y: 8, sp: SP_RUPAR, st: ST_ALERT }));
  const fx = fx_new();
  wild_sync(fx, g, 5000, 1);
  const eaten = [];
  for (let t = 5000; t < 7500; t += 50) {
    const eating = wild_pose(fx, g, eater, t, 1);
    assert.deepEqual([eating.alert, eating.shake], [-1, -1]);
    if (eaten[eaten.length - 1] !== eating.eat) eaten.push(eating.eat);
    const other = wild_pose(fx, g, alert, t, 1);
    assert.deepEqual([other.eat, other.alert, other.shake], [-1, -1, -1]);
  }
  assert.deepEqual(eaten, [0, 1, 2, 3], 'once through, in order, the last held');
});

test('two wild ones keep their own beat (id moves it on by 0.37 of a beat)', () => {
  const g = game_new();
  game_cr_clear(g);
  const a = game_cr_add(g, cr_spec({ id: 1, x: 3, y: 3 }));
  const b = game_cr_add(g, cr_spec({ id: 2, x: 5, y: 3 }));
  const c = game_cr_add(g, cr_spec({ id: 1, x: 3, y: 5, sp: 3 }));
  const d = game_cr_add(g, cr_spec({ id: 2, x: 5, y: 5, sp: 3 }));
  const fx = fx_new();
  wild_sync(fx, g, 0, 1);
  let apart = 0;
  let bobs = 0;
  for (let t = 0; t < 2000; t += 20) {
    if (wild_pose(fx, g, a, t, 1).idle !== wild_pose(fx, g, b, t, 1).idle) apart += 1;
    if (wild_pose(fx, g, c, t, 1).dy !== wild_pose(fx, g, d, t, 1).dy) bobs += 1;
  }
  assert.ok(apart > 0, 'two Loikas have their own idle frame');
  assert.ok(bobs > 0, 'two of another kind have their own bob');
});

test('the Call lifts the veil behind its ring: a tile it lifted shows once the ring has reached it, the rest stay under', () => {
  const g = game_new();
  game_set_pos(g, 10, 10);
  const w = 20;
  const h = 20;
  const stride = w + 2 * EDGE_M;
  const far = new Uint8Array(stride * (h + 2 * EDGE_M)).fill(1);   // all under the veil
  const fx = fx_new();
  fx_snapshot(fx, g, far);
  const at = (x, y) => (y + EDGE_M) * stride + x + EDGE_M;
  for (const [x, y] of [[10, 10], [13, 10], [17, 10], [10, 4]]) far[at(x, y)] = 0;   // the Call lifted these
  fx.pulse_at = 1000;
  fx.pulse_x = 10;
  fx.pulse_y = 10;
  fx.pulse_r = 7;
  const swept = (now) => {
    const f = far.slice();
    fx_sweep(fx, g, { pixels: f, width: w, height: h }, now);
    return [[10, 10], [13, 10], [17, 10], [10, 4]].map(([x, y]) => f[at(x, y)]);
  };
  assert.deepEqual(swept(1000), [0, 1, 1, 1], 'at the start only the explorer\'s own tile');
  assert.deepEqual(swept(1000 + 150), [0, 0, 1, 1], 'half way out the ring is 3.5 tiles: 3 away is in, 7 is not');
  assert.deepEqual(swept(1000 + 299), [0, 0, 0, 0], 'at its end it has reached them all');
  assert.deepEqual(swept(1000 + PULSE_MS), [0, 0, 0, 0], 'afterwards nothing is held back');
  const other = fx_new();
  fx_snapshot(other, g, far.fill(1));
  other.pulse_at = 1000;
  const copy = far.slice();
  fx_sweep(other, g, { pixels: copy, width: w, height: h }, 1000);
  assert.deepEqual(copy, far, 'a tile that was lifted before the Call is never put back');
});

test('a strike that landed on the map is kept with its cell for 380 ms, then dropped', () => {
  const fx = fx_new();
  fx_strike(fx, 77, 1000);
  assert.equal(fx.strike_cell, 77);
  fx_expire(fx, 1000 + MAPSTRIKE_MS - 1);
  assert.equal(fx.strike_at, 1000);
  fx_expire(fx, 1000 + MAPSTRIKE_MS);
  assert.equal(fx.strike_at, -1);
});

test('the band\'s flashes are kept in order for 300 ms each, the oldest dropped first, and no more than the room holds', () => {
  const fx = fx_new();
  fx_mapflash(fx, 20, 1000);
  fx_mapflash(fx, 21, 1200);
  assert.equal(fx.mapflash_n, 2);
  fx_expire(fx, 1000 + MAPFLASH_MS);
  assert.equal(fx.mapflash_n, 1);
  assert.equal(fx.mapflash_cell[0], 21);
  assert.equal(fx.mapflash_at[0], 1200);
  fx_expire(fx, 1200 + MAPFLASH_MS);
  assert.equal(fx.mapflash_n, 0);
  for (let i = 0; i < FX_MAPFLASH_MAX + 2; i++) fx_mapflash(fx, i, 5000);
  assert.equal(fx.mapflash_n, FX_MAPFLASH_MAX);
});

test('a wild one that hears him turns the carry ring to its heard picture for a beat, with or without motion; not one elsewhere', () => {
  const lv = field(20, 20);
  const g = game_new();
  game_cr_clear(g);
  game_cr_add(g, cr_spec({ id: 7, x: 4, y: 4 }));
  const fx = fx_new();
  press(g, lv, fx, 100, 1, (gg) => game_emit(gg, EV_HEARD, 99, 0));
  assert.equal(fx.ring_heard_at, -1, 'no Loika 99 here');
  press(g, lv, fx, 200, 0, (gg) => game_emit(gg, EV_HEARD, 7, 0));
  assert.equal(fx.ring_heard_at, 200, 'it is news, not motion');
  assert.equal(fx_live(fx, 200), 1);
  fx_expire(fx, 200 + RING_HEARD_MS - 1);
  assert.equal(fx.ring_heard_at, 200);
  fx_expire(fx, 200 + RING_HEARD_MS);
  assert.equal(fx.ring_heard_at, -1);
  assert.equal(fx_live(fx, 200 + RING_HEARD_MS), 0);
});

test('a Loika eating plays her four eat frames once through, one each 417 ms, the last held; a Loika not eating has none', () => {
  const g = game_new();
  game_cr_clear(g);
  const eater = game_cr_add(g, cr_spec({ id: 0, x: 4, y: 4, st: ST_EAT }));
  const idle = game_cr_add(g, cr_spec({ id: 1, x: 6, y: 6 }));
  const azkon = game_cr_add(g, cr_spec({ id: 2, x: 8, y: 8, sp: SP_AZKON, st: ST_EAT }));
  const fx = fx_new();
  wild_sync(fx, g, 5000, 1);
  const frames = [];
  for (let t = 5000; t < 7500; t += 50) {
    const f = wild_pose(fx, g, eater, t, 1).eat;
    if (frames[frames.length - 1] !== f) frames.push(f);
    assert.equal(wild_pose(fx, g, idle, t, 1).eat, -1);
    const bare = wild_pose(fx, g, azkon, t, 1);
    assert.deepEqual([bare.drink, bare.lean, bare.ghost], [-1, 0, 0], 'an Azkon eating with no fruit beside her does not lean');
  }
  const fed = game_cr_add(g, cr_spec({ id: 3, x: 10, y: 10 }));
  assert.equal(wild_pose(fx, g, fed, 5000, 1).eat, -1);
  night_eat_set(g.night, 3, 2);
  assert.ok(wild_pose(fx, g, fed, 5000, 1).eat >= 0, 'fed from his hand');
  assert.deepEqual(frames, [0, 1, 2, 3], 'once through, in order, the last held');
  assert.equal(wild_pose(fx, g, eater, 5000, 0).eat, 2, 'without motion she holds the bow');
});

test('a Loika alert plays alert-0 for 417 ms, then alert-1; a shake plays shake-0 to 3 each 170 ms; other kinds have none', () => {
  const g = game_new();
  game_cr_clear(g);
  const idle = game_cr_add(g, cr_spec({ id: 0, x: 4, y: 4 }));
  const fx = fx_new();
  wild_sync(fx, g, 1000, 1);
  assert.deepEqual([wild_pose(fx, g, idle, 5000, 1).alert, wild_pose(fx, g, idle, 5000, 1).shake], [-1, -1]);
  const alert = game_cr_add(g, cr_spec({ id: 1, x: 6, y: 6, st: ST_ALERT }));
  const shaker = game_cr_add(g, cr_spec({ id: 2, x: 8, y: 8, st: ST_SHAKE }));
  const tuikis = game_cr_add(g, cr_spec({ id: 3, x: 10, y: 10, sp: SP_TUIKIS, st: ST_ALERT }));
  wild_sync(fx, g, 5000, 1);
  const at = (t) => wild_pose(fx, g, alert, t, 1).alert;
  assert.deepEqual([at(5000), at(5416), at(5417), at(9000)], [0, 0, 1, 1]);
  assert.equal(wild_pose(fx, g, alert, 5000, 0).alert, 1, 'without motion she holds the second');
  assert.equal(wild_pose(fx, g, tuikis, 5000, 1).alert, -1);
  const frames = [];
  for (let t = 5000; t < 5000 + 170 * 9; t += 10) {
    const p = wild_pose(fx, g, shaker, t, 1);
    assert.equal(p.dx, 0, 'her frames carry the sway');
    if (frames[frames.length - 1] !== p.shake) frames.push(p.shake);
  }
  assert.ok(frames.length >= 8 && frames.every((f, k) => k === 0 || f === ((frames[k - 1] + 1) & 3)), 'in order: ' + frames);
  assert.equal(wild_pose(fx, g, shaker, 5000, 0).shake, -1);
  assert.notEqual(wild_beat(fx, g, 5000, 1), wild_beat(fx, g, 5000 + WILD_ALERT_MS, 1), 'the page redraws when a frame changes');
  wild_sync(fx, g, 20000, 1);
  game_here(g).cr_st[alert] = 0;
  wild_sync(fx, g, 20100, 1);
  assert.equal(wild_pose(fx, g, alert, 20100, 1).alert, -1);
});

test('the Azkon is drawn from her game frames, idle four and walk six, has her own four eat frames, '
  + 'but none of the Loika\'s alert or shake', () => {
  const g = game_new();
  game_cr_clear(g);
  const i = game_cr_add(g, cr_spec({ id: 0, x: 4, y: 4, sp: SP_AZKON }));
  const fx = fx_new();
  wild_sync(fx, g, 0, 1);
  const idles = new Set();
  for (let t = 5000; t < 7500; t += 50) idles.add(wild_pose(fx, g, i, t, 1).idle);
  assert.deepEqual([...idles].sort(), [0, 1, 2, 3]);
  assert.equal(wild_pose(fx, g, i, 5000, 1).game, 1);
  game_cr_state(g, i, ST_EAT, 0);
  const eating = wild_pose(fx, g, i, 5000, 1);
  assert.deepEqual([eating.eat, eating.alert, eating.shake], [0, -1, -1]);
});

test('an Azkon who notices him inside her clip does not eat again; two fruits beside her: she leans to her own, or to none', () => {
  const g = game_new();
  game_cr_clear(g);
  const azkon = game_cr_add(g, cr_spec({ id: 5, x: 6, y: 6, sp: SP_AZKON, st: ST_IDLE }));
  const fx = fx_new();
  wild_sync(fx, g, 100, 1);
  fruit_add(game_here(g).fruit, 7, 6, 0);
  wild_sync(fx, g, 20000, 1);
  fruit_remove(game_here(g).fruit, 0);
  game_cr_state(g, azkon, ST_EAT, 2);
  const frames = [];
  for (let t = 20000; t < 20000 + 5 * 417; t += 40) {
    if (t === 20520) game_cr_state(g, azkon, ST_IDLE, 0);   // the rules end her meal at +500
    if (t === 20920) game_cr_state(g, azkon, ST_ALERT, 0);   // she notices him at +900, inside her clip
    wild_sync(fx, g, t, 1);
    const pose = wild_pose(fx, g, azkon, t, 1);
    frames.push([pose.eat, pose.ghost]);
  }
  const eats = frames.map((one) => one[0]);
  assert.ok(eats.every((frame, k) => k === 0 || frame >= eats[k - 1] || frame < 0), 'her clip never starts again');
  assert.ok(frames.every(([frame, ghost]) => ghost === 0 || frame <= 1), 'her fruit is drawn only up to the bite');
  // two fruits beside her: her own (cr_fid) is the one she leans to; none of hers beside her, none
  const h = game_new();
  game_cr_clear(h);
  const two = game_cr_add(h, cr_spec({ id: 6, x: 6, y: 6, sp: SP_AZKON, st: ST_IDLE }));
  const fy = fx_new();
  fruit_add(game_here(h).fruit, 5, 6, 0);
  fruit_add(game_here(h).fruit, 6, 5, 0);
  game_cr_fid(h, two, game_here(h).fruit.id[1]);
  wild_sync(fy, h, 100, 1);
  assert.equal(ghost_of(fy, 0), near_code(0, -1), 'her own fruit, not the first');
  game_cr_fid(h, two, 99);
  wild_sync(fy, h, 200, 1);
  assert.equal(ghost_of(fy, 0), 0, 'none of hers beside her: no lean');
});

test('a Tuliko walks a tile in 6 pictures of 75 ms, 8 px each (walk-0 to walk-5), set down and held; a held arrow keeps up', () => {
  const g = game_new();
  game_cr_clear(g);
  const i = game_cr_add(g, cr_spec({ id: 5, x: 4, y: 4, sp: SP_TULIKO }));
  const fx = fx_new();
  wild_sync(fx, g, 0, 1);
  const start = (4 + APRON) * TILE;
  let base = 10000;
  const walk = (to_x, to_y) => {   // her x, y and picture at the start of each of 6 pictures, then on her tile
    base += 20000;
    game_cr_move(g, i, to_x, to_y, 1);
    wild_sync(fx, g, base, 1);
    return [...Array(7).keys()].map((k) => {
      const p = wild_pose(fx, g, i, base + k * 75, 1);
      return { x: p.x, y: p.y, at: p.at, step: p.step };
    });
  };
  const east = walk(5, 4);
  assert.deepEqual(east.slice(0, 6).map((p) => p.x - start), [8, 16, 24, 32, 40, 48]);   // each picture stands where it lands
  assert.deepEqual(east.slice(0, 6).map((p) => p.at), [4, 5, 6, 7, 8, 9]);
  assert.deepEqual([east[6].x - start, east[6].step], [TILE, -1]);   // exactly on her tile, standing
  assert.equal(wild_sliding(fx, base + 449), 1);
  assert.equal(wild_sliding(fx, base + 450), 0);
  assert.deepEqual(walk(4, 4).slice(0, 3).map((p) => p.x - start - TILE), [-8, -16, -24]);
  const north = walk(4, 3);
  assert.deepEqual(north.slice(0, 2).map((p) => [p.x - start, p.y - (4 + APRON) * TILE]), [[0, -8], [0, -16]]);
  assert.equal(north[6].y, (3 + APRON) * TILE);
  let at = 100000, tile = 4;   // a move every 130 ms, five tiles east: never more than a tile from hers, and on the last at the end
  game_cr_move(g, i, tile, 3, 1); wild_sync(fx, g, at - 50000, 1);
  for (let step = 0; step < 5; step++) {
    tile += 1; game_cr_move(g, i, tile, 3, 1); wild_sync(fx, g, at, 1);
    for (let t = 0; t < 130; t += 10) assert.ok(Math.abs(wild_pose(fx, g, i, at + t, 1).x - (tile + APRON) * TILE) <= TILE);
    at += 130;
  }
  assert.equal(wild_pose(fx, g, i, at + 450, 1).x, (tile + APRON) * TILE);
});

test('a Tuliko eating fruit beside her is leaned in, her face 3 px from it (not sideways for a fruit north or south), 0, 1, 2, 0', () => {
  const lean = (face, code) => { const v = { x: 0, y: 0 }; eat_vector(face, code, v, LEAN_TULIKO); return [v.x, v.y]; };
  assert.deepEqual([lean(1, near_code(1, 0)), lean(-1, near_code(-1, 0))], [[17, 0], [-34, 0]]);   // face edge 38 + 17 = 55; fruit at 58
  assert.deepEqual([lean(1, near_code(0, 1)), lean(-1, near_code(0, -1)), lean(1, near_code(1, 1))], [[0, 48], [0, -48], [17, 48]]);
  const g = game_new();
  game_cr_clear(g);
  const tuliko = game_cr_add(g, cr_spec({ id: 5, x: 5, y: 6, sp: SP_TULIKO, st: ST_IDLE }));
  const fx = fx_new();
  fruit_add(game_here(g).fruit, 6, 6, 0);
  wild_sync(fx, g, 100, 1);
  fruit_remove(game_here(g).fruit, 0);
  game_cr_state(g, tuliko, ST_EAT, 2);
  game_cr_face(g, tuliko, 1);
  wild_sync(fx, g, 200, 1);
  const frames = [];
  for (let t = 200; t < 200 + 5 * 417; t += 40) {
    wild_sync(fx, g, t, 1);
    const pose = wild_pose(fx, g, tuliko, t, 1);
    if (pose.eat >= 0) frames.push(pose.eat);
    if (t === 700) assert.deepEqual([pose.ghost, pose.lean], [near_code(1, 0), 1], 'her fruit lies there, she is leaned in, at her bite');
  }
  assert.deepEqual([...new Set(frames)], [0, 1, 2, 3], 'the four places of her eat list (0, 1, 2, 0)');
});

test('a Wickle walks a tile in 8 pictures of 55 ms, 6 px each (walk-left, idle-0, walk-right, idle-0, twice); a held arrow', () => {
  const g = game_new();
  game_cr_clear(g);
  const i = game_cr_add(g, cr_spec({ id: 5, x: 4, y: 4, sp: SP_WICKLE }));
  const fx = fx_new();
  wild_sync(fx, g, 0, 1);
  const start = (4 + APRON) * TILE;
  let base = 10000;
  const walk = (to_x, to_y) => {   // her x, y, picture and step at the start of each of 8 pictures, then on her tile
    base += 20000;
    game_cr_move(g, i, to_x, to_y, 1);
    wild_sync(fx, g, base, 1);
    return [...Array(9).keys()].map((k) => {
      const p = wild_pose(fx, g, i, base + k * 55, 1);
      return { x: p.x, y: p.y, at: p.at, step: p.step };
    });
  };
  const east = walk(5, 4);
  assert.deepEqual(east.slice(0, 8).map((p) => p.x - start), [6, 12, 18, 24, 30, 36, 42, 48]);   // each picture stands where it lands
  assert.deepEqual(east.slice(0, 8).map((p) => p.at), [4, 0, 5, 0, 4, 0, 5, 0]);
  assert.deepEqual([east[8].x - start, east[8].step], [TILE, -1]);   // exactly on her tile, standing
  assert.equal(wild_sliding(fx, base + 439), 1);
  assert.equal(wild_sliding(fx, base + 440), 0);
  const west = walk(4, 4);
  assert.deepEqual(west.slice(0, 3).map((p) => p.x - start - TILE), [-6, -12, -18]);
  const north = walk(4, 3);
  assert.deepEqual(north.slice(0, 3).map((p) => [p.x - start, p.y - (4 + APRON) * TILE]), [[0, -6], [0, -12], [0, -18]]);
  assert.equal(north[8].y, (3 + APRON) * TILE);
  // a held arrow: a move every 130 ms, five tiles east; she is never drawn more than a tile from her tile and ends on the last
  let at = 100000, tile = 4;
  game_cr_move(g, i, tile, 3, 1); wild_sync(fx, g, at - 50000, 1);
  for (let step = 0; step < 5; step++) {
    tile += 1; game_cr_move(g, i, tile, 3, 1); wild_sync(fx, g, at, 1);
    for (let t = 0; t < 130; t += 10) {
      const p = wild_pose(fx, g, i, at + t, 1);
      assert.ok(Math.abs(p.x - (tile + APRON) * TILE) <= TILE, 'one tile from hers at most');
    }
    at += 130;
  }
  assert.equal(wild_pose(fx, g, i, at + 440, 1).x, (tile + APRON) * TILE);
});
