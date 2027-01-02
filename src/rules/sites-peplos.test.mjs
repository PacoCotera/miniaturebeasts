// Unit tests of the Peplos's day: her three places by the part of day (sites-peplos.mjs, round.mjs, creatures.mjs creature_places),
// that two of a herd never wait for one tile, and her habit of finding dew (rules/habit.mjs dew_act) with the long grass that hides him a
// tile from her.
// Run: node --test src/rules/sites-peplos.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { keep_still, keep_rest_left } from './keep.mjs';
import { sites_peplos_place } from './sites-peplos.mjs';
import { notice_threat } from './notice.mjs';
import { ease_env_fill } from './ease.mjs';
import { note_take } from './note.mjs';
import { her_fill, her_record_new } from './her.mjs';
import { scene_of, wild, step_of, GAIT_CREEP, GAIT_WALK } from './wild-scene.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { TILE, APRON, T_TALL, T_REEDS } from '../data/walk.mjs';
import { PART_FROM, PART_DAWN, PART_MORNING, PART_MIDDAY, PART_AFTERNOON, PART_DUSK } from '../data/day.mjs';
import { PLACE_FLOWERS, PLACE_DEW, PLACE_ROOST } from '../data/round.mjs';
import { SP_PEPLOS, SP_FLAGS, SPF_NAMED, SPF_ROUND, SPF_PLACES } from '../data/species.mjs';
import { game_set_pos, game_set_phase, game_set_out, game_notes_reset } from '../state/game.mjs';
import { weather_band_set, weather_bank_set } from '../state/weather.mjs';
import { night_met_add, night_sleep_of, night_sleep_clear, night_rec } from '../state/night.mjs';
import { moment_acts_of } from '../state/moment.mjs';
import { MSG_HAB_BEAT, MSG_HAB_TELL, MSG_KEPT } from '../data/codes.mjs';
import { KEEP_TELL } from '../data/ease.mjs';
import { WORD_NOTE_NO_ROOM } from '../data/habit-words.mjs';
import { habit_tell_line, habit_beat_line, habit_note_line } from '../ui/habit-lines.mjs';
import { ST_HAB, ST_IDLE, ST_GLOW, MOMENT_ACT_EAT, MOMENT_ACT_SETTLE, SETTLE_GLOW_AT } from '../data/creatures.mjs';
import { MAP_W, PHASE_PLACE } from '../data/expedition.mjs';
import {
  HAB_NONE, HAB_DEW, HAB_BOUNCE, ROW_DEW, ROW_BOUNCE, BOUNCE_BIT, HAB_SAMPLE, REC_KEPT, GOT_COAT, GOT_FACE, GOT_PLACE, BEATS, DEW_BIT,
  habit_row,
} from '../data/habit.mjs';
import { ITEM_FEATHER } from '../data/hold.mjs';
import { cheb } from './cheb.mjs';
import { WINDOW_X, WINDOW_Y } from '../data/night.mjs';
import { PEPLOS_NAMES, NAMES_BY_KIND } from '../data/loika-names.mjs';

const PEPLOS = 11;
const ID = 60;
const FLOWER_SPRITE = 100;   // a decal of the flowers' run (data/beat.mjs PLANT_RUNS)
const TUFT_SPRITE = 125;
const CLUMP_SPRITE = 140;   // a tall clump, 15 x 19 px (data/round.mjs WICKLE_CLUMP_SPRITES)
const CUP = [18, 10];
const NAME = (PEPLOS << 8) | 1;   // her kind in the high byte of her name's number

// A 24 x 14 place of open ground with the given plants (each [sprite, x, y], a decal whose foot is on that tile) and cups.
function scene({ plants = [[FLOWER_SPRITE, 6, 4], [FLOWER_SPRITE, 8, 9]], cups = [CUP], extra = [] } = {}) {
  const p = place_hand(24, 14);
  p.clear.fill(1);
  const all = plants.concat(extra);
  p.decal_n = all.length;
  p.decal_x = Int16Array.from(all.map((d) => (d[1] + APRON) * TILE));
  p.decal_y = Int16Array.from(all.map((d) => (d[2] + APRON) * TILE));
  p.decal_kind = Uint8Array.from(all.map((d) => d[0]));
  cups.forEach((c, k) => place_hand_piece(p, 0, FEAT_CUP, k + 1, c[0], c[1]));
  const s = scene_of(p);
  s.g.roster.count = 1;
  s.g.roster.id[0] = ID;
  game_set_pos(s.g, 1, 12);
  return s;
}

