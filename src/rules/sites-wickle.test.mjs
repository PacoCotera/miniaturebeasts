// Unit tests of the Wickle's day: her three places by the part of day (sites-wickle.mjs, round.mjs, creatures.mjs creature_places), her
// stand beside the cup, and a startled one's way to a grass tile another holds.
// Run: node --test src/rules/sites-wickle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { sites_peplos_place } from './sites-peplos.mjs';
import { scene_of, wild, step_of, GAIT_CREEP, GAIT_WALK } from './wild-scene.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { TILE, APRON } from '../data/walk.mjs';
import { PART_FROM, PART_DAWN, PART_MIDDAY, PART_AFTERNOON, PART_DUSK } from '../data/day.mjs';
import { PLACE_FLOWERS, PLACE_DEW, PLACE_ROOST } from '../data/round.mjs';
import { SP_FLAGS, SPF_NAMED, SPF_ROUND, SPF_PLACES } from '../data/species.mjs';
import { game_set_pos } from '../state/game.mjs';
import { cheb } from './cheb.mjs';
import { ST_EAT, ST_HAB, MOMENT_ACT_EAT } from '../data/creatures.mjs';
import { moment_acts_of } from '../state/moment.mjs';
import { night_met_add, night_fed_of, night_sleep_of } from '../state/night.mjs';
import { seek_start } from './seek.mjs';
import { sites_wickle_place } from './sites-wickle.mjs';
import { round_places_stand } from './round.mjs';
import { TILE_KEY } from '../data/creatures.mjs';
import { T_TALL } from '../data/walk.mjs';
import { PART_NIGHT } from '../data/day.mjs';
import { PLACE_GRASS, PLACE_GRASS_CUP, PLACE_GRASS_EDGE } from '../data/round.mjs';
import { flight_start, flight_act } from './flight.mjs';
import { dive_act } from './dive.mjs';
import { WICKLE_NAMES } from '../data/loika-names.mjs';
import { PEPLOS_NAMES, NAMES_BY_KIND } from '../data/loika-names.mjs';
import { HAB_NONE, HAB_GAZE, HAB_SWAY, GAZE_DAY_BIT, GAZE_BROKEN_BIT, BEATS } from '../data/habit.mjs';
import { SWAY_DAY_BIT } from '../data/sway.mjs';
import { game_notes_reset } from '../state/game.mjs';
import { game_cr_calm } from '../state/creature-turn.mjs';
import { settle_stays } from './settle.mjs';
import { sway_to_come, round_grass_is_tall } from './round.mjs';
import { SETTLE_STAYS_AT } from '../data/creatures.mjs';
import { night_sleep_set } from '../state/night.mjs';
import { weather_band_set } from '../state/weather.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { habit_beat_line, habit_tell_line } from '../ui/habit-lines.mjs';
import { cr_face_own } from './cr-step.mjs';
import { game_cr_face } from '../state/creature-turn.mjs';

const PEPLOS = 11;
const ID = 60;
const FLOWER_SPRITE = 100;   // a decal of the flowers' run (data/beat.mjs PLANT_RUNS)
const TUFT_SPRITE = 125;
const CLUMP_SPRITE = 140;   // a tall clump, 15 x 19 px (data/round.mjs WICKLE_CLUMP_SPRITES)
const CUP = [18, 10];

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

const WICKLE = 16;
const WID = 61;

// The Peplos's scene with the tall 19 px clumps (each [x, y], a decal of sprite 140) and long-grass tiles (each [x, y] of the ground).
function grass_scene({ clumps = [], long = [], extra = [], ...rest } = {}) {
  const s = scene({ extra: extra.concat(clumps.map((c) => [CLUMP_SPRITE, c[0], c[1]])), ...rest });
  for (const [x, y] of long) s.lv.grid.tiles[y * s.lv.grid.width + x] = T_TALL;
  s.lv.blocked = Uint8Array.from([0, 0]);   // tall grass is walked on (the fixture's kind 1 is a wall)
  s.g.roster.id[0] = WID;
  return s;
}
const wickle_at = (s, which) => {
  assert.equal(sites_wickle_place(s.lv, WID, which, AT), 1);
  return [AT.x[0], AT.y[0]];
};

