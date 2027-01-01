// Unit tests of the Azkon's day: her three places by the part of day (sites-azkon.mjs, round.mjs, creatures.mjs places_round) and her pod
// at nightfall after his fruit (moment.mjs moment_ate, night.mjs night_fall).
// Run: node --test src/rules/sites-azkon.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { sites_azkon_place } from './sites-azkon.mjs';
import { round_bush } from './round.mjs';
import { night_fall } from './night.mjs';
import { scene_of, wild, step_of, GAIT_CREEP } from './wild-scene.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { ST_EAT, ST_IDLE, SITE_LAND, SITE_OUTCROP } from '../data/creatures.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { PART_FROM, PART_DAWN, PART_MORNING, PART_MIDDAY, PART_NIGHT } from '../data/day.mjs';
import { PLACE_AZKON_FRUIT, PLACE_AZKON_ROCK, PLACE_AZKON_SHELTER, PLACE_DEN, ROUND_EAT_T, ROUND_STOPS } from '../data/round.mjs';
import { HOW_NIGHT } from '../data/night.mjs';
import { night_round_of, night_met_add } from '../state/night.mjs';
import { game_set_pos, game_here } from '../state/game.mjs';
import { fruit_add } from '../state/fruit.mjs';
import { cheb } from './cheb.mjs';
import { night_dusk_fed } from '../ui/night-lines.mjs';

const BUSHES = [[16, 10], [19, 10], [22, 10]];
const OUTCROP = [20, 3];
const SHELTER = [6, 4];   // the tile of the shelter mask nearest her bed
const ID = 50;
const NAME_NO = 6 * 256 + 2;

// A 24 x 14 place of open ground; `bushes` fruit bushes, an outcrop site and a column of shelter at x 6 rows 4 to 5 when asked. An Azkon
// (id 50) stands at (14, 8) and he stands far off.
function day_scene({ bushes = 3, outcrop = 1, shelter = 1, more = [] } = {}) {
  const p = place_hand(24, 14);
  p.clear.fill(1);
  for (let k = 0; k < bushes; k++) place_hand_piece(p, 0, FEAT_BUSH, 1, BUSHES[k][0], BUSHES[k][1]);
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
  for (const rock of more) add(SITE_OUTCROP, rock);
  if (shelter) for (const y of [4, 5]) s.lv.grid.shelter[y * s.lv.grid.width + SHELTER[0]] = 1;
  s.g.roster.count = 1;
  s.g.roster.id[0] = ID;
  game_set_pos(s.g, 1, 12);
  return { ...s, i: wild(s, { id: ID, sp: 6, x: 14, y: 8 }) };
}

const AT = { x: [0], y: [0] };
function place_of(s, which) {
  const found = sites_azkon_place(s.lv, ID, which, round_bush(s.lv, ID, 0), AT);
  return found < 0 ? null : [found, AT.x[0], AT.y[0]];
}

function tick(s, times) {
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
  }
}

const at = (s) => [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];

test('a place with all three: a bush, an outcrop and a sheltered spot, the same for the same seed and id', () => {
  const s = day_scene();
  const bush = place_of(s, PLACE_AZKON_FRUIT);
  assert.equal(bush[0], PLACE_AZKON_FRUIT);
  assert.ok(BUSHES.some((b) => b[0] === bush[1] && b[1] === bush[2]));
  assert.deepEqual(place_of(s, PLACE_AZKON_ROCK), [PLACE_AZKON_ROCK, ...OUTCROP]);
  const shelter = place_of(s, PLACE_AZKON_SHELTER);
  assert.equal(shelter[0], PLACE_AZKON_SHELTER);
  assert.equal(shelter[1], SHELTER[0]);
  for (const which of [PLACE_AZKON_FRUIT, PLACE_AZKON_ROCK, PLACE_AZKON_SHELTER]) assert.deepEqual(place_of(s, which), place_of(s, which));
});

test('her bush is the first stop of her round', () => {
  const s = day_scene();
  const slot = round_bush(s.lv, ID, 0);
  assert.deepEqual(place_of(s, PLACE_AZKON_FRUIT).slice(1), [s.lv.feat_x[slot], s.lv.feat_y[slot]]);
});