const AT = { x: [0], y: [0] };
const place_of = (s, which) => {
  assert.equal(sites_peplos_place(s.lv, ID, which, AT), 1);
  return [AT.x[0], AT.y[0]];
};

function tick(s, times, waiting = 1) {   // waiting 0: he walks (far off), so nothing settles
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, waiting === 1 ? step_of(0, GAIT_CREEP, { waiting }) : step_of(1, GAIT_WALK));
  }
}

// Ticks in the part until she stands within `reach` tiles of `at` (at most 120 ticks); returns how far she stands.
function comes_to(s, i, part, at, reach, waiting = 1, into = 100) {   // `into`: light spent into the part
  s.g.spent = PART_FROM[part] + into;
  for (let k = 0; k < 120 && cheb(s.pl.cr_x[i], s.pl.cr_y[i], at[0], at[1]) > reach; k++) tick(s, 1, waiting);
  return cheb(s.pl.cr_x[i], s.pl.cr_y[i], at[0], at[1]);
}

test('the Peplos is named, keeps a round and places, and has her own table of 44', () => {
  assert.equal(SP_FLAGS[PEPLOS] & (SPF_NAMED | SPF_ROUND | SPF_PLACES), SPF_NAMED | SPF_ROUND | SPF_PLACES);
  assert.equal(NAMES_BY_KIND[PEPLOS], PEPLOS_NAMES);
  assert.equal(PEPLOS_NAMES.length, 44);
  assert.equal(new Set(PEPLOS_NAMES).size, 44);
});

test('her flowers are one of the place\'s flowers by her draw, the same every time; her roost is her flowers', () => {
  const s = scene();
  const flowers = place_of(s, PLACE_FLOWERS);
  assert.ok([[6, 4], [8, 9]].some((f) => f[0] === flowers[0] && f[1] === flowers[1]));
  assert.deepEqual(place_of(s, PLACE_FLOWERS), flowers);
  assert.deepEqual(place_of(s, PLACE_ROOST), flowers);
});

test('her cup is the dew cup nearest her flowers; where the place has none it is her flowers', () => {
  const s = scene();
  assert.deepEqual(place_of(s, PLACE_DEW), CUP);
  const bare = scene({ cups: [] });
  assert.deepEqual(place_of(bare, PLACE_DEW), place_of(bare, PLACE_FLOWERS));
});

test('no flower: any plant of the place stands in; no plant: no place, so no day', () => {
  const tufts = scene({ plants: [[TUFT_SPRITE, 12, 6]] });
  assert.deepEqual(place_of(tufts, PLACE_FLOWERS), [12, 6]);
  const none = scene({ plants: [] });
  assert.equal(sites_peplos_place(none.lv, ID, PLACE_FLOWERS, AT), 0);
});

test('her day: the cup at dawn, the flowers at midday, her roost at dusk', () => {
  const s = scene();
  const i = wild(s, { id: ID, sp: PEPLOS, x: 12, y: 7 });
  assert.ok(comes_to(s, i, PART_DAWN, CUP, 1) <= 1);   // a cup is a piece: she stands beside it
  const flowers = place_of(s, PLACE_FLOWERS);
  assert.equal(comes_to(s, i, PART_MIDDAY, flowers, 0), 0);
  assert.equal(comes_to(s, i, PART_DUSK, flowers, 0), 0);
});

test('two of a herd do not wait for one tile: the second stands on the next free tile beside the first', () => {
  const s = scene({ cups: [], plants: [[FLOWER_SPRITE, 6, 4]] });   // one flower: both draw it
  const a = wild(s, { id: ID, sp: PEPLOS, x: 12, y: 7 });
  const b = wild(s, { id: ID + 1, sp: PEPLOS, x: 13, y: 7 });
  s.g.roster.count = 2;
  s.g.roster.id[1] = ID + 1;
  s.g.spent = PART_FROM[PART_MIDDAY] + 100;
  tick(s, 120);
  const spot = [s.pl.cr_x[a], s.pl.cr_y[a]];
  const mate = [s.pl.cr_x[b], s.pl.cr_y[b]];
  assert.notDeepEqual(spot, mate);
  assert.ok(cheb(spot[0], spot[1], mate[0], mate[1]) <= 2);
});

