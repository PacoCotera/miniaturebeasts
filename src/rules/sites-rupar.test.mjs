// Unit tests of the Rupar's day: her four places by the part of day (sites-rupar.mjs, round.mjs, creatures.mjs creature_places), and of the
// Tuliko's three places and her round of them.
// Run: node --test src/rules/sites-rupar.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { sites_bank, sites_rupar_place } from './sites-rupar.mjs';
import { sites_place } from './sites.mjs';
import { scene_of, wild, step_of, GAIT_CREEP } from './wild-scene.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { ST_EAT, ST_IDLE, ST_HAB, SITE_LAND, SITE_OUTCROP, TILE_KEY } from '../data/creatures.mjs';
import { FEAT_BUSH, T_ROCK } from '../data/walk.mjs';
import { PART_FROM, PART_MORNING, PART_MIDDAY, PART_AFTERNOON, PART_NIGHT } from '../data/day.mjs';
import {
  PLACE_FRUIT, PLACE_SUN, PLACE_DEN, PLACE_BANK, PLACE_STONES, ROUND_MORNING, ROUND_EAT_T, FACE_ROWS, BANK_SITES_MAX,
} from '../data/round.mjs';
import { night_round_of, night_sleep_of, night_sleep_clear, night_met_add, night_rec } from '../state/night.mjs';
import { weather_band_set, weather_bank_set } from '../state/weather.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { HAB_NONE, HAB_SUN, HAB_BANK, ROW_SUN, ROW_BANK, BEATS, HAB_SAMPLE, REC_NOTED, GOT_COAT, GOT_FACE, GOT_PLACE, REC_KEPT, habit_row }
  from '../data/habit.mjs';
import { ITEM_CLAW } from '../data/hold.mjs';
import { SP_RUPAR } from '../data/species.mjs';
import { SUN_DAY_BIT } from '../data/sun.mjs';
import { habit_tell_line, habit_beat_line, habit_note_line } from '../ui/habit-lines.mjs';
import { note_take } from './note.mjs';
import { game_set_pos, game_notes_reset } from '../state/game.mjs';
import { keep_still } from './keep.mjs';
import { her_foot } from '../main-scene.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { MSG_HAB_BEAT } from '../data/codes.mjs';
import { fruit_add } from '../state/fruit.mjs';
import { cheb } from './cheb.mjs';
import { walk_check } from '../state/edge.mjs';
import { dug_set_out, dug_day_turn, dug_ways_put } from '../state/dug.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, WHY_OPEN, WHY_RIM, WHY_BLOCKED } from '../data/walk.mjs';
import { DUG_WAY } from '../data/dug.mjs';
import { level_walks, level_kind } from '../state/level.mjs';
import { PART_DAWN, PART_DUSK } from '../data/day.mjs';
import { PLACE_TULIKO_BUSH, PLACE_TULIKO_EDGE, PLACE_TULIKO_TRUNK, PLACE_OF_PART_TULIKO } from '../data/round.mjs';
import { SP_FLAGS, SPF_NAMED, SPF_ROUND, SPF_PLACES, SPF_EATS, SP_SETTLE, SETTLE_NONE } from '../data/species.mjs';
import { FAM_TREES } from '../data/creatures.mjs';
import { sites_tuliko_place } from './sites-rupar.mjs';
import { round_places_stand } from './round.mjs';
import { cassettes_after_act } from './cassette.mjs';
import { cassette_set } from '../state/cassette.mjs';
import { night_rec_set } from '../state/night.mjs';
import { CASSETTE_GROUND, CASSETTE_WAITS } from '../data/cassette.mjs';
import { round_cassette_thing } from './pod-stop.mjs';
import { moment_ate } from './moment.mjs';
import { TULIKO_NAMES, NAMES_BY_KIND, NAME_TAGS } from '../data/loika-names.mjs';
import { HER_PLACES_OF_KIND, HAUNT_LEAVES, HAUNT_OPEN, HAUNT_TRUNK } from '../data/her.mjs';
import { WORD_HER_HAUNT } from '../data/prints-words.mjs';

const BUSH = [16, 10];
const SUN = [19, 11];
const OUTCROP = [20, 3];
const LIP = 3;          // the lip row of the face; its rock rows are 4 to 6 and its foot row 7
const FOOT = LIP + FACE_ROWS + 1;
const ID = 50;
const NAME = (7 << 8) | 1;   // her name's number: the Rupar's kind and a first name

// A 24 x 14 place, open ground with a wall of face across x 4 to 4 + `face` - 1 (rock rows 4 to 6 under a raised lip row 3 and row 2). The
// bush, the sunning site and the outcrop come when asked. A Rupar (id 50), named unless `named` is 0, stands at (14, 8).
function day_scene({ bush = 1, sun = 1, face = 8, outcrop = 0, named = 1 } = {}) {
  const p = place_hand(24, 14);
  p.clear.fill(1);
  for (let x = 0; x < p.width; x++) for (let y = 0; y <= LIP; y++) p.raised[y * p.width + x] = 1;
  for (let x = 4; x < 4 + face; x++) for (let row = 1; row <= FACE_ROWS; row++) p.steep[(LIP + row) * p.width + x] = 1;
  if (bush) place_hand_piece(p, 0, FEAT_BUSH, 1, BUSH[0], BUSH[1]);
  const s = scene_of(p);
  const sites = s.lv.cw.sites;
  const add = (kind, at) => {
    sites.kind[sites.count] = kind;
    sites.x[sites.count] = at[0];
    sites.y[sites.count] = at[1];
    sites.hollow[sites.count] = 0;
    sites.id[sites.count] = sites.count;
    sites.count += 1;
  };
  if (outcrop) add(SITE_OUTCROP, OUTCROP);
  if (sun) add(SITE_LAND, SUN);
  s.g.roster.count = 1;
  s.g.roster.id[0] = ID;
  game_set_pos(s.g, 1, 12);
  if (named === 1) night_met_add(s.g.night, ID, NAME);
  return { ...s, i: wild(s, { id: ID, sp: 7, x: 14, y: 8 }) };
}