test('the Wickle is named, keeps a round and places, and has her own table of 44', () => {
  assert.equal(SP_FLAGS[WICKLE] & (SPF_NAMED | SPF_ROUND | SPF_PLACES), SPF_NAMED | SPF_ROUND | SPF_PLACES);
  assert.equal(NAMES_BY_KIND[WICKLE], WICKLE_NAMES);
  assert.equal(WICKLE_NAMES.length, 44);
  assert.equal(new Set(WICKLE_NAMES).size, 44);
  assert.ok(WICKLE_NAMES.every((name) => name.length <= 8));
});

test('her grass is a tall clump of the place before long grass, long grass'
  + ' before a flower; her cup is the nearest cup, else her grass', () => {
  const clumps = grass_scene({ clumps: [[5, 3], [9, 8]], long: [[2, 2]] });
  assert.ok([[5, 3], [9, 8]].some((c) => c[0] === wickle_at(clumps, PLACE_GRASS)[0] && c[1] === wickle_at(clumps, PLACE_GRASS)[1]));
  assert.deepEqual(wickle_at(clumps, PLACE_GRASS), wickle_at(clumps, PLACE_GRASS), 'the same every time');
  assert.deepEqual(wickle_at(grass_scene({ long: [[2, 2]] }), PLACE_GRASS), [2, 2]);
  const flowers = grass_scene({});
  assert.ok([[6, 4], [8, 9]].some((f) => f[0] === wickle_at(flowers, PLACE_GRASS)[0] && f[1] === wickle_at(flowers, PLACE_GRASS)[1]));
  assert.deepEqual(wickle_at(clumps, PLACE_GRASS_CUP), CUP);
  const bare = grass_scene({ clumps: [[5, 3]], cups: [] });
  assert.deepEqual(wickle_at(bare, PLACE_GRASS_CUP), [5, 3]);
  const none = grass_scene({ plants: [] });
  assert.equal(sites_wickle_place(none.lv, WID, PLACE_GRASS, AT), 0, 'no grass, no clump, no flower: no day');
});

test('her edge is a clear tile beside her grass, not in it', () => {
  const s = grass_scene({ clumps: [[5, 3]], long: [[6, 3], [4, 3], [5, 4]] });
  const [x, y] = wickle_at(s, PLACE_GRASS_EDGE);
  assert.equal(cheb(x, y, 5, 3), 1);
  assert.ok(![[6, 3], [4, 3], [5, 4], [5, 3]].some((t) => t[0] === x && t[1] === y));
});

// He does not wait here: a Wickle he waits beside settles where she is (rules/settle.mjs), as she may anywhere.
test('her day: the cup at dawn, her grass at midday, her edge at dusk, her grass again at night', () => {
  const s = grass_scene({ clumps: [[8, 9]] });
  const i = wild(s, { id: WID, sp: WICKLE, x: 12, y: 7 });
  assert.ok(comes_to(s, i, PART_DAWN, CUP, 1, 0) <= 1);
  assert.equal(comes_to(s, i, PART_MIDDAY, [8, 9], 0, 0), 0);
  const edge = wickle_at(s, PLACE_GRASS_EDGE);
  assert.equal(comes_to(s, i, PART_DUSK, edge, 0, 0, 20), 0);
  assert.equal(comes_to(s, i, PART_NIGHT, [8, 9], 0, 0), 0);
});