// The Peplos's habit of finding dew.
// A 24 x 14 place of open ground with flowers at (6, 4) and (8, 9), and the given cups; a named Peplos (id 60) at (12, 6); him far off.
function dew_scene({ cups = [], at = [12, 6], part = PART_DAWN } = {}) {
  const p = place_hand(24, 14);
  p.clear.fill(1);
  const flowers = [[6, 4], [8, 9]];
  p.decal_n = flowers.length;
  p.decal_x = Int16Array.from(flowers.map((d) => (d[0] + APRON) * TILE));
  p.decal_y = Int16Array.from(flowers.map((d) => (d[1] + APRON) * TILE));
  p.decal_kind = Uint8Array.from(flowers.map(() => FLOWER_SPRITE));
  cups.forEach((c, k) => { p.fit[0].feat_full[place_hand_piece(p, 0, FEAT_CUP, k + 1, c[0], c[1])] = 1; });
  const s = scene_of(p);
  s.g.roster.count = 1;
  s.g.roster.id[0] = ID;
  night_met_add(s.g.night, ID, NAME);
  game_set_pos(s.g, 1, 12);
  const i = wild(s, { id: ID, sp: PEPLOS, x: at[0], y: at[1] });
  s.g.spent = PART_FROM[part] + 5;
  game_notes_reset(s.g);
  return { ...s, i };
}

function tick_as(s, times = 1, step = null) {
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, step ?? step_of(0, GAIT_CREEP, { waiting: 1 }));
  }
}

// Ticks until her habit has begun (at most `max` ticks).
function dew_until(s, max = 120) {
  for (let k = 0; k < max && s.pl.cr_hab[s.i] === HAB_NONE; k++) tick_as(s);
  return s.pl.cr_hab[s.i];
}

const dew_place = (s) => {
  assert.equal(sites_peplos_place(s.lv, ID, PLACE_DEW, AT), 1);
  return [AT.x[0], AT.y[0]];
};

test('at her flowers, where the place has no cup, she lands for her tell, drinks four beats and has had her drink', () => {
  const s = dew_scene();
  assert.equal(dew_until(s), HAB_DEW);
  const [dx, dy] = dew_place(s);
  assert.ok(cheb(s.pl.cr_x[s.i], s.pl.cr_y[s.i], dx, dy) <= 1, 'she began at her flowers');
  assert.equal(s.pl.cr_st[s.i], ST_HAB);
  assert.equal(night_sleep_of(s.g.night, ID) & DEW_BIT, DEW_BIT);
  const at = [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];
  tick_as(s, s.pl.cr_hab_tell[s.i]);
  assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], at, 'she stays where she landed');
  assert.equal(moment_acts_of(s.g.moment, ID) & MOMENT_ACT_EAT, 0, 'no drink yet');
  tick_as(s, BEATS - 1);
  assert.notEqual(s.pl.cr_hab[s.i], HAB_NONE, 'three beats are not four');
  tick_as(s, 2);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'the habit has played');
  assert.equal(moment_acts_of(s.g.moment, ID) & MOMENT_ACT_EAT, MOMENT_ACT_EAT, 'it was her drink of the day');
  tick_as(s, 60);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'once a day');
  night_sleep_clear(s.g.night);
  assert.equal(night_sleep_of(s.g.night, ID), 0, 'the day clears it');
});

// Ticks until she glows or `max` ticks are done; returns the tick she glowed at, else -1. Not beside her dew site at the first tick.
function settles_in(s, max = 160) {
  for (let k = 0; k < max; k++) {
    tick_as(s);
    if (s.pl.cr_st[s.i] === ST_GLOW || (moment_acts_of(s.g.moment, ID) & MOMENT_ACT_SETTLE) !== 0) return k;
  }
  return -1;
}