const AT = { x: [0], y: [0] };
const place_of = (s, which) => {
  assert.equal(sites_rupar_place(s.lv, ID, which, AT), 1);
  return [AT.x[0], AT.y[0]];
};

function tick(s, times) {
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
  }
}

// Sets the light a long way into the part and ticks until she is within `reach` tiles of `at` (at most 90 ticks).
function comes_to(s, part, at, reach = 0) {
  s.g.spent = PART_FROM[part] + 100;
  for (let k = 0; k < 90 && cheb(s.pl.cr_x[s.i], s.pl.cr_y[s.i], at[0], at[1]) > reach; k++) tick(s, 1);
  return cheb(s.pl.cr_x[s.i], s.pl.cr_y[s.i], at[0], at[1]) <= reach;
}

test('a place with all four: her fruit, sun, den and bank, the same for the same seed and id', () => {
  const s = day_scene();
  assert.deepEqual(place_of(s, PLACE_FRUIT), BUSH);
  assert.deepEqual(place_of(s, PLACE_SUN), SUN);
  const den = place_of(s, PLACE_DEN);
  assert.equal(den[1], FOOT);
  assert.ok(den[0] >= 4 && den[0] < 12);
  assert.deepEqual(place_of(s, PLACE_BANK), [6, FOOT]);   // the middle two of the first window of 6
  for (const which of [PLACE_FRUIT, PLACE_SUN, PLACE_DEN, PLACE_BANK]) assert.deepEqual(place_of(s, which), place_of(s, which));
});

test('the bank test: 6 whole faces with ground at the foot and on the top make a bank; 5 do not; a top that is not raised does not', () => {
  const out = { count: 0, left: new Uint8Array(BANK_SITES_MAX), lip: new Uint8Array(BANK_SITES_MAX) };
  assert.equal(sites_bank(day_scene({ face: 6 }).lv, out), 1);
  assert.deepEqual([out.left[0], out.lip[0]], [6, LIP]);
  assert.equal(sites_bank(day_scene({ face: 5 }).lv, out), 0);
  const low = day_scene();
  low.lv.grid.raised.fill(0);
  assert.equal(sites_bank(low.lv, out), 0);
});

test('no fruit bush: her morning is at her sunning spot', () => {
  const s = day_scene({ bush: 0 });
  assert.deepEqual(place_of(s, PLACE_FRUIT), SUN);
});

test('no sunning spot: her midday is at her den; a bank is her afternoon still', () => {
  const s = day_scene({ sun: 0 });
  assert.deepEqual(place_of(s, PLACE_SUN), place_of(s, PLACE_DEN));
  assert.deepEqual(place_of(s, PLACE_BANK), [6, FOOT]);
});

test('no face foot: her den is a quiet site, an outcrop first', () => {
  const s = day_scene({ face: 0, outcrop: 1 });
  assert.deepEqual(place_of(s, PLACE_DEN), OUTCROP);
});

test('no bank: her afternoon is at her sunning spot', () => {
  const s = day_scene({ face: 5 });
  assert.deepEqual(place_of(s, PLACE_BANK), SUN);
});

test('no site at all: no place of hers, and she wanders', () => {
  const s = day_scene({ bush: 0, sun: 0, face: 0 });
  assert.equal(sites_rupar_place(s.lv, ID, PLACE_FRUIT, AT), 0);
  assert.equal(sites_rupar_place(s.lv, ID, PLACE_BANK, AT), 0);
});

test('the Tuikis keeps her row: the same place for her three parts whatever the Rupar lacks', () => {
  const s = day_scene({ face: 0, outcrop: 1 });
  assert.equal(sites_place(s.lv, ID, PLACE_STONES, AT), 1);
  assert.deepEqual([AT.x[0], AT.y[0]], OUTCROP);
});

test('in the morning she sets out, comes to her bush, stands beside it and eats once, then is idle', () => {
  const s = day_scene();
  tick(s, 1);   // her dawn: she is bound for her den
  const at = [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];
  s.g.spent = PART_FROM[PART_MORNING] + 1;
  tick(s, 1);
  const stop = [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];
  assert.ok(cheb(stop[0], stop[1], BUSH[0], BUSH[1]) >= cheb(at[0], at[1], BUSH[0], BUSH[1]) - 1, 'not yet set out for her bush');
  assert.ok(comes_to(s, PART_MORNING, BUSH, 1));
  tick(s, 1);
  assert.equal(s.pl.cr_st[s.i], ST_EAT);
  assert.equal(night_round_of(s.g.night, ID) & ROUND_MORNING, ROUND_MORNING);
  tick(s, ROUND_EAT_T + 1);
  assert.equal(s.pl.cr_st[s.i], ST_IDLE);
  tick(s, 30);
  assert.notEqual(s.pl.cr_st[s.i], ST_EAT, 'one meal in the morning');
});