test('eight at one cup, a second cup two tiles off: two on its sides, the others farther out with a free tile between', () => {
  const s = grass_scene({ clumps: [[8, 9]], cups: [CUP, [CUP[0] + 2, CUP[1] + 2]] });
  const at = [];
  const who = [];
  for (let k = 0; k < 8; k++) {
    const tile = round_places_stand(s.g, s.lv, WID, -1, PLACE_GRASS_CUP);
    at.push([tile % TILE_KEY, (tile / TILE_KEY) | 0]);
    who.push(wild(s, { id: WID + 10 * k, sp: WICKLE, x: at[k][0], y: at[k][1] }));
  }
  assert.equal(at.filter(([x, y]) => cheb(x, y, CUP[0], CUP[1]) <= 1).length, 2);
  for (const [x, y] of at) assert.equal((x === CUP[0] && y === CUP[1]) || (x === CUP[0] + 2 && y === CUP[1] + 2), false, 'no stand is a cup tile');
  for (let a = 2; a < 5; a++) for (let b = 0; b < a; b++) assert.ok(cheb(...at[a], ...at[b]) > 1, a + ' beside ' + b);
  // 20 more actions at dawn with both cups full: the six who wait never move (0, under main's stir step: this open scene has none), the two on its sides drink and keep facing it
  s.lv.feat_full[0] = 1;
  s.lv.feat_full[1] = 1;
  s.g.spent = PART_FROM[PART_DAWN] + 100;
  tick(s, 60, 1);   // each settles to her stand with the whole herd about her (they were first placed one by one)
  const moved = new Array(8).fill(0);
  let last = who.map((a) => [s.pl.cr_x[a], s.pl.cr_y[a]].join());
  for (let k = 0; k < 20; k++) {
    tick(s, 1, 1);
    for (let a = 0; a < 8; a++) {
      const now = [s.pl.cr_x[who[a]], s.pl.cr_y[who[a]]].join();
      if (now !== last[a]) moved[a] += 1;
      last[a] = now;
    }
  }
  for (let a = 0; a < 8; a++) if (cheb(s.pl.cr_x[who[a]], s.pl.cr_y[who[a]], CUP[0], CUP[1]) > 1) assert.equal(moved[a], 0, a + ' waits');
  for (const a of who.slice(0, 2)) assert.equal(s.pl.cr_face[a], Math.sign(CUP[0] - s.pl.cr_x[a]), a + ' faces the cup');
});

test('beside a cup on either side she keeps facing it: her own way is for open ground', () => {
  for (const side of [-1, 1]) {
    const s = grass_scene({ clumps: [[8, 9]] });
    const i = wild(s, { id: WID, sp: WICKLE, x: CUP[0] + side, y: CUP[1] });
    game_cr_face(s.g, i, -side);
    cr_face_own(s.g, s.lv, i);
    assert.equal(s.pl.cr_face[i], -side, 'side ' + side);
  }
});

const WATCH = 2;   // data/creatures.mjs ST_WATCH
const FLEE = 3;   // ST_FLEE
const DIVE = 8;   // ST_DIVE

test('startled, a Wickle rocks off to the nearest tall grass within 5 tiles and stands there', () => {
  const s = grass_scene({ long: [[14, 7], [10, 3]] });
  const i = wild(s, { id: WID, sp: WICKLE, x: 11, y: 7 });
  game_set_pos(s.g, 9, 7);
  flight_start(s.g, s.lv, i);
  for (let k = 0; k < 6 && s.pl.cr_st[i] !== WATCH; k++) dive_act(s.g, s.lv, i, 0);
  assert.deepEqual([s.pl.cr_x[i], s.pl.cr_y[i], s.pl.cr_st[i]], [14, 7, WATCH]);
});

test('with no tall grass within 5 tiles she runs her own two tiles', () => {
  const s = grass_scene({ long: [[1, 1]] });
  const i = wild(s, { id: WID, sp: WICKLE, x: 12, y: 7 });
  game_set_pos(s.g, 10, 7);
  flight_start(s.g, s.lv, i);
  assert.equal(s.pl.cr_st[i], FLEE);
  flight_act(s.g, s.lv, i);
  assert.equal(cheb(s.pl.cr_x[i], s.pl.cr_y[i], 12, 7), 2);
});

test('asleep in her grass at last light and the night: she keeps her tile (a wait line says wander only for a moved tile)', () => {
  const s = grass_scene({ clumps: [[8, 9]] });
  const i = wild(s, { id: WID, sp: WICKLE, x: 12, y: 7 });
  assert.equal(comes_to(s, i, PART_NIGHT, [8, 9], 0, 0), 0);
  const at = [s.pl.cr_x[i], s.pl.cr_y[i]];
  for (const waiting of [0, 1]) {
    for (let k = 0; k < 80; k++) {
      tick(s, 1, waiting);
      assert.deepEqual([s.pl.cr_x[i], s.pl.cr_y[i]], at);
    }
  }
});