test('at dawn at her dew (her cup, or her flowers where the place has none) she settles when he keeps still; not in the morning', () => {
  for (const cups of [[], [CUP]]) {
    const dawn = dew_scene({ cups });
    const [dx, dy] = dew_place(dawn);
    assert.ok(cheb(dawn.pl.cr_x[dawn.i], dawn.pl.cr_y[dawn.i], dx, dy) > 3, 'she starts away from her dew');
    tick_as(dawn);
    assert.equal(dawn.pl.cr_calm[dawn.i], 0, 'away from her dew at dawn she counts nothing');
    assert.ok(settles_in(dawn) >= SETTLE_GLOW_AT, 'at her dew at dawn she settles');
    assert.ok(cheb(dawn.pl.cr_x[dawn.i], dawn.pl.cr_y[dawn.i], dx, dy) <= 3);
    const morning = dew_scene({ cups, part: PART_MORNING });
    assert.equal(settles_in(morning), -1, 'at her dew in the morning she does not');
  }
});

test('at a cup she lands and drinks beside it, and the cup stays full', () => {
  const s = dew_scene({ cups: [CUP] });
  assert.equal(dew_until(s), HAB_DEW);
  assert.ok(cheb(s.pl.cr_x[s.i], s.pl.cr_y[s.i], CUP[0], CUP[1]) <= 1, 'beside her cup');
  tick_as(s, s.pl.cr_hab_tell[s.i] + BEATS + 1);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE);
  assert.equal(moment_acts_of(s.g.moment, ID) & MOMENT_ACT_EAT, MOMENT_ACT_EAT);
  assert.equal(s.pl.cr_st[s.i], ST_IDLE, 'she did not drink a second time');
});

test('one that is not named drinks as before, and none begins at midday or by night', () => {
  const s = dew_scene({ cups: [CUP] });
  s.g.night.name_no[ID] = 0;
  night_sleep_clear(s.g.night);
  tick_as(s, 80);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'no page, no habit');
  const midday = dew_scene({ part: PART_MIDDAY });
  tick_as(midday, 80);
  assert.equal(midday.pl.cr_hab[midday.i], HAB_NONE, 'the dew has gone');
});

test('in rain she plays no habit, and rain that falls while she drinks loses it', () => {
  const dry = dew_scene();
  dew_until(dry);
  tick_as(dry, dry.pl.cr_hab_tell[dry.i] + 1);
  assert.notEqual(dry.pl.cr_hab[dry.i], HAB_NONE);
  weather_band_set(dry.g.weather, (dry.g.cell % MAP_W) - 1, 1, 0);
  tick_as(dry, 1);
  assert.equal(dry.pl.cr_hab[dry.i], HAB_NONE, 'the habit is lost');
  assert.equal(moment_acts_of(dry.g.moment, ID) & MOMENT_ACT_EAT, 0, 'and was not her drink');
  const wet = dew_scene();
  weather_band_set(wet.g.weather, (wet.g.cell % MAP_W) - 1, 1, 0);
  tick_as(wet, 60);
  assert.equal(night_sleep_of(wet.g.night, ID), 0, 'none begins under rain');
});

test('a step of his that reaches her at the second beat loses the habit, and she looks up', () => {
  const s = dew_scene();
  dew_until(s);
  tick_as(s, s.pl.cr_hab_tell[s.i] + 2);
  assert.ok(s.pl.cr_hab_n[s.i] - s.pl.cr_hab_tell[s.i] >= 1, 'in her beats');
  game_set_pos(s.g, s.pl.cr_x[s.i] - 4, s.pl.cr_y[s.i]);
  tick_as(s, 1, step_of(1, GAIT_WALK));
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'the habit is lost');
  assert.equal(moment_acts_of(s.g.moment, ID) & MOMENT_ACT_EAT, 0, 'and was not her drink');
  assert.notEqual(s.pl.cr_st[s.i], ST_HAB);
  tick_as(s, 40);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'it does not begin again today');
});

test('in fog she settles and the habit waits until the fog lifts', () => {
  const s = dew_scene();
  weather_bank_set(s.g.weather, { x: (s.g.cell % MAP_W) + 0.5, y: ((s.g.cell / MAP_W) | 0) + 0.5, dx: 0, dy: 0, at: 0 });
  tick_as(s, 60);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'no habit in fog');
  assert.equal(night_sleep_of(s.g.night, ID), 0, 'none was begun');
  assert.ok(s.pl.cr_calm[s.i] >= 1, 'she settles');
  s.g.weather.bank_on = 0;
  assert.equal(dew_until(s), HAB_DEW, 'the fog has lifted: the habit goes on');
});