test('where a place lacks one, the next stands in: no bush, her outcrop; no outcrop, her shelter; no shelter, her outcrop', () => {
  assert.equal(place_of(day_scene({ bushes: 0 }), PLACE_AZKON_FRUIT)[0], PLACE_AZKON_ROCK);
  assert.equal(place_of(day_scene({ bushes: 0, outcrop: 0 }), PLACE_AZKON_FRUIT)[0], PLACE_AZKON_SHELTER);
  assert.equal(place_of(day_scene({ outcrop: 0 }), PLACE_AZKON_ROCK)[0], PLACE_AZKON_SHELTER);
  assert.equal(place_of(day_scene({ shelter: 0 }), PLACE_AZKON_SHELTER)[0], PLACE_AZKON_ROCK);
});

test('a stand-in outcrop is another one than her day rock: morning, day and night rock differ where the place has three', () => {
  const rocks = { bushes: 0, shelter: 0, more: [[3, 11], [11, 12]] };
  for (let id = 1; id < 40; id++) {
    const s = day_scene(rocks);
    const at = (which) => { const found = sites_azkon_place(s.lv, id, which, -1, AT); return `${found},${AT.x[0]},${AT.y[0]}`; };
    const [morning, day, night] = [PLACE_AZKON_FRUIT, PLACE_AZKON_ROCK, PLACE_AZKON_SHELTER].map(at);
    assert.equal(new Set([morning, day, night]).size, 3, 'id ' + id);
  }
  const two = day_scene({ bushes: 0, shelter: 0, more: [[3, 11]] });
  const rock = (which) => { sites_azkon_place(two.lv, ID, which, -1, AT); return `${AT.x[0]},${AT.y[0]}`; };
  assert.notEqual(rock(PLACE_AZKON_FRUIT), rock(PLACE_AZKON_ROCK));
  assert.notEqual(rock(PLACE_AZKON_SHELTER), rock(PLACE_AZKON_ROCK));
});

test('where the bush and the shelter are there, nothing changes: her own places, her day rock by her own draw', () => {
  const lone = place_of(day_scene(), PLACE_AZKON_ROCK);
  const many = day_scene({ more: [[3, 11], [11, 12]] });
  assert.equal(place_of(many, PLACE_AZKON_FRUIT)[0], PLACE_AZKON_FRUIT);
  assert.equal(place_of(many, PLACE_AZKON_SHELTER)[0], PLACE_AZKON_SHELTER);
  assert.equal(place_of(day_scene(), PLACE_AZKON_ROCK)[0], lone[0]);
});

test('no bush, outcrop or shelter: a quiet site; no site at all: no place and no day', () => {
  const s = day_scene({ bushes: 0, outcrop: 0, shelter: 0 });
  assert.equal(place_of(s, PLACE_AZKON_FRUIT), null);
  const sites = s.lv.cw.sites;
  sites.kind[0] = SITE_LAND;
  sites.x[0] = 9;
  sites.y[0] = 9;
  sites.hollow[0] = 0;
  sites.id[0] = 0;
  sites.count = 1;
  assert.deepEqual(place_of(s, PLACE_AZKON_SHELTER), [PLACE_DEN, 9, 9]);
});

test('in the morning she goes round three bushes, a tile every second action, eats at each, leaves the fruit and does not nap', () => {
  const s = day_scene();
  night_met_add(s.g.night, ID, NAME_NO);
  const bushes_before = s.lv.feat_n;
  s.g.spent = PART_FROM[PART_MORNING] + 1;
  let eats = 0;
  let moved = 0;
  const stops = new Set();
  let last = at(s);
  for (let k = 0; k < 400 && eats < ROUND_STOPS; k++) {
    const was = s.pl.cr_st[s.i];
    tick(s, 1);
    if (was !== ST_EAT && s.pl.cr_st[s.i] === ST_EAT) eats += 1;
    if (at(s)[0] !== last[0] || at(s)[1] !== last[1]) moved += 1;
    assert.ok(cheb(...at(s), ...last) <= 1, 'one tile at most');
    if (was !== ST_EAT && s.pl.cr_st[s.i] === ST_EAT) stops.add(BUSHES.findIndex((b) => cheb(...at(s), ...b) <= 1));
    last = at(s);
  }
  assert.equal(stops.size, ROUND_STOPS, 'at three different bushes');
  assert.equal(eats, ROUND_STOPS);
  assert.equal(night_round_of(s.g.night, ID) & 7, 7, 'the three stops are made');
  assert.ok(moved > 0 && moved <= 200);
  tick(s, ROUND_EAT_T + 2);
  assert.equal(s.pl.cr_st[s.i], ST_IDLE, 'idle after the last meal: no nap');
  assert.equal(s.lv.feat_n, bushes_before, 'the bushes stay');
  const rest = at(s);
  tick(s, 20);
  assert.deepEqual(at(s), rest, 'she stands at her last bush for the rest of the morning');
});