test('at midday she is at her sunning spot, in the afternoon at the foot of her bank, at night at her den', () => {
  const s = day_scene();
  assert.ok(comes_to(s, PART_MIDDAY, SUN, 1));
  assert.ok(comes_to(s, PART_AFTERNOON, [6, FOOT], 1));
  const den = place_of(s, PLACE_DEN);
  assert.ok(comes_to(s, PART_NIGHT, den, 1));
});

test('his fruit brings her at any hour: she eats it and the day goes on after', () => {
  const s = day_scene();
  s.g.spent = PART_FROM[PART_MIDDAY] + 1;
  fruit_add(s.pl.fruit, 10, 8, 1);
  game_set_pos(s.g, 6, 8);
  let ate = false;
  for (let k = 0; k < 60 && !ate; k++) {
    tick(s, 1);
    ate = s.pl.cr_st[s.i] === ST_EAT;
  }
  assert.ok(ate);
});

// The rim lines of the face of day_scene: the lip row's way down and the first face row's way up, along the whole wall.
function rimmed(s, face = 8) {
  const w = s.lv.grid.width;
  for (let x = 4; x < 4 + face; x++) {
    s.lv.grid.rim[LIP * w + x] |= 1 << DIR_DOWN;
    s.lv.grid.rim[(LIP + 1) * w + x] |= 1 << DIR_UP;
    for (let row = 1; row <= FACE_ROWS; row++) s.lv.grid.tiles[(LIP + row) * w + x] = T_ROCK;
  }
  return s;
}

// Ticks until her bank habit plays (at most 120 ticks); 1 when it does.
function until_bank(s) {
  for (let k = 0; k < 120 && s.pl.cr_hab[s.i] !== HAB_BANK; k++) tick(s, 1);
  return s.pl.cr_hab[s.i] === HAB_BANK;
}

// Ticks until her habit is at beat `n` (the beats are counted from 0; her tell is before the first).
function to_beat(s, n) {
  for (let k = 0; k < 20 && s.pl.cr_hab_n[s.i] - s.pl.cr_hab_tell[s.i] < n; k++) tick(s, 1);
  return s.pl.cr_hab_n[s.i] - s.pl.cr_hab_tell[s.i];
}

const goes = (s, x, y, dir) => walk_check(s.lv, x, y, dir) === WHY_OPEN;

test('at her bank she digs three times and the way opens whole; he walks it up and down, a column each side still refuses', () => {
  const s = rimmed(day_scene());
  assert.equal(goes(s, 6, LIP, DIR_DOWN), false, 'the face is whole');
  assert.ok(comes_to(s, PART_AFTERNOON, [6, FOOT], 1));
  assert.ok(until_bank(s));
  assert.equal(dug_count_ways(s), 0, 'her tell');
  assert.equal(to_beat(s, 0), 0);
  assert.equal(dug_count_ways(s), 0, 'the first dig');
  to_beat(s, 1);
  assert.equal(dug_count_ways(s), 0, 'the second dig');
  to_beat(s, 2);
  assert.equal(dug_count_ways(s), 1, 'the third dig opens it');
  assert.equal(s.lv.way_n, 1);
  for (let y = LIP + 1; y <= LIP + FACE_ROWS; y++) for (const x of [6, 7]) assert.equal(level_walks(s.lv, y * 24 + x), 1);
  assert.equal(level_kind(s.lv, (LIP + 1) * 24 + 6), s.lv.grid.tiles[FOOT * 24 + 6], 'a dug tile is the ground at its foot');
  for (const x of [6, 7]) {
    assert.ok(goes(s, x, LIP, DIR_DOWN) && goes(s, x, LIP + 1, DIR_DOWN) && goes(s, x, LIP + 3, DIR_DOWN));
    assert.ok(goes(s, x, FOOT, DIR_UP) && goes(s, x, LIP + 2, DIR_UP) && goes(s, x, LIP + 1, DIR_UP));
  }
  for (const x of [5, 8]) {
    assert.equal(walk_check(s.lv, x, LIP, DIR_DOWN), WHY_RIM);
    assert.equal(walk_check(s.lv, x, FOOT, DIR_UP), WHY_BLOCKED);
  }
  assert.equal(walk_check(s.lv, 6, LIP + 2, DIR_LEFT), WHY_BLOCKED, 'the cut has rock beside it');
  to_beat(s, 3);
  tick(s, 2);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'the fourth beat stands her up');
  assert.ok(comes_to(s, PART_AFTERNOON, [6, LIP - 1], 0), 'she goes up it to the top');
  tick(s, 30);
  assert.equal(dug_count_ways(s), 1, 'once a site');
});

function dug_count_ways(s) {
  let n = 0;
  for (let k = 0; k < s.g.dug.count; k++) if (s.g.dug.kind[k] === DUG_WAY) n += 1;
  return n;
}

