// Unit tests of the Rupar's day: her four places by the part of day (rules/sites-rupar.mjs, rules/round.mjs, rules/creatures.mjs creature_places).
// Run: node --test src/rules/rupar-day.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { sites_bank, sites_rupar_place } from './sites-rupar.mjs';
import { sites_place } from './sites.mjs';
import { scene_of, wild, step_of, GAIT_CREEP } from './wild-scene.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { ST_EAT, ST_IDLE, SITE_LAND, SITE_OUTCROP } from '../data/creatures.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { PART_FROM, PART_MORNING, PART_MIDDAY, PART_AFTERNOON, PART_NIGHT } from '../data/day.mjs';
import {
  PLACE_FRUIT, PLACE_SUN, PLACE_DEN, PLACE_BANK, PLACE_STONES, ROUND_MORNING, ROUND_EAT_T, FACE_ROWS, BANK_SITES_MAX,
} from '../data/round.mjs';
import { night_round_of } from '../state/night.mjs';
import { game_set_pos } from '../state/game.mjs';
import { fruit_add } from '../state/fruit.mjs';
import { cheb } from './cheb.mjs';

const BUSH = [16, 10];
const SUN = [19, 11];
const OUTCROP = [20, 3];
const LIP = 3;          // the lip row of the face; its rock rows are 4 to 6 and its foot row 7
const FOOT = LIP + FACE_ROWS + 1;
const ID = 50;

// A 24 x 14 place, open ground with a wall of face across x 4 to 4 + `face` - 1 (rock rows 4 to 6 under a raised lip row 3 and row 2). The
// bush, the sunning site and the outcrop come when asked. A Rupar (id 50) stands at (14, 8).
function day_scene({ bush = 1, sun = 1, face = 8, outcrop = 0 } = {}) {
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

test('the bank test: a run of 6 whole faces with ground at the foot and on the top; 5 is no bank; no cut is made where the top is not raised', () => {
  const out = { count: 0, x: new Uint8Array(BANK_SITES_MAX), lip: new Uint8Array(BANK_SITES_MAX) };
  assert.equal(sites_bank(day_scene({ face: 6 }).lv, out), 1);
  assert.deepEqual([out.x[0], out.lip[0]], [6, LIP]);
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