test('she never moves on two actions in a row on her way', () => {
  const s = day_scene();
  s.g.spent = PART_FROM[PART_MORNING] + 1;
  let steps = 0;
  let before = at(s);
  let run = 0;
  for (let k = 0; k < 30; k++) {
    tick(s, 1);
    const moved = at(s)[0] !== before[0] || at(s)[1] !== before[1];
    run = moved ? run + 1 : 0;
    steps += moved ? 1 : 0;
    assert.ok(run <= 1, 'a step then a pause');
    before = at(s);
  }
  assert.ok(steps > 3);
});

test('at midday she is at her outcrop, from dusk at her sheltered spot', () => {
  const s = day_scene();
  s.g.spent = PART_FROM[PART_MIDDAY] + 100;
  tick(s, 150);
  assert.ok(cheb(...at(s), ...OUTCROP) <= 1);
  s.g.spent = PART_FROM[PART_NIGHT] + 1;
  tick(s, 150);
  assert.ok(cheb(...at(s), SHELTER[0], SHELTER[1]) <= 1);
});

test('her dawn is at her bush', () => {
  const s = day_scene();
  s.g.spent = PART_FROM[PART_DAWN] + 1;
  tick(s, 150);
  const bush = place_of(s, PLACE_AZKON_FRUIT);
  assert.ok(cheb(...at(s), bush[1], bush[2]) <= 1);
});

test('a named Azkon that ate his fruit today is her pod at nightfall, with her kind, id and name', () => {
  const s = day_scene();
  night_met_add(s.g.night, ID, NAME_NO);
  s.g.spent = PART_FROM[PART_MIDDAY] + 1;
  fruit_add(s.pl.fruit, 15, 8, 1);
  game_set_pos(s.g, 9, 8);
  for (let k = 0; k < 60 && s.g.night.fed[ID] === 0; k++) tick(s, 1);
  assert.equal(s.g.night.fed[ID], 1, 'she ate his fruit');
  s.g.spent = PART_FROM[PART_NIGHT] + 1;
  night_fall(s.g, s.lv, 0);
  const pod = game_here(s.g).pod;
  assert.equal(pod.count, 1);
  assert.equal(pod.loika[0], ID);
  assert.equal(pod.sp[0], 6);
  assert.equal(pod.how[0], HOW_NIGHT);
});

test('an Azkon that only went round her bushes is no pod; nor is one with no name that ate his fruit', () => {
  const s = day_scene();
  night_met_add(s.g.night, ID, NAME_NO);
  s.g.spent = PART_FROM[PART_MORNING] + 1;
  tick(s, 300);
  assert.equal(s.g.night.fed_n, 0);
  const t = day_scene();
  t.g.spent = PART_FROM[PART_MIDDAY] + 1;
  fruit_add(t.pl.fruit, 15, 8, 1);
  game_set_pos(t.g, 9, 8);
  tick(t, 60);
  assert.equal(t.g.night.fed_n, 0);
});

test('the dusk line of one fed Azkon says she ate, not that she settled', () => {
  const names = [];
  names[ID] = NAME_NO;
  const line = night_dusk_fed({ names, msg_a: ID, msg_b: 1 });
  assert.ok(line.includes('ate from your hand. Tonight she sleeps'));
  assert.ok(!line.includes('settled'));
});