test('startled at the second dig: the habit is lost and nothing is dug; startled after the third, the way stays', () => {
  const s = rimmed(day_scene());
  assert.ok(comes_to(s, PART_AFTERNOON, [6, FOOT], 1));
  assert.ok(until_bank(s));
  to_beat(s, 1);
  s.g.acts += 1;
  creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_CREEP, { strike: (FOOT + 1) * TILE_KEY + 6 }));
  tick(s, 2);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'lost');
  assert.equal(dug_count_ways(s), 0);
  assert.equal(s.lv.way_n, 0);
  assert.equal(goes(s, 6, LIP, DIR_DOWN), false);
  const t = rimmed(day_scene());
  assert.ok(comes_to(t, PART_AFTERNOON, [6, FOOT], 1));
  assert.ok(until_bank(t));
  to_beat(t, 2);
  t.g.acts += 1;
  creatures_tick(t.g, t.lv, 0, step_of(0, GAIT_CREEP, { strike: (FOOT + 1) * TILE_KEY + 6 }));
  tick(t, 2);
  assert.equal(t.pl.cr_hab[t.i], HAB_NONE, 'lost');
  assert.equal(dug_count_ways(t), 1, 'the way stays');
});

test('no dig at midday; a new set-out makes the face whole', () => {
  const s = rimmed(day_scene());
  assert.ok(comes_to(s, PART_MIDDAY, SUN, 1));
  tick(s, 12);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE);
  assert.ok(comes_to(s, PART_AFTERNOON, [6, FOOT], 1));
  assert.ok(until_bank(s));
  to_beat(s, 2);
  assert.equal(s.lv.way_n, 1);
  dug_set_out(s.g.dug);
  dug_ways_put(s.g.dug, s.g.cell, s.lv);
  assert.equal(s.lv.way_n, 0);
  assert.equal(goes(s, 6, LIP, DIR_DOWN), false);
  // the same afternoon the face stays whole: a bank dug today is not dug again before the night
  s.g.spent = PART_FROM[PART_AFTERNOON] + 100;
  tick(s, 60);
  assert.equal(s.lv.way_n, 0);
  assert.equal(dug_count_ways(s), 0);
  dug_day_turn(s.g.dug);
  assert.ok(until_bank(s));
  to_beat(s, 2);
  assert.equal(s.lv.way_n, 1);
});

test('three Rupars at her bank: the lowest id digs at the foot, the others wait round it, then all use the way', () => {
  const s = rimmed(day_scene());
  const crew = [ID, ID + 1, ID + 2];
  s.g.roster.count = 3;
  crew.forEach((id, k) => { s.g.roster.id[k] = id; s.g.roster.sp[k] = 7; s.g.roster.cell[k] = s.lv.cw.cell; s.g.roster.cv[k] = 0; });
  const rest = crew.slice(1).map((id, k) => wild(s, { id, sp: 7, x: 12 + k, y: 9 }));
  const all = [s.i, ...rest];
  for (const id of crew) night_met_add(s.g.night, id, NAME);
  s.g.spent = PART_FROM[PART_AFTERNOON] + 100;
  let most = 0;
  const diggers = new Set();
  for (let k = 0; k < 90; k++) {
    tick(s, 1);
    for (const i of all) if (s.pl.cr_hab[i] === HAB_BANK) diggers.add(s.pl.cr_id[i]);
    most = Math.max(most, all.filter((i) => s.pl.cr_hab[i] === HAB_BANK).length);
  }
  assert.equal(most, 1, 'one digs at a time');
  assert.equal(diggers.size, 1, 'only one of them plays it');
  assert.equal(dug_count_ways(s), 1, 'the way is open');
  for (const i of all) assert.ok(cheb(s.pl.cr_x[i], s.pl.cr_y[i], 6, LIP - 1) <= 1, 'all of them go up it');
});

test('before the way is dug the others stand apart within four tiles of the foot', () => {
  const s = rimmed(day_scene());
  const crew = [ID, ID + 1, ID + 2, ID + 3];
  s.g.roster.count = 4;
  crew.forEach((id, k) => { s.g.roster.id[k] = id; s.g.roster.sp[k] = 7; s.g.roster.cell[k] = s.lv.cw.cell; s.g.roster.cv[k] = 0; });
  const rest = crew.slice(1).map((id, k) => wild(s, { id, sp: 7, x: 12 + k, y: 9 }));
  const all = [s.i, ...rest];
  s.g.spent = PART_FROM[PART_AFTERNOON] + 100;
  tick(s, 2);   // the afternoon's places are drawn
  for (let k = 0; k < 40 && dug_count_ways(s) === 0 && all.every((i) => s.pl.cr_hab[i] !== HAB_BANK); k++) tick(s, 1);
  const stands = all.map((i) => [s.pl.cr_x[i], s.pl.cr_y[i]]);
  for (const [x, y] of stands) assert.ok(cheb(x, y, 6, FOOT) <= 5, 'near the foot');
  assert.equal(new Set(stands.map(([x, y]) => x + ',' + y)).size, 4, 'each on a tile of her own');
});

