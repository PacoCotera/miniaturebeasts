// Unit tests of the Peplos's day: her three places by the part of day (sites-peplos.mjs,
// round.mjs, creatures.mjs creature_places), and
// that two of a herd never wait for one tile.
// Run: node --test src/rules/sites-peplos.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { sites_peplos_place } from './sites-peplos.mjs';
import { scene_of, wild, step_of, GAIT_CREEP, GAIT_WALK } from './wild-scene.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { TILE, APRON } from '../data/walk.mjs';
import { PART_FROM, PART_DAWN, PART_MIDDAY, PART_DUSK } from '../data/day.mjs';
import { PLACE_FLOWERS, PLACE_DEW, PLACE_ROOST } from '../data/round.mjs';
import { SP_FLAGS, SPF_NAMED, SPF_ROUND, SPF_PLACES } from '../data/species.mjs';
import { game_set_pos } from '../state/game.mjs';
import { cheb } from './cheb.mjs';
import { PEPLOS_NAMES, NAMES_BY_KIND } from '../data/loika-names.mjs';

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
