// Unit tests of the Tuikis's pod (rules/moment.mjs, rules/night.mjs): a named Tuikis that settled for him today is her pod at nightfall.
// Run: node --test src/rules/tuikis-pod.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { night_fall, night_dusk } from './night.mjs';
import { scene_of, wild, step_of, GAIT_CREEP } from './wild-scene.test.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { SITE_GROVE, SITE_OUTCROP } from '../data/creatures.mjs';
import { PART_FROM, PART_MORNING, PART_MIDDAY, PART_DUSK, PART_NIGHT } from '../data/day.mjs';
import { HOW_NIGHT } from '../data/night.mjs';
import { MSG_DUSK_FED } from '../data/codes.mjs';
import { game_set_pos, game_here } from '../state/game.mjs';
import { night_met_add, night_fed_clear } from '../state/night.mjs';
import { night_dusk_fed } from '../ui/night-lines.mjs';
import { loika_name } from '../data/loika-names.mjs';
import { cheb } from './cheb.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { weather_band_set } from '../state/weather.mjs';

const GROVE = [4, 8];
const ID = 44;
const NAME_NO = 256 + 3;   // the Tuikis table's third name

// A place with her burrow (a hollow grove) at (4, 8) and a Tuikis (id 44) at dusk; he stands still 3 tiles from the grove.
function scene(outcrop = 1) {
  const s = scene_of(place_hand(24, 11));
  const sites = s.lv.cw.sites;
  const add = (kind, at, hollow) => {
    sites.kind[sites.count] = kind;
    sites.x[sites.count] = at[0];
    sites.y[sites.count] = at[1];
    sites.hollow[sites.count] = hollow;
    sites.id[sites.count] = sites.count;
    sites.count += 1;
  };
  if (outcrop) add(SITE_OUTCROP, [14, 4], 0);   // her stones; the grove is then her burrow
  add(SITE_GROVE, GROVE, 1);
  s.g.roster.count = 1;
  s.g.roster.id[0] = ID;
  game_set_pos(s.g, 2, 5);
  s.i = wild(s, { id: ID, sp: 1, x: 6, y: 5 });
  s.pl = game_here(s.g);
  return s;
}

function tick(s) {
  s.g.acts += 1;
  creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
}

// She goes to her burrow at dusk, he keeps still 3 tiles off her, and she settles: ticks until the day's bonded list holds her.
function settles(s, part = PART_DUSK) {
  s.g.spent = PART_FROM[part] + 1;
  for (let k = 0; k < 60 && cheb(s.pl.cr_x[s.i], s.pl.cr_y[s.i], GROVE[0], GROVE[1]) > 1; k++) tick(s);
  game_set_pos(s.g, GROVE[0] + 3, GROVE[1]);
  for (let k = 0; k < 40 && s.g.night.fed[ID] === 0; k++) tick(s);
  return s.g.night.fed[ID] === 1;
}

function nightfall(s) {
  s.g.spent = PART_FROM[PART_NIGHT] + 1;
  night_fall(s.g, s.lv, 0);
}

test('a named Tuikis that settled for him today is her pod at nightfall, with her kind, id and name', () => {
  const s = scene();
  night_met_add(s.g.night, ID, NAME_NO);
  assert.ok(settles(s));
  nightfall(s);
  const pod = game_here(s.g).pod;
  assert.equal(pod.count, 1);
  assert.equal(pod.loika[0], ID);
  assert.equal(pod.sp[0], 1);
  assert.equal(pod.how[0], HOW_NIGHT);
  assert.equal(game_here(s.g).cr_n, 0, 'she is out of the creatures of the place');
});

test('a named Tuikis that settles in the night itself lies down in her pod at once', () => {
  const s = scene();
  night_met_add(s.g.night, ID, NAME_NO);
  settles(s, PART_NIGHT);
  assert.equal(game_here(s.g).pod.count, 1);
  assert.equal(game_here(s.g).pod.loika[0], ID);
  assert.equal(game_here(s.g).cr_n, 0);
});

test('a Tuikis with no name that settles is no pod', () => {
  const s = scene();
  assert.equal(settles(s), false);
  assert.equal(s.g.night.fed_n, 0);
  nightfall(s);
  assert.equal(game_here(s.g).pod.count, 0);
});

test('a named Tuikis that settled yesterday only is no pod tonight', () => {
  const s = scene();
  night_met_add(s.g.night, ID, NAME_NO);
  assert.ok(settles(s));
  night_fed_clear(s.g.night);   // a new day
  nightfall(s);
  assert.equal(game_here(s.g).pod.count, 0);
});

test('a named Tuikis that only drank is no pod (nobody bonded)', () => {
  const s = scene();
  night_met_add(s.g.night, ID, NAME_NO);
  nightfall(s);
  assert.equal(s.g.night.fed_n, 0);
  assert.equal(game_here(s.g).pod.count, 0);
});

test('the dusk line names her and says she settled', () => {
  const s = scene();
  night_met_add(s.g.night, ID, NAME_NO);
  assert.ok(settles(s));
  s.g.spent = PART_FROM[PART_DUSK] + 1;
  night_dusk(s.g, 0);
  assert.equal(s.g.note_kind[s.g.note_n - 1], MSG_DUSK_FED);
  const line = night_dusk_fed({ names: s.g.night.name_no, msg_a: ID, msg_b: 0 });
  const tail = ' settled for you. Tonight she sleeps in her pod. Walk to it and take her up before dawn.';
  assert.equal(line.includes(loika_name(s.g.night.name_no, ID) + tail), true);
});

test('a named Tuikis that settled in the morning keeps her round: her pod forms at her burrow', () => {
  const s = scene(0);
  night_met_add(s.g.night, ID, NAME_NO);
  s.g.spent = PART_FROM[PART_MORNING] + 1;
  s.pl.cr_x[s.i] = GROVE[0] + 1;
  s.pl.cr_y[s.i] = GROVE[1];
  game_set_pos(s.g, GROVE[0] + 4, GROVE[1]);
  for (let k = 0; k < 60 && s.g.night.fed[ID] === 0; k++) tick(s);
  assert.equal(s.g.night.fed[ID], 1, 'she settled in the morning');
  game_set_pos(s.g, 20, 5);
  for (let y = 0; y < 11; y++) s.lv.grid.shelter[y * s.lv.grid.width + 21] = 1;   // cover far from her burrow
  weather_band_set(s.g.weather, (s.g.cell % MAP_W) - 1, 1, 0);
  s.g.spent = PART_FROM[PART_MIDDAY];
  for (let k = 0; k < 40; k++) tick(s);   // rain sends her to the cover
  s.g.weather.band_on = 0;
  for (let part = PART_MORNING; part <= PART_DUSK; part++) {
    s.g.spent = PART_FROM[part] + 1;
    for (let k = 0; k < 80; k++) tick(s);
  
  }
  assert.ok(cheb(s.pl.cr_x[s.i], s.pl.cr_y[s.i], GROVE[0], GROVE[1]) <= 1, 'she lies at her burrow at dusk');
  nightfall(s);
  const pod = game_here(s.g).pod;
  assert.equal(pod.count, 1);
  assert.ok(cheb(pod.x[0], pod.y[0], GROVE[0], GROVE[1]) <= 1, 'her pod is at her burrow');
});