test('her bank habit: its words, and a note at each range: far says her bank, mid her coat, near her face and her shed claw', () => {
  const row = habit_row(SP_RUPAR, HAB_BANK);
  assert.equal(row, ROW_BANK);
  const names = new Uint16Array(64);
  names[ID] = NAME;
  const named = habit_tell_line({ msg_a: 7 | ((ID + 1) << 3), msg_b: row, names, tell_away: 0 });
  assert.ok(named.endsWith(' scratches at the bank · digging up a bank · keep still to note it'), named);
  const beats = [0, 1, 2, 3].map((k) => habit_beat_line({ msg_a: k, msg_b: row }));
  assert.deepEqual(beats, ['the spade paws go', 'the earth slides down behind', 'the soil climbs the wall', 'there is a way up now']);
  assert.equal(HAB_SAMPLE[row], ITEM_CLAW);
  const s = rimmed(day_scene());
  assert.ok(comes_to(s, PART_AFTERNOON, [6, FOOT], 1));
  assert.ok(until_bank(s));
  const rec = () => night_rec(s.g.night, ID, HAB_BANK);
  game_set_pos(s.g, 6, FOOT + 6);   // far
  assert.notEqual(note_take(s.g, s.lv, null, s.i), 0);
  assert.equal(rec() & (GOT_COAT | GOT_FACE | GOT_PLACE), GOT_PLACE);
  game_set_pos(s.g, 6, FOOT + 4);   // mid
  note_take(s.g, s.lv, null, s.i);
  assert.equal(rec() & GOT_COAT, GOT_COAT);
  game_set_pos(s.g, 6, FOOT + 1);   // near
  const near = habit_note_line({ msg_a: ID, msg_b: note_take(s.g, s.lv, null, s.i), names });
  assert.ok(near.endsWith(' · her face · a shed claw for the Station'), near);
  assert.equal(rec() & (GOT_FACE | REC_KEPT), GOT_FACE | REC_KEPT);
  assert.deepEqual([s.g.hold.sample_n, s.g.hold.sample_item[0]], [1, ITEM_CLAW]);
});

// ---------- her slats to the sun (rules/sun.mjs): midday, at her sunning spot, in clear air, once a day ----------

// Ticks until her habit plays (at most `max` ticks); returns the habit code.
function until_sun(s, max = 90) {
  for (let k = 0; k < max && s.pl.cr_hab[s.i] === HAB_NONE; k++) tick(s, 1);
  return s.pl.cr_hab[s.i];
}

test('at midday she lies at her sunning spot, tells standing still, plays four beats and is done for the day', () => {
  const s = day_scene({ face: 0 });
  s.g.spent = PART_FROM[PART_MIDDAY] + 100;
  assert.equal(until_sun(s), HAB_SUN);
  assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], SUN, 'at her spot');
  assert.equal(s.pl.cr_st[s.i], ST_HAB);
  tick(s, 1);
  assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], SUN, 'still in her tell');
  tick(s, BEATS + 3);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'played');
  assert.equal(night_sleep_of(s.g.night, ID) & SUN_DAY_BIT, SUN_DAY_BIT);
  tick(s, 30);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'once a day');
  night_sleep_clear(s.g.night);
  s.g.spent = PART_FROM[PART_MIDDAY] + 100;
  assert.equal(until_sun(s, 30), HAB_SUN, 'the next day it is due again');
});

test('none in the morning, none in rain, none in fog, and not where the place has no sunning spot', () => {
  const morning = day_scene({ face: 0 });
  morning.g.spent = PART_FROM[PART_MORNING] + 100;
  assert.equal(until_sun(morning, 60), HAB_NONE);
  const wet = day_scene({ face: 0 });
  weather_band_set(wet.g.weather, (wet.g.cell % MAP_W) - 1, 1, 0);
  wet.g.spent = PART_FROM[PART_MIDDAY] + 100;
  assert.equal(until_sun(wet, 60), HAB_NONE);
  const fog = day_scene({ face: 0 });
  weather_bank_set(fog.g.weather, { x: (fog.g.cell % MAP_W) + 0.5, y: ((fog.g.cell / MAP_W) | 0) + 0.5, dx: 0, dy: 0, at: 0 });
  fog.g.spent = PART_FROM[PART_MIDDAY] + 100;
  assert.equal(until_sun(fog, 60), HAB_NONE);
  const bare = day_scene({ sun: 0, face: 0, outcrop: 1 });
  bare.g.spent = PART_FROM[PART_MIDDAY] + 100;
  assert.equal(until_sun(bare, 60), HAB_NONE, 'her midday is at her den there');
});

test('a strike near her at the third beat sends her off: the habit is lost, and not tried again that day', () => {
  const s = day_scene({ face: 0 });
  s.g.spent = PART_FROM[PART_MIDDAY] + 100;
  until_sun(s);
  tick(s, 2 + 3);   // her tell and two beats
  assert.equal(s.pl.cr_hab[s.i], HAB_SUN);
  s.g.acts += 1;
  creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_CREEP, { strike: (SUN[1] + 1) * TILE_KEY + SUN[0] }));
  tick(s, 2);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'lost');
  assert.notEqual(s.pl.cr_st[s.i], ST_HAB);
  tick(s, 30);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'no second try that day');
});

test('an unnamed Rupar neither lies down to the sun nor uses up her day; named, she does', () => {
  const s = day_scene({ face: 0, named: 0 });
  s.g.spent = PART_FROM[PART_MIDDAY] + 100;
  assert.equal(until_sun(s, 60), HAB_NONE, 'no habit unnamed');
  assert.equal(night_sleep_of(s.g.night, ID) & SUN_DAY_BIT, 0, 'her day is not used up');
  night_met_add(s.g.night, ID, NAME);
  assert.equal(until_sun(s, 30), HAB_SUN, 'named, the same day she plays it');
});