test('the tell and four beats read as the editor wrote them, and her habit is named', () => {
  const names = new Uint16Array(64);
  names[ID] = NAME;
  const named = habit_tell_line({ msg_a: 7 | ((ID + 1) << 3), msg_b: ROW_DEW, names, tell_away: 0 });
  assert.ok(named.endsWith(' flutters down to a leaf · finding dew · keep still to note it'), named);
  const plain = habit_tell_line({ msg_a: 0, msg_b: ROW_DEW, names, tell_away: 0 });
  assert.equal(plain, 'she flutters down to a leaf · finding dew · learned');
  const beats = [0, 1, 2, 3].map((k) => habit_beat_line({ msg_b: ROW_DEW, msg_a: k }));
  assert.deepEqual(beats, ['she bends to the leaf', 'a drop, still round', 'she drinks', 'she is up and gone']);
  assert.equal(habit_row(PEPLOS, HAB_DEW), ROW_DEW);
});

test('a flower or a cup a picture hides her under is not counted: the other one, else no dew place at all', () => {
  const s = dew_scene({ cups: [[7, 5]] });
  const [fx, fy] = (sites_peplos_place(s.lv, ID, PLACE_FLOWERS, AT), [AT.x[0], AT.y[0]]);
  s.lv.decal_on[5 * 24 + 7] = 2;   // the cup lies under a crown: the dew is at her flowers
  assert.deepEqual(dew_place(s), [fx, fy]);
  s.lv.decal_on[fy * 24 + fx] = 2;   // that flower too: the other one of the place is drawn
  const [ox, oy] = dew_place(s);
  assert.ok(ox !== fx || oy !== fy);
  s.lv.decal_on.fill(2);   // none left: she has no dew place and drinks as before
  assert.equal(sites_peplos_place(s.lv, ID, PLACE_DEW, AT), 0);
});

test('a note at each range: far her coat is not given, mid her coat, near her face and her downy feather once', () => {
  const s = dew_scene();
  dew_until(s);
  const [px, py] = [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];
  game_set_pos(s.g, px - 8, py);   // far
  assert.notEqual(note_take(s.g, s.lv, null, s.i), 0);
  assert.equal(night_rec(s.g.night, ID, HAB_DEW) & GOT_PLACE, GOT_PLACE);
  game_set_pos(s.g, px - 4, py);   // mid
  note_take(s.g, s.lv, null, s.i);
  assert.equal(night_rec(s.g.night, ID, HAB_DEW) & GOT_COAT, GOT_COAT);
  game_set_pos(s.g, px - 1, py);   // near
  const near = note_take(s.g, s.lv, null, s.i);
  const said = habit_note_line({ msg_a: 0, msg_b: near, names: [(SP_PEPLOS << 8) + 1] });
  assert.ok(!said.includes(WORD_NOTE_NO_ROOM), 'the feather was taken, so the line must not say the satchel is full: ' + said);
  assert.equal(night_rec(s.g.night, ID, HAB_DEW) & (GOT_FACE | REC_KEPT), GOT_FACE | REC_KEPT);
  assert.equal(s.g.hold.sample_n, 1);
  assert.equal(s.g.hold.sample_item[0], ITEM_FEATHER);
  assert.equal(HAB_SAMPLE[ROW_DEW], ITEM_FEATHER);
  note_take(s.g, s.lv, null, s.i);
  assert.equal(s.g.hold.sample_n, 1, 'one wisp only');
  const rec = her_record_new();
  her_fill(rec, s.g, { land: new Uint8Array(64) }, ID);
  assert.ok(rec.habit[HAB_DEW] !== 0, 'her page holds the habit');
});

test('long grass and reeds: a Peplos notices him one tile nearer, in the open as before; the other kinds are as before', () => {
  const s = dew_scene();
  const WORLD = { moved: 1, walking: 1, fog: 0, raining: 0 };
  const grass = (x) => { s.lv.grid.tiles[s.pl.cr_y[s.i] * 24 + x] = T_TALL; };
  const x0 = s.pl.cr_x[s.i];
  const him = (dist) => {
    game_set_pos(s.g, x0 - dist, s.pl.cr_y[s.i]);
    ease_env_fill(s.g, s.lv, 1);
    return notice_threat(s.g, s.i, WORLD);
  };
  assert.equal(him(6), 1, 'in the open: noticed at 6 tiles');
  assert.equal(him(7), 0, 'and not at 7');
  grass(x0 - 6);
  assert.equal(him(6), 0, 'in long grass, not at 6');
  grass(x0 - 5);
  assert.equal(him(5), 1, 'but at 5');
  s.lv.grid.tiles[s.pl.cr_y[s.i] * 24 + x0 - 5] = T_REEDS;
  assert.equal(him(5), 1, 'reeds the same');
  s.pl.cr_sp[s.i] = 2;   // an Untuva (range 3) is not helped by the grass
  s.lv.grid.tiles[s.pl.cr_y[s.i] * 24 + x0 - 3] = T_TALL;
  assert.equal(him(3), 1, 'an Untuva notices as before');
});

