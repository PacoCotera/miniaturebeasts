// Unit tests of the Tuliko's day: her three places (sites-tuliko.mjs), her round of them by the part of day (round.mjs, creatures.mjs),
// her names, and that neither a settle nor a fruit bonds her.
// Run: node --test src/rules/sites-tuliko.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { scene_of, wild, step_of, GAIT_CREEP } from './wild-scene.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { PART_FROM, PART_DAWN, PART_MORNING, PART_MIDDAY, PART_AFTERNOON, PART_DUSK, PART_NIGHT } from '../data/day.mjs';
import { PLACE_TULIKO_BUSH, PLACE_TULIKO_EDGE, PLACE_TULIKO_TRUNK, PLACE_OF_PART_TULIKO } from '../data/round.mjs';
import { SP_FLAGS, SPF_NAMED, SPF_ROUND, SPF_PLACES, SPF_EATS, SP_SETTLE, SETTLE_NONE } from '../data/species.mjs';
import { FAM_TREES, SITE_LAND } from '../data/creatures.mjs';
import { game_set_pos } from '../state/game.mjs';
import { night_met_add } from '../state/night.mjs';
import { cheb } from './cheb.mjs';
import { sites_tuliko_place } from './sites-tuliko.mjs';
import { round_places_stand } from './round.mjs';
import { moment_ate } from './moment.mjs';
import { TULIKO_NAMES, NAMES_BY_KIND, NAME_TAGS } from '../data/loika-names.mjs';
import { HER_PLACES_OF_KIND, HAUNT_LEAVES, HAUNT_OPEN, HAUNT_TRUNK } from '../data/her.mjs';
import { WORD_HER_HAUNT } from '../data/prints-words.mjs';
import { TILE_KEY } from '../data/creatures.mjs';

const TULIKO = 19;
const ID = 62;
const W = 24, H = 14;
const DROP = [10, 11, 12, 13];   // the columns of the drop: rock on rows 6 to 8, the lip on row 5, the foot on row 9

// An open place with the given bushes (each [x, y]), trees (each [x, y], a prop of the place) and, when `drop`, a drop of four columns;
// `glade` adds open-ground sites.
function scene({ bushes = [], groves = [], drop = false, glade = [] } = {}) {
  const p = place_hand(W, H);
  p.clear.fill(1);
  bushes.forEach((b, k) => place_hand_piece(p, 0, FEAT_BUSH, k + 1, b[0], b[1]));
  if (drop) for (let y = 0; y < 6; y++) for (const x of DROP) p.raised[y * W + x] = 1;
  if (drop) for (let y = 6; y < 9; y++) for (const x of DROP) p.steep[y * W + x] = 1;
  const s = scene_of(p);
  if (drop) for (let y = 6; y < 9; y++) for (const x of DROP) s.lv.grid.tiles[y * W + x] = 1;   // the fixture's kind 1 is a wall
  const sites = s.lv.cw.sites;
  const cw = s.lv.cw;
  cw.prop_n = groves.length;
  cw.prop_fam = Uint8Array.from(groves.map(() => FAM_TREES));
  cw.prop_x = Int16Array.from(groves.map((g) => g[0]));
  cw.prop_y = Int16Array.from(groves.map((g) => g[1]));
  glade.forEach((g, k) => { sites.kind[k] = SITE_LAND; sites.x[k] = g[0]; sites.y[k] = g[1]; });
  sites.count = glade.length;
  s.g.roster.count = 1;
  s.g.roster.id[0] = ID;
  game_set_pos(s.g, 1, 12);
  return s;
}

const AT = { x: [0], y: [0] };
const place_of = (s, which, id = ID) => {
  assert.equal(sites_tuliko_place(s.lv, id, which, AT), 1);
  return [AT.x[0], AT.y[0]];
};
const is_one_of = (tile, list) => list.some((t) => t[0] === tile[0] && t[1] === tile[1]);

function tick(s, times) {
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
  }
}

// Ticks in the part until she stands within `reach` tiles of `at` (at most 160 ticks); returns how far she stands.
function comes_to(s, i, part, at, reach, into = 100) {
  s.g.spent = PART_FROM[part] + into;
  for (let k = 0; k < 160 && cheb(s.pl.cr_x[i], s.pl.cr_y[i], at[0], at[1]) > reach; k++) tick(s, 1);
  return cheb(s.pl.cr_x[i], s.pl.cr_y[i], at[0], at[1]);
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
  const s = scene({ bushes: [[4, 3], [6, 10]], groves: [[18, 3], [20, 10]], drop: true });
  assert.ok(is_one_of(place_of(s, PLACE_TULIKO_BUSH), [[4, 3], [6, 10]]));
  const edge = place_of(s, PLACE_TULIKO_EDGE);
  assert.ok(DROP.includes(edge[0]) && edge[1] === 5, 'the lip, one row over the rock: ' + edge);
  assert.ok(is_one_of(place_of(s, PLACE_TULIKO_TRUNK), [[18, 3], [20, 10]]));
});

