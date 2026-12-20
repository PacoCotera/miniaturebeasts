// Unit tests of a named Loika's idle beat (rules/beat.mjs, beat-target.mjs): who may make one, when it is tried (by the clock and by his
// actions), what it is at (a plant within three tiles, else a look when he is near), how it runs (go, hold, back) and what it leaves
// alone. Run: node --test src/rules/beat.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beat_try, beat_ask_new, beat_phase, beat_pose, beat_pose_new } from './beat.mjs';
import { plant_class } from './beat-target.mjs';
import { scene, scene_of, wild } from './wild-scene.test.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { beat_find } from '../state/beat.mjs';
import {
  BEAT_LOOK, BEAT_PH_GO, BEAT_PH_HOLD, BEAT_PH_BACK, BEAT_PH_NONE, BEAT_STEP_MS, BEAT_HOLD_MS, BEAT_HOLD_ACTS, BEAT_GAP_MS,
  PLANT_FLOWERS, PLANT_TUFTS, PLANT_CLUMP, PLANT_SHRUB, PLANT_BUSH,
} from '../data/beat.mjs';
import { TILE, APRON } from '../data/walk.mjs';
import { SP_LOIKA } from '../data/species.mjs';

const ID = 40;
const FLOWERS_SPRITE = 98;

// A scene with a named Loika three tiles from him, at ease and at her haunt (her own tile): { s, i, ask }.
function calm(plants = []) {
  const place = place_hand(20, 11);
  place.decal_n = plants.length;
  place.decal_x = Int16Array.from(plants, ([x]) => (x + APRON) * TILE + TILE / 2);
  place.decal_y = Int16Array.from(plants, ([, y]) => (y + APRON) * TILE + TILE / 2);
  place.decal_kind = Uint8Array.from(plants, () => FLOWERS_SPRITE);
  const s = scene_of(place);
  const i = wild(s, { id: ID, sp: SP_LOIKA, x: s.g.x + 3, y: s.g.y });
  s.g.night.name_no[ID] = 1; s.g.night.named[ID] = 1;
  const ask = beat_ask_new();
  ask.at_haunt = 1;
  ask.idle = 1;
  return { s, i, ask };
}

// The clock asks at `now`.
function clock(c, now) {
  c.s.g.beat.now = now;
  c.ask.timed = 1;
  beat_try(c.s.g, c.s.lv, c.i, c.ask);
}

test('the clock sets her first try 4 to 7 s on, and starts a beat once it is due', () => {
  const c = calm();
  clock(c, 1000);
  const t = beat_find(c.s.g.beat, ID);
  assert.equal(c.s.g.beat.on[t], 0);
  const due = c.s.g.beat.due[t];
  assert.ok(due >= 1000 + BEAT_GAP_MS && due < 1000 + BEAT_GAP_MS + 3000);
  clock(c, due - 1);
  assert.equal(c.s.g.beat.on[t], 0);
  clock(c, due);
  assert.equal(c.s.g.beat.on[t], 1);
  assert.equal(c.s.g.beat.kind[t], BEAT_LOOK, 'no plant in reach and he is near: she looks up');
  assert.equal(c.s.g.beat.go[t], 0);
  assert.equal(c.s.g.beat.face[t], -1, 'she turns to him, who is to her left');
  assert.equal(c.s.g.beat.say_id, -1, 'a beat the clock started says nothing');
});

test('a Loika who is not named, has heard him, is curled, is not at her haunt or is far from him makes none', () => {
  const none = (change) => {
    const c = calm();
    change(c);
    clock(c, 0);
    clock(c, 100000);
    return beat_find(c.s.g.beat, ID) < 0 || c.s.g.beat.on[beat_find(c.s.g.beat, ID)] === 0;
  };
  assert.equal(none((c) => { c.s.g.night.name_no[ID] = 0; c.s.g.night.named[ID] = 0; }), true, 'not named');
  assert.equal(none((c) => { c.s.pl.cr_ease[c.i] = 1; }), true, 'ears up');
  assert.equal(none((c) => { c.ask.curled = 1; }), true, 'curled');
  assert.equal(none((c) => { c.ask.at_haunt = 0; }), true, 'not at her haunt');
  assert.equal(none((c) => { c.ask.idle = 0; }), true, 'not idle');
  const far = (c) => { c.s.pl.cr_x[c.i] = c.s.g.x + 9; };
  assert.equal(none(far), true, 'out of his window');
});