// A hold that sees a beat of her habit stops after the wait it came in (rules/keep.mjs KEEP_SHOWN); the beat's line stands alone.
// His step to the given offset from her, her habit begun and noted at the tell; the notes of the press cleared.
function drinking(dx = -4, dy = 0, ahead = 0) {
  const s = dew_scene();
  dew_until(s);
  tick_as(s, ahead);
  game_set_pos(s.g, s.pl.cr_x[s.i] + dx, s.pl.cr_y[s.i] + dy);
  return s;
}
const note_kinds = (g) => Array.from(g.note_kind.subarray(0, g.note_n));

test('noted at the tell, each Keep still shows one beat: its picture and its line, no hold line over it', () => {
  const s = drinking();
  note_take(s.g, s.lv, null, s.i);
  const seen = [];
  for (let k = 0; k < BEATS + 3 && s.pl.cr_hab[s.i] !== HAB_NONE; k++) {
    game_notes_reset(s.g);
    const from = s.g.spent;
    keep_still(s.g, s.lv, null, s.i);
    assert.ok(s.g.spent - from <= 3, 'one press is a few light, not ten: ' + (s.g.spent - from));
    const at = note_kinds(s.g).indexOf(MSG_HAB_BEAT);
    if (at < 0) continue;   // the press after her habit ended is a plain hold
    assert.equal(note_kinds(s.g).includes(MSG_KEPT), false, 'no "Kept still" line over a beat');
    seen.push(s.g.note_a[at] & 7);   // the beat; her id is above its low three bits
  }
  assert.ok([0, 1, 2, 3].every((b) => seen.includes(b)), 'every beat had a press, the last one too: ' + seen);
});

test('the bar on another creature: her beat in his sight still ends the hold', () => {
  const s = drinking();
  note_take(s.g, s.lv, null, s.i);
  const o = wild(s, { id: ID + 1, sp: 0, x: s.pl.cr_x[s.i] - 5, y: s.pl.cr_y[s.i] });
  game_notes_reset(s.g);
  const from = s.g.spent;
  while (s.pl.cr_hab[s.i] !== HAB_NONE && !note_kinds(s.g).includes(MSG_HAB_BEAT) && s.g.spent - from < 40) {
    keep_still(s.g, s.lv, null, o);
  }
  assert.ok(s.g.spent - from < 40, 'the hold did not run on past a beat');
  assert.ok(note_kinds(s.g).includes(MSG_HAB_BEAT) || note_kinds(s.g).includes(MSG_HAB_TELL));
});

test('out of sight no beat is shown and none stops the hold', () => {
  const s = drinking(-30, 0, 4);
  game_notes_reset(s.g);
  const from = s.g.spent;
  keep_still(s.g, s.lv, null, s.i);
  assert.equal(s.g.beats_made, 0, 'no beat was shown');
  assert.equal(note_kinds(s.g).includes(MSG_HAB_BEAT), false);
  assert.ok(s.g.spent - from > 1, 'the hold ran on past the beat it did not see: ' + (s.g.spent - from));
});

test('the rest at camp is stopped by a beat in sight and goes on with the next press', () => {
  const s = drinking(-4, 0, 3);
  game_set_phase(s.g, PHASE_PLACE);
  game_set_out(s.g, s.g.cell, 0);   // he stands at the flag's place: a hold is a rest to the next part
  note_take(s.g, s.lv, null, s.i);
  assert.ok(keep_rest_left(s.g) > 10, 'a rest, not ten');
  const shown = [];
  for (let k = 0; k < 3; k++) {
    game_notes_reset(s.g);
    const from = s.g.spent;
    keep_still(s.g, s.lv, null, s.i);
    assert.ok(s.g.spent - from <= 3, 'the beat stopped the rest: ' + (s.g.spent - from));
    assert.equal(s.g.rest.on, 0, 'the rest is over; the next press begins another');
    shown.push(note_kinds(s.g).includes(MSG_HAB_BEAT));
  }
  assert.ok(shown.some((x) => x), 'a beat was shown');
});