test('her stand at the cup is a tile beside it, never the cup\'s own', () => {
  const s = grass_scene({ clumps: [[5, 3]] });
  const at = round_places_stand(s.g, s.lv, WID, -1, PLACE_GRASS_CUP);
  assert.ok(at >= 0);
  assert.equal(cheb(at % TILE_KEY, (at / TILE_KEY) | 0, CUP[0], CUP[1]), 1);
});

test('her stand at the cup is the tile east of it, else west, else one farther out with a free tile between', () => {
  const s = grass_scene({ clumps: [[5, 3]] });
  assert.equal(round_places_stand(s.g, s.lv, WID, -1, PLACE_GRASS_CUP), CUP[1] * TILE_KEY + CUP[0] + 1);
  wild(s, { id: WID + 1, sp: WICKLE, x: CUP[0] + 1, y: CUP[1] });   // another of the herd stands east
  assert.equal(round_places_stand(s.g, s.lv, WID, -1, PLACE_GRASS_CUP), CUP[1] * TILE_KEY + CUP[0] - 1);
  wild(s, { id: WID + 2, sp: WICKLE, x: CUP[0] - 1, y: CUP[1] });
  const last = round_places_stand(s.g, s.lv, WID, -1, PLACE_GRASS_CUP);
  assert.equal(cheb(last % TILE_KEY, (last / TILE_KEY) | 0, CUP[0], CUP[1]), 2);
});

test('a startled one whose grass tile another holds ends her flight at once', () => {
  const s = grass_scene({ long: [[14, 7]] });
  const i = wild(s, { id: WID, sp: WICKLE, x: 11, y: 7 });
  game_set_pos(s.g, 9, 7);
  flight_start(s.g, s.lv, i);
  assert.equal(s.pl.cr_st[i], DIVE);
  wild(s, { id: WID + 1, sp: WICKLE, x: 14, y: 7 });   // another takes the tile after she set out
  for (let k = 0; k < 12 && s.pl.cr_st[i] !== WATCH; k++) dive_act(s.g, s.lv, i, 0);
  assert.equal(s.pl.cr_st[i], WATCH);
});

// Her frames are drawn from the side: a Wickle drinks only from a cup on the tile east or west of her, and her cr_fid names it.
const NEAR = [CUP[0] + 3, CUP[1]];   // a second cup three tiles east of the first
function drink_of(from, times = 4) {
  const s = grass_scene({ clumps: [[5, 3]], cups: [CUP, NEAR] });
  s.lv.feat_full[0] = s.lv.feat_full[1] = 1;
  const i = wild(s, { id: WID, sp: WICKLE, x: from[0], y: from[1] });
  s.g.spent = PART_FROM[PART_DAWN] + 100;
  let drinking = false;
  for (let k = 0; k < times; k++) {
    tick(s, 1, 0);
    drinking = drinking || s.pl.cr_st[i] === ST_EAT;
  }
  return { s, i, drinking };
}

test('one of the herd west of a cup drinks from it and leans east; her cr_fid names that cup', () => {
  const { s, i, drinking } = drink_of([CUP[0] - 1, CUP[1]]);
  assert.equal(drinking, true);
  const slot = s.pl.cr_fid[i];
  assert.deepEqual([s.lv.feat_x[slot], s.lv.feat_y[slot]], CUP);
});

test('one north of the cup, or at its corner, does not set out for it and drinks none: nothing is marked', () => {
  for (const from of [[CUP[0], CUP[1] - 1], [CUP[0] + 1, CUP[1] + 1], [CUP[0], CUP[1] + 1]]) {
    const { s, i } = drink_of(from, 0);
    assert.equal(seek_start(s.g, s.lv, i, { fog: 0, raining: 0 }), 0, String(from));
    assert.notEqual(s.pl.cr_st[i], ST_EAT);
    assert.equal(moment_acts_of(s.g.moment, WID) & MOMENT_ACT_EAT, 0);
  }
});