test('a beat names the Rupar it is about, and the box follows her, not the first one playing', () => {
  const s = day_scene({ face: 0 });
  const other = ID + 1;
  s.g.roster.count = 2;
  s.g.roster.id[1] = other;
  const j = wild(s, { id: other, sp: 7, x: 10, y: 3 });   // above the first, so she comes first in the list of one playing the row
  s.pl.cr_hab[j] = HAB_SUN;
  s.pl.cr_hab[s.i] = HAB_SUN;
  s.pl.cr_y[s.i] = 7;
  s.g.phase = PHASE_PLACE;
  s.g.cam = { x: 0, y: 0 };
  const beat = (id) => ({ msg_kind: MSG_HAB_BEAT, msg_a: 1 | ((id + 1) << 3), msg_b: ROW_SUN });
  const lower = her_foot({ game: s.g }, beat(ID));
  const higher = her_foot({ game: s.g }, beat(other));
  assert.ok(lower > higher && higher > 0, 'each beat finds its own Rupar: ' + lower + ' and ' + higher);
  assert.equal(habit_beat_line(beat(ID)), 'she holds them there', 'the id above the beat does not change its words');
});

test('one Keep still press ends at a beat of her slats in his sight, as it does for the other kinds', () => {
  const s = day_scene({ face: 0 });
  s.g.spent = PART_FROM[PART_MIDDAY] + 100;
  until_sun(s);
  game_set_pos(s.g, SUN[0] - 4, SUN[1]);
  tick(s, s.pl.cr_hab_tell[s.i]);
  note_take(s.g, s.lv, null, s.i);
  game_notes_reset(s.g);
  const [from, beats] = [s.g.spent, s.g.beats_made];
  keep_still(s.g, s.lv, null, s.i);
  assert.ok(s.g.spent - from <= 3, 'the beat ended the press: ' + (s.g.spent - from));
  assert.equal(s.g.beats_made, beats + 1, 'one beat was shown');
});

test('two of a herd who draw the same sunning spot: the second stands on a tile beside it, by her id', () => {
  const s = day_scene({ face: 0 });
  const other = ID + 1;
  s.g.roster.count = 2;
  s.g.roster.id[1] = other;
  const j = wild(s, { id: other, sp: 7, x: 10, y: 8 });
  s.g.spent = PART_FROM[PART_MIDDAY] + 100;
  for (let k = 0; k < 90; k++) tick(s, 1);
  const a = [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];
  const b = [s.pl.cr_x[j], s.pl.cr_y[j]];
  assert.notDeepEqual(a, b, 'never on one tile');
  assert.ok(cheb(a[0], a[1], SUN[0], SUN[1]) <= 1 && cheb(b[0], b[1], SUN[0], SUN[1]) <= 1, 'both at the spot');
  assert.ok(s.pl.cr_hab[j] !== HAB_NONE || night_sleep_of(s.g.night, other) !== 0 || cheb(b[0], b[1], SUN[0], SUN[1]) === 1);
});

test('her words: the tell and the four beats, the card, a far note says where in the sun, a near note leaves no keepsake', () => {
  const s = day_scene({ face: 0 });
  const names = new Uint16Array(256);
  names[ID] = NAME;
  s.g.spent = PART_FROM[PART_MIDDAY] + 100;
  until_sun(s);
  const plain = habit_tell_line({ msg_a: 0, msg_b: ROW_SUN, names, tell_away: 0 });
  assert.equal(plain, 'she turns her side to the sun · slats to the sun · learned');
  const beats = [0, 1, 2, 3].map((k) => habit_beat_line({ msg_a: k, msg_b: ROW_SUN }));
  assert.deepEqual(beats, ['her slats tip to the light', 'she holds them there', 'she hardly moves', 'her slats settle again']);
  game_set_pos(s.g, SUN[0] + 8, SUN[1]);   // far
  const far = note_take(s.g, s.lv, null, s.i);
  assert.notEqual(far, 0);
  assert.ok(habit_note_line({ msg_a: ID, msg_b: far, names }).includes(' · in the sun'), habit_note_line({ msg_a: ID, msg_b: far, names }));
  game_set_pos(s.g, SUN[0] + 1, SUN[1]);   // near
  note_take(s.g, s.lv, null, s.i);
  assert.equal(s.g.hold.sample_n, 0, 'no keepsake for this habit');
});

// ---------- the Tuliko's day (her places are drawn in sites-rupar.mjs) ----------
const TULIKO = 19;
const TUL_ID = 62;
const TUL_W = 24, TUL_H = 14;
const TUL_DROP = [10, 11, 12, 13];   // the columns of the drop: rock on rows 6 to 8, the lip on row 5, the foot on row 9

// An open place with the given bushes, trees (props of the place) and open-ground sites (`glade`), each [x, y]; `drop` adds a drop of
// four columns.
function tul_scene({ bushes = [], groves = [], drop = false, glade = [] } = {}) {
  const p = place_hand(TUL_W, TUL_H);
  p.clear.fill(1);
  bushes.forEach((b, k) => place_hand_piece(p, 0, FEAT_BUSH, k + 1, b[0], b[1]));
  if (drop) for (let y = 0; y < 6; y++) for (const x of TUL_DROP) p.raised[y * TUL_W + x] = 1;
  if (drop) for (let y = 6; y < 9; y++) for (const x of TUL_DROP) p.steep[y * TUL_W + x] = 1;
  const s = scene_of(p);
  if (drop) for (let y = 6; y < 9; y++) for (const x of TUL_DROP) s.lv.grid.tiles[y * TUL_W + x] = 1;   // the fixture's kind 1 is a wall
  const sites = s.lv.cw.sites;
  const cw = s.lv.cw;
  cw.prop_n = groves.length;
  cw.prop_fam = Uint8Array.from(groves.map(() => FAM_TREES));
  cw.prop_x = Int16Array.from(groves.map((g) => g[0]));
  cw.prop_y = Int16Array.from(groves.map((g) => g[1]));
  glade.forEach((g, k) => { sites.kind[k] = SITE_LAND; sites.x[k] = g[0]; sites.y[k] = g[1]; });
  sites.count = glade.length;
  s.g.roster.count = 1;
  s.g.roster.id[0] = TUL_ID;
  game_set_pos(s.g, 1, 12);
  return s;
}

