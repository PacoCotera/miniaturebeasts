// Unit tests of the Tuikis's round: three places by the part of day (rules/round.mjs round_place, rules/creatures.mjs creature_places),
// and her settle at her burrow (rules/settle.mjs). Run: node --test src/rules/round-places.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { sites_place } from './sites.mjs';
import { round_places_own } from './round.mjs';
import { round_cassette_stone } from './pod-stop.mjs';
import { scene_of, wild, step_of, GAIT_CREEP } from './wild-scene.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { ST_GLOW, SITE_GROVE, SITE_OUTCROP } from '../data/creatures.mjs';
import { FEAT_CUP, FEAT_HOLE } from '../data/pieces.mjs';
import { PART_FROM, PART_MORNING, PART_MIDDAY, PART_DUSK } from '../data/day.mjs';
import { PLACE_STONES, PLACE_CUP, PLACE_BURROW } from '../data/round.mjs';
import { SP_AZKON } from '../data/species.mjs';
import { game_set_pos } from '../state/game.mjs';
import { cheb } from './cheb.mjs';

const STONES = [14, 4];
const CUP = [8, 2];
const HOLE = [19, 8];
const GROVE = [4, 8];

// A 24 x 11 place with one outcrop (her stones) at (14, 4); a cup, a hole near the stones and a hollow grove when asked; a Tuikis (id 44).
function places_scene({ cup = 0, hole = 0, grove = 0, stones = 1, hollow = 1 } = {}) {
  const p = place_hand(24, 11);
  if (cup) place_hand_piece(p, 0, FEAT_CUP, 1, CUP[0], CUP[1]);
  if (hole) place_hand_piece(p, 0, FEAT_HOLE, 1, HOLE[0], HOLE[1]);
  const s = scene_of(p);
  const sites = s.lv.cw.sites;
  const add = (kind, at, hollow) => {
    sites.kind[sites.count] = kind;
    sites.x[sites.count] = at[0];
    sites.y[sites.count] = at[1];
    sites.hollow[sites.count] = hollow;
    sites.id[sites.count] = sites.count;
    sites.count += 1;
  };
  if (stones) add(SITE_OUTCROP, STONES, 0);
  if (grove) add(SITE_GROVE, GROVE, hollow);
  s.g.roster.count = 1;
  s.g.roster.id[0] = 44;
  game_set_pos(s.g, 2, 5);
  s.g.night.named[44] = 1;   // one he has met: a Tuikis he has not met does not settle (rules/settle.mjs)
  s.g.night.name_no[44] = 256 + 1;
  return { ...s, i: wild(s, { id: 44, sp: 1, x: 6, y: 5 }) };
}

function tick(s, times) {
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
  }
}

// Ticks `times` actions; returns whether she glowed in one (her glow ends with its moment, so it is looked for after each).
function glows_within(s, times) {
  for (let k = 0; k < times; k++) {
    tick(s, 1);
    if (s.pl.cr_st[s.i] === ST_GLOW) return true;
  }
  return false;
}

// Sets the light to the start of the part and ticks until she is within a tile of `at` (at most 60 ticks); returns whether she is.
function comes_to(s, part, at) {
  s.g.spent = PART_FROM[part] + 1;
  for (let k = 0; k < 60 && cheb(s.pl.cr_x[s.i], s.pl.cr_y[s.i], at[0], at[1]) > 1; k++) tick(s, 1);
  return cheb(s.pl.cr_x[s.i], s.pl.cr_y[s.i], at[0], at[1]) <= 1;
}

test('no cup in the place: in the morning she is at her stones', () => {
  const s = places_scene();
  assert.ok(comes_to(s, PART_MORNING, STONES));
});

test('a cup in the place: in the morning she is at the cup, by midday at her stones', () => {
  const s = places_scene({ cup: 1 });
  assert.ok(comes_to(s, PART_MORNING, CUP));
  assert.ok(comes_to(s, PART_MIDDAY, STONES));
});

test('a hole near her stones: at dusk she is at the hole', () => {
  const s = places_scene({ hole: 1, grove: 1 });
  assert.ok(comes_to(s, PART_DUSK, HOLE));
});

test('no hole: her burrow is a hollow grove, and with none her stones', () => {
  assert.ok(comes_to(places_scene({ grove: 1 }), PART_DUSK, GROVE));
  assert.ok(comes_to(places_scene(), PART_DUSK, STONES));
});