test('with no bush her bush is the leaves of another trunk than her own; with one trunk, that one', () => {
  const two = scene({ groves: [[18, 3], [20, 10]] });
  assert.notDeepEqual(place_of(two, PLACE_TULIKO_BUSH), place_of(two, PLACE_TULIKO_TRUNK));
  const one = scene({ groves: [[18, 3]] });
  assert.deepEqual(place_of(one, PLACE_TULIKO_BUSH), [18, 3]);
});

test('with no drop her edge is an open glade of the place', () => {
  const s = scene({ groves: [[18, 3]], glade: [[3, 8]] });
  assert.deepEqual(place_of(s, PLACE_TULIKO_EDGE), [3, 8]);
});

test('with no bush, no drop and no grove she keeps a quiet site; with no site at all, no day', () => {
  const quiet = scene({ glade: [[3, 8]] });
  for (const which of [PLACE_TULIKO_BUSH, PLACE_TULIKO_EDGE, PLACE_TULIKO_TRUNK]) assert.deepEqual(place_of(quiet, which), [3, 8]);
  const none = scene({});
  assert.equal(sites_tuliko_place(none.lv, ID, PLACE_TULIKO_TRUNK, AT), 0);
});

test('two Tulikos of one place do not all keep the same bush, edge and trunk', () => {
  const s = scene({ bushes: [[2, 2], [5, 4], [3, 11], [8, 12]], groves: [[16, 2], [20, 5], [18, 11], [22, 8]], drop: true });
  for (const which of [PLACE_TULIKO_BUSH, PLACE_TULIKO_EDGE, PLACE_TULIKO_TRUNK]) {
    const seen = new Set();
    for (let id = 40; id < 60; id++) seen.add(place_of(s, which, id).join());
    assert.ok(seen.size > 1, 'place ' + which);
  }
});

test('her day is a loop: bush, edge, bush, edge, then her trunk from dusk; the way between them is walked twice', () => {
  const s = scene({ bushes: [[3, 3]], groves: [[19, 10]], drop: true });
  const i = wild(s, { id: ID, sp: TULIKO, x: 19, y: 11 });
  const bush = place_of(s, PLACE_TULIKO_BUSH), edge = place_of(s, PLACE_TULIKO_EDGE), trunk = place_of(s, PLACE_TULIKO_TRUNK);
  const seen = new Map();
  const walk = (part, at, reach, into = 20) => {
    s.g.spent = PART_FROM[part] + into;
    for (let k = 0; k < 160 && cheb(s.pl.cr_x[i], s.pl.cr_y[i], at[0], at[1]) > reach; k++) {
      tick(s, 1);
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
  const s = scene({ bushes: [[3, 3]], groves: [[19, 10]] });
  s.lv.grid.tiles[10 * W + 19] = 1;   // a trunk is a wall (the fixture's kind 1)
  for (const [which, tile] of [[PLACE_TULIKO_BUSH, [3, 3]], [PLACE_TULIKO_TRUNK, [19, 10]]]) {
    const at = round_places_stand(s.g, s.lv, ID, -1, which);
    assert.ok(at >= 0);
    assert.equal(cheb(at % TILE_KEY, (at / TILE_KEY) | 0, tile[0], tile[1]), 1);
  }
});

test('two Tulikos that keep one bush both have a tile to stand on: the second takes one no picture hides her on', () => {
  const s = scene({ bushes: [[3, 3]] });
  const first = round_places_stand(s.g, s.lv, ID, -1, PLACE_TULIKO_BUSH);
  wild(s, { id: ID, sp: TULIKO, x: first % TILE_KEY, y: (first / TILE_KEY) | 0 });
  const second = round_places_stand(s.g, s.lv, ID + 1, -1, PLACE_TULIKO_BUSH);
  assert.ok(second >= 0 && second !== first);
});

test('her page says three places in the editor\'s words, true where she has no bush or no drop', () => {
  const rows = HER_PLACES_OF_KIND.get(TULIKO);
  assert.equal(rows.length, 6);
  assert.deepEqual(rows.map((r) => WORD_HER_HAUNT[r]),
    ['where the leaves are', 'out in the open', 'where the leaves are', 'out in the open', 'asleep by her trunk', 'asleep by her trunk']);
  assert.deepEqual([rows[0], rows[1], rows[4]], [HAUNT_LEAVES, HAUNT_OPEN, HAUNT_TRUNK]);
});

test('settling for him and eating his fruit do not bond her: no fed mark, so no pod at dusk', () => {
  assert.equal(SP_SETTLE[TULIKO], SETTLE_NONE);
  const s = scene({ bushes: [[3, 3]], groves: [[19, 10]] });
  const i = wild(s, { id: ID, sp: TULIKO, x: 12, y: 7 });
  night_met_add(s.g.night, ID, (TULIKO << 8) | 1);
  for (let k = 0; k < 40; k++) tick(s, 1);   // he waits beside her
  moment_ate(s.g, s.lv, i);
  assert.equal(s.g.night.fed[ID], 0);
  assert.equal(s.g.night.fed_n, 0);
});