test('with a plant within three tiles she grooms, sniffs or grazes at it, standing beside it', () => {
  const kinds = new Set();
  for (let id = 40; id < 140; id++) {
    const d = calm([[5, 5]]);
    d.s.pl.cr_id[d.i] = id;
    d.s.g.night.name_no[id] = 1; d.s.g.night.named[id] = 1;
    clock(d, 0);
    clock(d, 100000);
    const t = beat_find(d.s.g.beat, id);
    if (d.s.g.beat.on[t] === 0) continue;
    kinds.add(d.s.g.beat.kind[t]);
    const beside = Math.abs(d.s.g.beat.stand_x[t] - 5) + Math.abs(d.s.g.beat.stand_y[t] - 5);
    if (d.s.g.beat.kind[t] !== BEAT_LOOK) {
      assert.equal(beside, 1, 'beside the plant');
      assert.equal(d.s.g.beat.plant_x[t], 5);
      assert.equal(d.s.g.beat.plant_y[t], 5);
      assert.equal(d.s.g.beat.plant[t], PLANT_FLOWERS);
    }
  }
  assert.deepEqual([...kinds].sort(), [0, 1, 2, 3], 'over a hundred Loikas all four kinds are picked');
});

test('a plant four tiles off is not hers', () => {
  const far = calm([[scene(20, 11).g.x + 3 + 4, 5]]);
  clock(far, 0);
  clock(far, 100000);
  assert.equal(far.s.g.beat.kind[beat_find(far.s.g.beat, ID)], BEAT_LOOK);
});

// The reference's PLANT_DECAL, /^sc-(flowers|tufts|clump|shrub|bush)/, read off the sprites of the tile set the game draws with.
const PLANT_NAMES = ['flowers', 'tufts', 'clump', 'shrub', 'bush'];
const TILESET = JSON.parse(readFileSync(new URL('../../assets/tiles/tileset.json', import.meta.url), 'utf8'));

test('the plant classes are exactly the sprites of the tile set the reference\'s PLANT_DECAL matches', () => {
  assert.equal(TILESET.sprites.length, 192);
  const classes = [PLANT_FLOWERS, PLANT_TUFTS, PLANT_CLUMP, PLANT_SHRUB, PLANT_BUSH];
  TILESET.sprites.forEach((sprite, number) => {
    const found = /^sc-(flowers|tufts|clump|shrub|bush)/.exec(sprite.kind);
    assert.equal(plant_class(number), found === null ? -1 : classes[PLANT_NAMES.indexOf(found[1])], `sprite ${number} ${sprite.kind}`);
  });
});

test('her beat goes to the plant, holds, and comes back: by the clock and by his actions', () => {
  const c = calm([[5, 5]]);
  const g = c.s.g;
  let t = -1;
  for (let id = 40; id < 400 && (t < 0 || g.beat.on[t] === 0 || g.beat.kind[t] === BEAT_LOOK); id++) {
    c.s.pl.cr_id[c.i] = id;
    g.night.name_no[id] = 1; g.night.named[id] = 1;
    g.beat.used = 0;
    clock(c, 0);
    clock(c, 100000);
    t = beat_find(g.beat, id);
  }
  const x = c.s.pl.cr_x[c.i];
  const y = c.s.pl.cr_y[c.i];
  const go = g.beat.go[t];
  assert.equal(go % BEAT_STEP_MS, 0);
  assert.equal(beat_phase(g, t, x, y), go > 0 ? BEAT_PH_GO : BEAT_PH_HOLD);
  g.beat.now = g.beat.at[t] + go;
  assert.equal(beat_phase(g, t, x, y), BEAT_PH_HOLD);
  g.beat.now = g.beat.at[t] + go + BEAT_HOLD_MS;
  assert.equal(beat_phase(g, t, x, y), BEAT_PH_HOLD, 'the hold is 2.5 s but also three of his actions');
  g.acts += BEAT_HOLD_ACTS;
  assert.equal(beat_phase(g, t, x, y), go > 0 ? BEAT_PH_BACK : BEAT_PH_NONE);
  g.beat.now += go;
  assert.equal(beat_phase(g, t, x, y), BEAT_PH_NONE);
  assert.equal(beat_phase(g, t, x + 1, y), BEAT_PH_NONE, 'a beat is lost when she has moved');
});