test('a named Wickle drinks as the unnamed one does: no habit holds her at the cup', () => {
  const s = grass_scene({ clumps: [[5, 3]], cups: [CUP, NEAR] });
  s.lv.feat_full[0] = s.lv.feat_full[1] = 1;
  const i = wild(s, { id: WID, sp: WICKLE, x: CUP[0] - 1, y: CUP[1] });
  night_met_add(s.g.night, WID, (WICKLE << 8) | 1);
  s.g.spent = PART_FROM[PART_DAWN] + 100;
  const seen = new Set();
  for (let k = 0; k < 12; k++) {
    tick(s, 1, 0);
    seen.add(s.pl.cr_st[i]);
  }
  assert.ok(seen.has(ST_EAT));
  assert.ok(!seen.has(ST_HAB));
});

// ---------- her dusk gaze (rules/habit.mjs gaze_tick) ----------
const WNAME = (WICKLE << 8) | 1;   // her kind in the high byte of her name's number
const WID2 = WID + 1;

// A named Wickle at her edge at dusk, he beside her; `him` is where he stands (tiles from her edge, east).
function gaze_scene(him = 2) {
  const s = grass_scene({ clumps: [[8, 9]] });
  night_met_add(s.g.night, WID, WNAME);
  const [ex, ey] = wickle_at(s, PLACE_GRASS_EDGE);
  const i = wild(s, { id: WID, sp: WICKLE, x: ex, y: ey });
  s.g.spent = PART_FROM[PART_DUSK] + 20;
  game_notes_reset(s.g);
  game_set_pos(s.g, Math.min(22, ex + him), ey);
  return { ...s, i };
}

const still = () => step_of(0, GAIT_CREEP, { waiting: 1 });
function gaze_tick(s, times, step = still()) {
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, step);
  }
}
function gaze_begin(s) {
  for (let k = 0; k < 60 && s.pl.cr_hab[s.i] === HAB_NONE; k++) gaze_tick(s, 1);
  return s.pl.cr_hab[s.i];
}
function gaze_through(s, step = still()) {
  for (let k = 0; k < 40 && s.pl.cr_hab[s.i] !== HAB_NONE; k++) gaze_tick(s, 1, step);
}

test('at dusk at her edge she stops for her tell and four beats, once a day, and a whole watch bonds her for the night', () => {
  const s = gaze_scene(2);
  assert.equal(gaze_begin(s), HAB_GAZE);
  assert.equal(night_sleep_of(s.g.night, WID) & GAZE_DAY_BIT, GAZE_DAY_BIT);
  gaze_through(s);
  assert.equal(night_fed_of(s.g.night, WID), 1, 'her pod comes of the gaze');
  assert.equal(night_sleep_of(s.g.night, WID) & GAZE_BROKEN_BIT, 0);
  gaze_tick(s, 40);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'once a day');
});

test('once her last line is shown her pod is sure: his next press may be a step, creeping or walking', () => {
  for (const gait of [GAIT_CREEP, GAIT_WALK]) {
    const s = gaze_scene(2);
    gaze_begin(s);
    while (s.pl.cr_hab_n[s.i] + 1 - s.pl.cr_hab_tell[s.i] < BEATS) {
      assert.equal(night_fed_of(s.g.night, WID), 0, 'no pod before her last line');
      gaze_tick(s, 1);   // he stands still to her fourth beat: her last line is shown
    }
    assert.equal(s.pl.cr_hab[s.i], HAB_GAZE);
    gaze_tick(s, 1, step_of(1, gait));   // his very next press is a step
    assert.equal(night_sleep_of(s.g.night, WID) & GAZE_BROKEN_BIT, 0, 'the gaze was seen to its end: nothing breaks it now');
    assert.equal(night_fed_of(s.g.night, WID), 1, 'her pod is sure');
  }
});