test('a place with no outcrop but a hollow grove: her stones are the grove, whatever the cup', () => {
  const s = places_scene({ stones: 0, grove: 1, cup: 1 });
  const out = { x: [0], y: [0] };
  assert.equal(sites_place(s.lv, 44, PLACE_STONES, out), 1);
  assert.deepEqual([out.x[0], out.y[0]], GROVE);
  assert.equal(sites_place(s.lv, 44, PLACE_CUP, out), 1);
  assert.deepEqual([out.x[0], out.y[0]], CUP);
  assert.equal(sites_place(s.lv, 44, PLACE_BURROW, out), 1);
  assert.deepEqual([out.x[0], out.y[0]], GROVE);
});

test('a place with neither outcrop nor hollow, but another site: her stones are that site', () => {
  const s = places_scene({ stones: 0, grove: 1, hollow: 0 });
  const out = { x: [0], y: [0] };
  for (const which of [PLACE_STONES, PLACE_CUP, PLACE_BURROW]) {
    assert.equal(sites_place(s.lv, 44, which, out), 1);
    assert.deepEqual([out.x[0], out.y[0]], GROVE);
  }
});

test('a place with no sites at all gives her no places: she wanders as before', () => {
  const s = places_scene({ stones: 0, cup: 1 });
  const out = { x: [0], y: [0] };
  for (const which of [PLACE_STONES, PLACE_CUP, PLACE_BURROW]) assert.equal(sites_place(s.lv, 44, which, out), 0);
});

test('keeping still 3 tiles off her at a burrow that is no hole, she settles and glows', () => {
  const s = places_scene({ grove: 1 });
  assert.ok(comes_to(s, PART_DUSK, GROVE));
  game_set_pos(s.g, GROVE[0] + 3, GROVE[1]);
  assert.ok(glows_within(s, 20));
});

test('away from her burrow, and with no hole, she does not settle', () => {
  const s = places_scene({ grove: 1 });
  assert.ok(comes_to(s, PART_MIDDAY, STONES));
  game_set_pos(s.g, STONES[0] - 3, STONES[1]);
  assert.equal(glows_within(s, 20), false);
});

test('a herd at one place: a free tile between her and the next, each facing her own way, the same after more actions', () => {
  const s = places_scene();
  s.pl.cr_sp[s.i] = SP_AZKON;
  const herd = [s.i];
  for (const [id, x, y] of [[45, 5, 6], [46, 7, 6], [47, 6, 7]]) {
    s.g.roster.id[s.g.roster.count++] = id;
    herd.push(wild(s, { id, sp: SP_AZKON, x, y }));
  }
  s.g.spent = PART_FROM[PART_MIDDAY] + 1;
  tick(s, 120);
  for (const a of herd) for (const b of herd) {
    if (a < b) assert.ok(cheb(s.pl.cr_x[a], s.pl.cr_y[a], s.pl.cr_x[b], s.pl.cr_y[b]) >= 2, 'a free tile between');
  }
  for (const a of herd) assert.ok(cheb(s.pl.cr_x[a], s.pl.cr_y[a], STONES[0], STONES[1]) <= 3, 'still at her stones');
  const faces = herd.map((a) => s.pl.cr_face[a]);
  tick(s, 20);
  assert.deepEqual(herd.map((a) => s.pl.cr_face[a]), faces, 'her own way, fixed');
});

// What a cassette by her burrow says: a hole or hollow trunk is her burrow, a plain other outcrop her stone, and a plain grove
// or only her own stones no thing.
test('her burrow, for a cassette: a hole or hollow trunk, a plain outcrop (a stone), a plain grove or only her stones (nothing)', () => {
  const thing = (s) => [round_places_own(s.lv, 44, PLACE_BURROW), round_cassette_stone(s.lv, 44, 6)];
  assert.deepEqual(thing(places_scene({ hole: 1 })), [1, 0]);
  assert.deepEqual(thing(places_scene({ grove: 1, hollow: 1 })), [1, 0]);
  assert.deepEqual(thing(places_scene({ grove: 1, hollow: 0 })), [0, 0]);
  assert.deepEqual(thing(places_scene()), [0, 0]);
  const two = places_scene();
  const sites = two.lv.cw.sites;
  sites.kind[1] = SITE_OUTCROP; sites.x[1] = GROVE[0]; sites.y[1] = GROVE[1]; sites.hollow[1] = 0; sites.id[1] = 1; sites.count = 2;
  assert.deepEqual(thing(two), [1, 1]);
});