test('the pose of a beat: she is drawn toward her plant and back, and holds still facing it', () => {
  const c = calm([[5, 5]]);
  const g = c.s.g;
  const pose = beat_pose_new();
  let t = -1;
  for (let id = 40; id < 400 && (t < 0 || g.beat.on[t] === 0 || g.beat.kind[t] === BEAT_LOOK || g.beat.go[t] === 0); id++) {
    c.s.pl.cr_id[c.i] = id;
    g.night.name_no[id] = 1; g.night.named[id] = 1;
    g.beat.used = 0;
    clock(c, 0);
    clock(c, 100000);
    t = beat_find(g.beat, id);
  }
  const go = g.beat.go[t];
  g.beat.now = g.beat.at[t] + go / 2;
  beat_pose(g, c.i, pose);
  assert.equal(pose.on, 1);
  assert.equal(pose.hold, -1);
  const toward_x = g.beat.stand_x[t] - c.s.pl.cr_x[c.i];
  const toward_y = g.beat.stand_y[t] - c.s.pl.cr_y[c.i];
  assert.equal(pose.dx, Math.round((toward_x * TILE) / 2));
  assert.equal(pose.dy, Math.round((toward_y * TILE) / 2));
  assert.ok(pose.step === 0 || pose.step === 1);
  g.beat.now = g.beat.at[t] + go + 300;
  beat_pose(g, c.i, pose);
  assert.deepEqual([pose.dx, pose.dy, pose.step, pose.hold], [toward_x * TILE, toward_y * TILE, -1, 300]);
});

test('his actions try her beat when her next try comes: the first is set 3 to 5 actions on, a move starts none', () => {
  const c = calm();
  const g = c.s.g;
  const act = (acts, moved) => {
    g.acts = acts;
    c.ask.moved = moved;
    beat_try(g, c.s.lv, c.i, c.ask);
  };
  act(10, 0);
  const bt = c.s.pl.cr_bt[c.i];
  assert.ok(bt >= 13 && bt <= 15, 'the first try is 3 to 5 actions on');
  act(bt - 1, 0);
  assert.equal(c.s.pl.cr_bt[c.i], bt, 'not yet');
  act(bt, 1);
  assert.equal(c.s.pl.cr_bt[c.i], bt, 'she moved this turn: no try');
  act(bt, 0);
  assert.ok(c.s.pl.cr_bt[c.i] >= bt + 3 && c.s.pl.cr_bt[c.i] <= bt + 5, 'a try sets the next 3 to 5 actions on');
  const t = beat_find(g.beat, ID);
  assert.equal(g.beat.on[t], 1);
  assert.equal(g.beat.say_id, ID, 'a beat his action started has its line');
  assert.equal(g.beat.say_kind, BEAT_LOOK);
});

test('a beat in hand that she loses (she moves, or her ease rises) ends, and she rests 5 to 7 actions before the next', () => {
  const c = calm();
  const g = c.s.g;
  clock(c, 0);
  clock(c, 100000);
  const t = beat_find(g.beat, ID);
  assert.equal(g.beat.on[t], 1);
  g.acts = 20;
  c.s.pl.cr_ease[c.i] = 1;
  clock(c, 100100);
  assert.equal(g.beat.on[t], 0);
  assert.ok(c.s.pl.cr_bt[c.i] >= 25 && c.s.pl.cr_bt[c.i] <= 27);
  assert.ok(g.beat.due[t] >= 100100 + BEAT_GAP_MS);
});