test('a step of his that does not reach her, one tile too far, or a stir: the gaze plays and bonds nothing', () => {
  const stepped = gaze_scene(4);
  gaze_begin(stepped);
  gaze_tick(stepped, stepped.pl.cr_hab_tell[stepped.i] + 1);
  gaze_tick(stepped, 1, step_of(1, GAIT_CREEP));
  assert.equal(stepped.pl.cr_hab[stepped.i], HAB_GAZE, 'a creeping step four tiles off does not reach her');
  gaze_through(stepped);
  assert.equal(night_fed_of(stepped.g.night, WID), 0);
  const far = gaze_scene(6);
  gaze_begin(far);
  gaze_through(far);
  assert.equal(night_fed_of(far.g.night, WID), 0, 'from 6 tiles: none');
  const stirred = gaze_scene(2);
  gaze_begin(stirred);
  stirred.pl.cr_ease[stirred.i] = 1;
  gaze_through(stirred);
  assert.equal(night_fed_of(stirred.g.night, WID), 0, 'stirred: none');
});

test('his steps after her tell and up to her first beat cost nothing: walking nearer as the tell says keeps her pod', () => {
  const s = gaze_scene(6);   // six tiles off: the tell is said to a far stand
  gaze_begin(s);
  const [ex] = wickle_at(s, PLACE_GRASS_EDGE);
  const nearer = () => {
    if (s.g.x - ex > 4) game_set_pos(s.g, s.g.x - 1, s.g.y);
    gaze_tick(s, 1, step_of(1, GAIT_CREEP));
  };
  while (s.pl.cr_hab_n[s.i] + 1 - s.pl.cr_hab_tell[s.i] < 0) nearer();   // each press of the tell, a step nearer
  nearer();   // the press that plays her first beat
  assert.equal(s.pl.cr_hab[s.i], HAB_GAZE, 'her gaze plays on');
  assert.equal(s.g.x - ex <= 5, true, 'he stands within GAZE_NEAR when the beats play');
  gaze_through(s);
  assert.equal(night_fed_of(s.g.night, WID), 1, 'her pod is his');
  assert.equal(night_sleep_of(s.g.night, WID) & GAZE_BROKEN_BIT, 0);
});

test('his step that reaches her loses the gaze; rain at dusk begins none and rain that falls loses it', () => {
  const s = gaze_scene(2);
  gaze_begin(s);
  gaze_tick(s, s.pl.cr_hab_tell[s.i] + 1);
  gaze_tick(s, 1, step_of(1, GAIT_WALK));
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'lost');
  assert.equal(night_fed_of(s.g.night, WID), 0);
  const wet = gaze_scene(2);
  weather_band_set(wet.g.weather, (wet.g.cell % MAP_W) - 1, 1, 0);
  gaze_tick(wet, 60);
  assert.equal(night_sleep_of(wet.g.night, WID), 0, 'none begins under rain');
  const dry = gaze_scene(2);
  gaze_begin(dry);
  weather_band_set(dry.g.weather, (dry.g.cell % MAP_W) - 1, 1, 0);
  gaze_tick(dry, 1);
  assert.equal(dry.pl.cr_hab[dry.i], HAB_NONE, 'rain that falls loses it');
  assert.equal(night_fed_of(dry.g.night, WID), 0);
});

test('her gaze comes before her settle: a count she has does not hold her, rain at dusk lets her settle', () => {
  const s = gaze_scene(3);
  game_cr_calm(s.g, s.i, SETTLE_STAYS_AT + 5);   // settled all the afternoon, he waits on
  assert.equal(gaze_begin(s), HAB_GAZE, 'she gets up, goes to her edge and looks up');
  const wet = gaze_scene(3);
  weather_band_set(wet.g.weather, (wet.g.cell % MAP_W) - 1, 1, 0);
  game_cr_calm(wet.g, wet.i, SETTLE_STAYS_AT + 5);
  assert.equal(settle_stays(wet.g, wet.i), 1, 'rain: she settles as today');
  const late = gaze_scene(3);
  late.g.spent = PART_FROM[PART_DUSK] + 120;   // the dusk's last light: her gaze can no longer begin, she settles
  game_cr_calm(late.g, late.i, SETTLE_STAYS_AT + 5);
  assert.equal(settle_stays(late.g, late.i), 1, 'her gaze cannot begin any more: she settles');
  const done = gaze_scene(3);
  night_sleep_set(done.g.night, WID, GAZE_DAY_BIT);   // her gaze has been today
  game_cr_calm(done.g, done.i, SETTLE_STAYS_AT + 5);
  assert.equal(settle_stays(done.g, done.i), 1, 'after her gaze she settles');
});