const TUL_AT = { x: [0], y: [0] };
const tul_place_of = (s, which, id = TUL_ID) => {
  assert.equal(sites_tuliko_place(s.lv, id, which, TUL_AT), 1);
  return [TUL_AT.x[0], TUL_AT.y[0]];
};
const tul_one_of = (tile, list) => list.some((t) => t[0] === tile[0] && t[1] === tile[1]);

function tul_tick(s, times) {
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
  }
}

test('the Tuliko is named, keeps a round and places, eats, and has her own table of 44', () => {
  const bits = SPF_NAMED | SPF_ROUND | SPF_PLACES | SPF_EATS;
  assert.equal(SP_FLAGS[TULIKO] & bits, bits);
  assert.equal(NAMES_BY_KIND[TULIKO], TULIKO_NAMES);
  assert.equal(NAME_TAGS[TULIKO], 'tuliko-names');
  assert.equal(TULIKO_NAMES.length, 44);
  assert.equal(new Set(TULIKO_NAMES).size, 44);
  assert.ok(TULIKO_NAMES.every((name) => name.length <= 8));
});

test('her bush is a fruit bush of the place, her edge the lip of a drop, her trunk a tree', () => {
  const s = tul_scene({ bushes: [[4, 3], [6, 10]], groves: [[18, 3], [20, 10]], drop: true });
  assert.ok(tul_one_of(tul_place_of(s, PLACE_TULIKO_BUSH), [[4, 3], [6, 10]]));
  const edge = tul_place_of(s, PLACE_TULIKO_EDGE);
  assert.ok(TUL_DROP.includes(edge[0]) && edge[1] === 5, 'the lip, one row over the rock: ' + edge);
  assert.ok(tul_one_of(tul_place_of(s, PLACE_TULIKO_TRUNK), [[18, 3], [20, 10]]));
});

test('with no bush her bush is the leaves of another trunk than her own; with one trunk, that one', () => {
  const two = tul_scene({ groves: [[18, 3], [20, 10]] });
  assert.notDeepEqual(tul_place_of(two, PLACE_TULIKO_BUSH), tul_place_of(two, PLACE_TULIKO_TRUNK));
  const one = tul_scene({ groves: [[18, 3]] });
  assert.deepEqual(tul_place_of(one, PLACE_TULIKO_BUSH), [18, 3]);
});

test('with no drop her edge is an open glade of the place', () => {
  const s = tul_scene({ groves: [[18, 3]], glade: [[3, 8]] });
  assert.deepEqual(tul_place_of(s, PLACE_TULIKO_EDGE), [3, 8]);
});

test('with no bush, no drop and no grove she keeps a quiet site; with no site at all, no day', () => {
  const quiet = tul_scene({ glade: [[3, 8]] });
  for (const which of [PLACE_TULIKO_BUSH, PLACE_TULIKO_EDGE, PLACE_TULIKO_TRUNK]) assert.deepEqual(tul_place_of(quiet, which), [3, 8]);
  const none = tul_scene({});
  assert.equal(sites_tuliko_place(none.lv, TUL_ID, PLACE_TULIKO_TRUNK, TUL_AT), 0);
});

test('two Tulikos of one place do not all keep the same bush, edge and trunk', () => {
  const s = tul_scene({ bushes: [[2, 2], [5, 4], [3, 11], [8, 12]], groves: [[16, 2], [20, 5], [18, 11], [22, 8]], drop: true });
  for (const which of [PLACE_TULIKO_BUSH, PLACE_TULIKO_EDGE, PLACE_TULIKO_TRUNK]) {
    const seen = new Set();
    for (let id = 40; id < 60; id++) seen.add(tul_place_of(s, which, id).join());
    assert.ok(seen.size > 1, 'place ' + which);
  }
});

test('her day is a loop: bush, edge, bush, edge, then her trunk from dusk; the way between them is walked twice', () => {
  const s = tul_scene({ bushes: [[3, 3]], groves: [[19, 10]], drop: true });
  const i = wild(s, { id: TUL_ID, sp: TULIKO, x: 19, y: 11 });
  const bush = tul_place_of(s, PLACE_TULIKO_BUSH), edge = tul_place_of(s, PLACE_TULIKO_EDGE), trunk = tul_place_of(s, PLACE_TULIKO_TRUNK);
  const seen = new Map();
  const walk = (part, at, reach, into = 20) => {
    s.g.spent = PART_FROM[part] + into;
    for (let k = 0; k < 160 && cheb(s.pl.cr_x[i], s.pl.cr_y[i], at[0], at[1]) > reach; k++) {
      tul_tick(s, 1);
      const tile = s.pl.cr_x[i] + ',' + s.pl.cr_y[i];
      seen.set(tile, (seen.get(tile) ?? 0) + 1);
    }
    return cheb(s.pl.cr_x[i], s.pl.cr_y[i], at[0], at[1]);
  };
  assert.ok(walk(PART_DAWN, bush, 1) <= 1);
  assert.ok(walk(PART_MORNING, edge, 0) === 0);
  assert.ok(walk(PART_MIDDAY, bush, 1) <= 1);
  assert.ok(walk(PART_AFTERNOON, edge, 0) === 0);
  assert.ok(walk(PART_DUSK, trunk, 1) <= 1);
  assert.ok(walk(PART_NIGHT, trunk, 1) <= 1);
  assert.ok([...seen.values()].some((n) => n >= 2), 'she passes some tile twice in the day');
  assert.deepEqual(PLACE_OF_PART_TULIKO.slice(4), [PLACE_TULIKO_TRUNK, PLACE_TULIKO_TRUNK, PLACE_TULIKO_TRUNK]);
});