test('with the last beat she flutters off two or three tiles, further from him, and stirs nothing; the habit ends next', () => {
  const s = drinking(-4, 0, 0);
  const until = (n) => { while (s.pl.cr_hab_n[s.i] - s.pl.cr_hab_tell[s.i] < n) tick_as(s); };
  until(BEATS - 2);
  const [x, y, ease] = [s.pl.cr_x[s.i], s.pl.cr_y[s.i], s.pl.cr_ease[s.i]];
  const far = cheb(x, y, s.g.x, s.g.y);
  tick_as(s);
  assert.ok(cheb(x, y, s.pl.cr_x[s.i], s.pl.cr_y[s.i]) >= 2 && cheb(x, y, s.pl.cr_x[s.i], s.pl.cr_y[s.i]) <= 3, 'two or three tiles');
  assert.ok(cheb(s.pl.cr_x[s.i], s.pl.cr_y[s.i], s.g.x, s.g.y) > far, 'away from him');
  assert.equal(s.pl.cr_ease[s.i], ease, 'her ease is as it was');
  assert.equal(s.pl.cr_st[s.i], ST_HAB, 'no flight from him: she is not fleeing');
  tick_as(s);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE);
  assert.equal(s.pl.cr_st[s.i], ST_IDLE, 'her day goes on from there');
});

test('with no free tile in his view she stays, and it is no fault', () => {
  const s = drinking(-WINDOW_X, -WINDOW_Y, 0);
  while (s.pl.cr_hab_n[s.i] - s.pl.cr_hab_tell[s.i] < BEATS - 2) tick_as(s);
  const [x, y] = [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];
  tick_as(s, 2);
  assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], [x, y]);
  assert.equal(moment_acts_of(s.g.moment, ID) & MOMENT_ACT_EAT, MOMENT_ACT_EAT, 'her drink was had');
});

// The Peplos's habit of bouncing about: by day at her flowers, in clear air.
function bounce_scene() {
  return dew_scene({ part: PART_MIDDAY });
}

// Ticks until her habit has begun (at most `max` ticks); returns its code.
const bounce_until = (s, max = 120) => dew_until(s, max);

test('at midday she lands at her flowers for her tell, bounces four beats and has bounced for the day', () => {
  const s = bounce_scene();
  assert.equal(bounce_until(s), HAB_BOUNCE);
  assert.equal(night_sleep_of(s.g.night, ID) & BOUNCE_BIT, BOUNCE_BIT);
  assert.equal(night_sleep_of(s.g.night, ID) & DEW_BIT, 0, 'it is not her dew');
  const [fx, fy] = (() => { sites_peplos_place(s.lv, ID, PLACE_FLOWERS, AT); return [AT.x[0], AT.y[0]]; })();
  assert.ok(cheb(s.pl.cr_x[s.i], s.pl.cr_y[s.i], fx, fy) <= 1, 'at her flowers');
  const at = [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];
  tick_as(s, s.pl.cr_hab_tell[s.i] + BEATS - 1);
  assert.notEqual(s.pl.cr_hab[s.i], HAB_NONE, 'three beats are not four');
  tick_as(s, 2);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'it has played');
  assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], at, 'she lands where she bounced: she does not fly off');
  assert.equal(moment_acts_of(s.g.moment, ID) & MOMENT_ACT_EAT, 0, 'and it is no drink');
  tick_as(s, 60);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'once a day');
});

test('a bounce that has only ended is no new tell: the press after her last beat never says "something is starting"', () => {
  const s = bounce_scene();
  assert.equal(bounce_until(s), HAB_BOUNCE);
  game_set_pos(s.g, s.pl.cr_x[s.i] - 4, s.pl.cr_y[s.i]);
  note_take(s.g, s.lv, null, s.i);
  const why = [];
  for (let k = 0; k < BEATS + 3 && (k === 0 || s.pl.cr_hab[s.i] !== HAB_NONE); k++) {
    game_notes_reset(s.g);
    keep_still(s.g, s.lv, null, s.i);
    const at = Array.from(s.g.note_kind.subarray(0, s.g.note_n)).indexOf(MSG_KEPT);
    if (at >= 0) why.push(s.g.note_a[at]);
  }
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'it has played');
  assert.equal(why.includes(KEEP_TELL), false, 'no "something is starting" after an end');
});