test('one scene at a time: two Wickles due at once, the second waits with her day unused', () => {
  const s = gaze_scene(2);
  night_met_add(s.g.night, WID2, WNAME + 1);
  const [ex, ey] = wickle_at(s, PLACE_GRASS_EDGE);
  const j = wild(s, { id: WID2, sp: WICKLE, x: ex, y: ey });
  for (let k = 0; k < 60 && s.pl.cr_hab[s.i] === HAB_NONE && s.pl.cr_hab[j] === HAB_NONE; k++) gaze_tick(s, 1);   // who stands first
  assert.ok(s.pl.cr_hab[s.i] === HAB_GAZE || s.pl.cr_hab[j] === HAB_GAZE);
  const first = s.pl.cr_hab[s.i] !== HAB_NONE ? s.i : j;
  const other = first === s.i ? j : s.i;
  assert.equal(s.pl.cr_hab[other], HAB_NONE, 'the other waits');
  assert.equal(night_sleep_of(s.g.night, s.pl.cr_id[other]) & GAZE_DAY_BIT, 0, 'her day unused');
});

test('a settle alone bonds nothing, and her gaze reads as the editor wrote it', () => {
  const s = gaze_scene(3);
  s.g.spent = PART_FROM[PART_MIDDAY] + 20;   // not dusk: no gaze, she settles beside him
  gaze_tick(s, 40);
  assert.equal(night_fed_of(s.g.night, WID), 0);
  const beats = ['she stops in the grass', 'her face tips up', 'still looking, no hurry', 'she gazes straight up'];
  for (let k = 0; k < BEATS; k++) assert.equal(habit_beat_line({ msg_a: k, msg_b: 10 }), beats[k]);
});

// ---------- her sway with the stems (rules/sway.mjs) ----------
// A named Wickle at her grass (a tall clump) in `part`, he 3 tiles off and quiet.
function sway_scene(part = PART_MIDDAY, clumps = [[8, 9]]) {
  const s = grass_scene({ clumps });
  night_met_add(s.g.night, WID, WNAME);
  const [gx, gy] = wickle_at(s, PLACE_GRASS);
  const i = wild(s, { id: WID, sp: WICKLE, x: gx, y: gy });
  s.g.spent = PART_FROM[part] + 20;
  game_notes_reset(s.g);
  game_set_pos(s.g, Math.min(22, gx + 3), gy);
  return { ...s, i };
}
const sway_begin = (s) => {
  for (let k = 0; k < 60 && s.pl.cr_hab[s.i] === HAB_NONE; k++) gaze_tick(s, 1);
  return s.pl.cr_hab[s.i];
};

test('at midday or in the afternoon in her grass she sways for a tell and four beats, once a day, and bonds nothing', () => {
  for (const part of [PART_MIDDAY, PART_AFTERNOON]) {
    const s = sway_scene(part);
    assert.equal(sway_begin(s), HAB_SWAY);
    assert.equal(night_sleep_of(s.g.night, WID) & SWAY_DAY_BIT, SWAY_DAY_BIT);
    gaze_through(s);
    assert.equal(night_fed_of(s.g.night, WID), 0, 'no pod of a sway');
    gaze_tick(s, 40);
    assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'once a day');
  }
});