test('she stands beside her trunk and her bush, not on them', () => {
  const s = tul_scene({ bushes: [[3, 3]], groves: [[19, 10]] });
  s.lv.grid.tiles[10 * TUL_W + 19] = 1;   // a trunk is a wall (the fixture's kind 1)
  for (const [which, tile] of [[PLACE_TULIKO_BUSH, [3, 3]], [PLACE_TULIKO_TRUNK, [19, 10]]]) {
    const at = round_places_stand(s.g, s.lv, TUL_ID, -1, which);
    assert.ok(at >= 0);
    assert.equal(cheb(at % TILE_KEY, (at / TILE_KEY) | 0, tile[0], tile[1]), 1);
  }
});

test('a cassette lies beside the trunk of a known Tuliko, one tile off it', () => {
  const s = tul_scene({ groves: [[19, 10]] });
  s.lv.grid.tiles[10 * TUL_W + 19] = 1;
  const i = wild(s, { id: TUL_ID, sp: TULIKO, x: 5, y: 5 });
  night_met_add(s.g.night, TUL_ID, TULIKO * 256 + 1);
  night_rec_set(s.g.night, TUL_ID, HAB_SUN, REC_NOTED);
  cassette_set(s.g.cassette, [{ no: 5 * 6, looks: ['a'] }]);
  cassettes_after_act(s.g, s.lv);
  const k = 5 * 6;
  assert.equal(s.g.cassette.state[k], CASSETTE_GROUND);
  assert.equal(s.g.cassette.owner[k], TUL_ID);
  assert.ok(cheb(s.g.cassette.x[k], s.g.cassette.y[k], 19, 10) <= 2 && cheb(s.g.cassette.x[k], s.g.cassette.y[k], 19, 10) >= 1);
  assert.ok(i >= 0);
});

test('a Tuliko whose place has no tree keeps a quiet site for her trunk, and no cassette lies there, where a tree is one can', () => {
  const s = tul_scene({ glade: [[10, 10]] });
  const first = wild(s, { id: TUL_ID, sp: TULIKO, x: 5, y: 5 });
  night_met_add(s.g.night, TUL_ID, TULIKO * 256 + 1);
  night_rec_set(s.g.night, TUL_ID, HAB_SUN, REC_NOTED);
  cassette_set(s.g.cassette, [{ no: 5 * 6, looks: ['a'] }]);
  cassettes_after_act(s.g, s.lv);
  assert.ok(first >= 0);
  assert.equal(round_places_stand(s.g, s.lv, TUL_ID, -1, PLACE_TULIKO_TRUNK) >= 0, true);   // she still has her stand-in
  assert.equal(s.g.cassette.state[5 * 6], CASSETTE_WAITS);
  const grove = tul_scene({ groves: [[19, 10]] });
  grove.lv.grid.tiles[10 * TUL_W + 19] = 1;
  assert.ok(round_cassette_thing(grove.lv, TUL_ID, 5) >= 0);
  assert.equal(round_cassette_thing(s.lv, TUL_ID, 5), -1);
});

test('two Tulikos that keep one bush both have a tile to stand on: the second takes one no picture hides her on', () => {
  const s = tul_scene({ bushes: [[3, 3]] });
  const first = round_places_stand(s.g, s.lv, TUL_ID, -1, PLACE_TULIKO_BUSH);
  wild(s, { id: TUL_ID, sp: TULIKO, x: first % TILE_KEY, y: (first / TILE_KEY) | 0 });
  const second = round_places_stand(s.g, s.lv, TUL_ID + 1, -1, PLACE_TULIKO_BUSH);
  assert.ok(second >= 0 && second !== first);
});

test('her page says three places in the editor\'s words, true where she has no bush or no drop', () => {
  const rows = HER_PLACES_OF_KIND.get(TULIKO);
  assert.equal(rows.length, 6);
  assert.deepEqual(rows.map((r) => WORD_HER_HAUNT[r]),
    ['out in the wood', 'out in the open', 'out in the wood', 'out in the open', 'asleep in the wood', 'asleep in the wood']);
  assert.deepEqual([rows[0], rows[1], rows[4]], [HAUNT_LEAVES, HAUNT_OPEN, HAUNT_TRUNK]);
});

test('settling for him and eating his fruit do not bond her: no fed mark, so no pod at dusk', () => {
  assert.equal(SP_SETTLE[TULIKO], SETTLE_NONE);
  const s = tul_scene({ bushes: [[3, 3]], groves: [[19, 10]] });
  const i = wild(s, { id: TUL_ID, sp: TULIKO, x: 12, y: 7 });
  night_met_add(s.g.night, TUL_ID, (TULIKO << 8) | 1);
  for (let k = 0; k < 40; k++) tul_tick(s, 1);   // he waits beside her
  moment_ate(s.g, s.lv, i);
  assert.equal(s.g.night.fed[TUL_ID], 0);
  assert.equal(s.g.night.fed_n, 0);
});