test('she bounces in the afternoon too, but not at dawn, at dusk or by night', () => {
  const pm = dew_scene({ part: PART_AFTERNOON });
  assert.equal(bounce_until(pm), HAB_BOUNCE);
  const dusk = dew_scene({ part: PART_DUSK });
  tick_as(dusk, 80);
  assert.equal(night_sleep_of(dusk.g.night, ID) & BOUNCE_BIT, 0);
});

test('rain, or a fog bank arriving at her second beat, loses the bounce, and no note is left', () => {
  const rain = bounce_scene();
  bounce_until(rain);
  tick_as(rain, rain.pl.cr_hab_tell[rain.i] + 1);
  weather_band_set(rain.g.weather, (rain.g.cell % MAP_W) - 1, 1, 0);
  tick_as(rain, 1);
  assert.equal(rain.pl.cr_hab[rain.i], HAB_NONE, 'lost to rain');
  const fog = bounce_scene();
  bounce_until(fog);
  tick_as(fog, fog.pl.cr_hab_tell[fog.i] + 2);
  assert.ok(fog.pl.cr_hab_n[fog.i] - fog.pl.cr_hab_tell[fog.i] >= 1, 'at her second beat');
  weather_bank_set(fog.g.weather, { x: (fog.g.cell % MAP_W) + 0.5, y: ((fog.g.cell / MAP_W) | 0) + 0.5, dx: 0, dy: 0, at: 0 });
  game_notes_reset(fog.g);
  tick_as(fog, 1);
  assert.equal(fog.pl.cr_hab[fog.i], HAB_NONE, 'lost to fog');
  tick_as(fog, 40);
  assert.equal(fog.pl.cr_hab[fog.i], HAB_NONE, 'it does not begin again in fog');
  assert.ok(fog.pl.cr_calm[fog.i] >= 1, 'she settles');
});

test('a step of his that reaches her loses the bounce', () => {
  const s = bounce_scene();
  bounce_until(s);
  tick_as(s, s.pl.cr_hab_tell[s.i] + 2);
  game_set_pos(s.g, s.pl.cr_x[s.i] - 4, s.pl.cr_y[s.i]);
  tick_as(s, 1, step_of(1, GAIT_WALK));
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE);
  tick_as(s, 40);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'not again today');
});

test('the bounce reads as the editor wrote it, and a note at each range leaves her downy feather once', () => {
  assert.equal(habit_row(PEPLOS, HAB_BOUNCE), ROW_BOUNCE);
  const names = [(PEPLOS << 8) | 1];
  assert.equal(habit_tell_line({ msg_a: 0, msg_b: ROW_BOUNCE, names, tell_away: 0 }).startsWith('she lands · her plume tips'), true);
  assert.deepEqual([0, 1, 2, 3].map((k) => habit_beat_line({ msg_b: ROW_BOUNCE, msg_a: k })),
    ['a hop, plume and all', 'another, higher', 'she hardly touches the grass', 'she lands, wings up']);
  const s = bounce_scene();
  bounce_until(s);
  const [px, py] = [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];
  game_set_pos(s.g, px - 8, py);
  assert.notEqual(note_take(s.g, s.lv, null, s.i), 0);
  assert.equal(night_rec(s.g.night, ID, HAB_BOUNCE) & GOT_PLACE, GOT_PLACE);
  game_set_pos(s.g, px - 4, py);
  note_take(s.g, s.lv, null, s.i);
  assert.equal(night_rec(s.g.night, ID, HAB_BOUNCE) & GOT_COAT, GOT_COAT);
  game_set_pos(s.g, px - 1, py);
  note_take(s.g, s.lv, null, s.i);
  assert.equal(night_rec(s.g.night, ID, HAB_BOUNCE) & (GOT_FACE | REC_KEPT), GOT_FACE | REC_KEPT);
  assert.equal(s.g.hold.sample_n, 1);
  assert.equal(s.g.hold.sample_item[0], ITEM_FEATHER);
  note_take(s.g, s.lv, null, s.i);
  assert.equal(s.g.hold.sample_n, 1, 'one wisp only');
});