test('her sway does not begin at dusk, out of her grass or in rain, is lost to rain or a step, and a settle does not hold it', () => {
  assert.equal(sway_begin(sway_scene(PART_DAWN)) === HAB_SWAY, false);
  const open = sway_scene(PART_MIDDAY);
  open.lv.grid.decal_n = 0;   // her tile is open ground now
  assert.equal(sway_begin(open), HAB_NONE, 'only in tall grass or reeds');
  const wet = sway_scene();
  weather_band_set(wet.g.weather, (wet.g.cell % MAP_W) - 1, 1, 0);
  assert.equal(sway_begin(wet), HAB_NONE, 'none begins under rain');
  const dry = sway_scene();
  sway_begin(dry);
  weather_band_set(dry.g.weather, (dry.g.cell % MAP_W) - 1, 1, 0);
  gaze_tick(dry, 1);
  assert.equal(dry.pl.cr_hab[dry.i], HAB_NONE, 'rain that falls loses it');
  const step = sway_scene();
  sway_begin(step);
  gaze_tick(step, 1, step_of(1, GAIT_WALK));
  assert.equal(step.pl.cr_hab[step.i], HAB_NONE, 'a walk that reaches her loses it');
  const settled = sway_scene();
  game_cr_calm(settled.g, settled.i, SETTLE_STAYS_AT + 5);
  assert.equal(comes(settled), 1, 'her sway is to come: a settle does not hold it off');
  assert.equal(sway_begin(settled), HAB_SWAY, 'a count she has does not stop it');
  night_sleep_set(settled.g.night, WID, SWAY_DAY_BIT);   // her sway has been today
  assert.equal(comes(settled), 0, 'after her sway she settles');
  game_cr_calm(settled.g, settled.i, SETTLE_STAYS_AT + 5);
  assert.equal(settle_stays(settled.g, settled.i), 1, 'and stays');
});

const comes = (s, i = s.i) => sway_to_come(s.g, i, round_grass_is_tall(s.lv, s.pl.cr_id[i]));

test('one sway a day in a place: when any Wickle of it has had hers, no other has hers to come, and she settles as on any day', () => {
  const s = sway_scene();
  const [gx, gy] = wickle_at(s, PLACE_GRASS);
  night_met_add(s.g.night, WID2, WNAME);
  const j = wild(s, { id: WID2, sp: WICKLE, x: gx + 1, y: gy });
  assert.deepEqual([comes(s), comes(s, j)], [1, 1], 'both have it to come');
  night_sleep_set(s.g.night, WID, SWAY_DAY_BIT);   // the first has swayed today
  assert.deepEqual([comes(s), comes(s, j)], [0, 0], 'the other has none to come');
  game_cr_calm(s.g, j, SETTLE_STAYS_AT + 5);
  assert.equal(settle_stays(s.g, j), 1, 'she settles');
  assert.equal(sway_begin({ ...s, i: j }), HAB_NONE, 'and does not sway');
});

test('her sway holds off her settle only where her grass for the day is tall grass: a flower is none', () => {
  const s = sway_scene();
  assert.equal(round_grass_is_tall(s.lv, WID), 1);
  assert.equal(comes(s), 1);
  const flowers = scene();   // flowers only
  flowers.g.roster.id[0] = WID;
  night_met_add(flowers.g.night, WID, WNAME);
  const i = wild(flowers, { id: WID, sp: WICKLE, x: 6, y: 4 });
  flowers.g.spent = PART_FROM[PART_MIDDAY] + 20;
  assert.equal(round_grass_is_tall(flowers.lv, WID), 0);
  assert.equal(comes({ ...flowers }, i), 0, 'no grass for her: she settles by day');
  assert.equal(sway_begin({ ...flowers, i }), HAB_NONE);
});

test('her sway reads as the editor wrote it', () => {
  const beats = ['she leans one way', 'then back, with the stems', 'her plume follows, late', 'still again in the grass'];
  for (let k = 0; k < BEATS; k++) assert.equal(habit_beat_line({ msg_a: k, msg_b: 13 }), beats[k]);
  const tell = habit_tell_line({ msg_a: 0, msg_b: 13, names: [], tell_away: 0 });
  assert.equal(tell, 'the grass stirs · she leans · swaying with the stems · learned');
  const unlearned = habit_tell_line({ msg_a: 1, msg_b: 13, names: [], tell_away: 0 });
  assert.equal(unlearned, 'the grass stirs · she leans · swaying with the stems · keep still to note it');
  const named = habit_tell_line({ msg_a: (1 << 3) | 1, msg_b: 13, names: [WNAME], tell_away: 0 });
  assert.equal(named, 'the grass stirs · ' + WICKLE_NAMES[0] + ' leans · swaying with the stems · keep still to note it');
});
