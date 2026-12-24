// Unit tests of who stands in a place when it is made (rules/spawn.mjs) and of the idle step of a kind that keeps no routine
// (rules/creatures.mjs), on the baked place g7-45-41 (seed 1, cell 29: four Loikas, ids 8 to 11, an area for the Loika and one for the
// Untuva). Run: node --test src/rules/spawn.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawn_enter, spawn_arrive, spawn_off_rocks } from './spawn.mjs';
import { creatures_tick } from './creatures.mjs';
import { dice_draw_isii, dice_draw_iiis } from './dice.mjs';
import { game_new, game_set_pos, game_set_cell, game_here, game_light_spend } from '../state/game.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { game_cr_token, game_cr_listed, creature_spec_new } from '../state/creature.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../store/place.mjs';
import { place_json_bytes } from '../../tools/place-pack.mjs';
import { tiles_load } from '../store/tiles.mjs';
import { PACK_OK } from '../store/pack.mjs';
import { creatures_load, CREATURES_OK } from '../store/creatures.mjs';
import { manifest_record } from '../store/seed-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { SP_WANDER_BELOW, SP_SHED_BELOW } from '../data/species.mjs';
import { ST_IDLE, ST_HAB, NO_SITE, SLOT_N, SLOT_BED } from '../data/creatures.mjs';
import { stand_ground, stand_walks } from './stand.mjs';
import { night_fed_add } from '../state/night.mjs';
import { cheb } from './cheb.mjs';

const here = (rel) => new URL(rel, import.meta.url).pathname;
const json = (rel) => JSON.parse(readFileSync(here(rel), 'utf8'));
const LOIKA = 0;
const TUIKIS = 1;
const UNTUVA = 2;
// The action was a wait: no step of his, so a creature's small step (rules/stir.mjs) does not hide the wander these tests count.
const WAITED = { moved: 0, gait: 0, px: 0, py: 0, turned: 0, strike: -1, reach: 0, waiting: 1 };

function level_of_place() {
  const place = place_new();
  assert.equal(place_view(place_json_bytes(json('../../baked/places/g7-45-41.json')), place), PLACE_VIEW_OK);
  const tiles = tiles_load(new Uint8Array(readFileSync(here('../../baked/pack/tiles.pack'))));
  assert.equal(tiles.err, PACK_OK);
  const made = creatures_load(place, tiles.set, manifest_record(json('../../baked/creatures.json')));
  assert.equal(made.err, CREATURES_OK);
  const level = level_make(place, tiles.set.blocked);
  level.cw = made.cw;
  return level;
}

// A game in that place with the realm listing the kinds given, ids 40 up, all in the place's cell.
function game_with(level, kinds) {
  const game = game_new();
  game_set_pos(game, 14, 14);
  game.roster.count = kinds.length;
  kinds.forEach((kind, at) => {
    game.roster.id[at] = 40 + at;
    game.roster.sp[at] = kind;
    game.roster.cell[at] = level.cw.cell;
    game.roster.cv[at] = 0;
    game.roster.bold[at] = 10 + at;
  });
  return game;
}

function standing(game) {
  const place = game_here(game);
  const list = [];
  for (let i = 0; i < place.cr_n; i++) list.push([place.cr_id[i], place.cr_sp[i], place.cr_x[i], place.cr_y[i]]);
  return list;
}

const KINDS = [UNTUVA, TUIKIS, UNTUVA, TUIKIS, UNTUVA];

test('a place made twice from the same seed has the same creatures on the same tiles', () => {
  const level = level_of_place();
  const first = game_with(level, KINDS);
  const second = game_with(level, KINDS);
  spawn_enter(first, level);
  spawn_enter(second, level);
  assert.deepEqual(standing(first), standing(second));
});

test('every kind of the realm\'s list in the cell stands, in the list\'s order, with its bold', () => {
  const level = level_of_place();
  const game = game_with(level, KINDS);
  spawn_enter(game, level);
  const place = game_here(game);
  assert.deepEqual(standing(game).map((row) => row.slice(0, 2)), KINDS.map((kind, at) => [40 + at, kind]));
  assert.deepEqual(Array.from(place.cr_bold.subarray(0, 5)), [10, 11, 12, 13, 14]);
  for (let i = 0; i < place.cr_n; i++) assert.equal(stand_ground(level, place.cr_x[i], place.cr_y[i]), 1);
});

test('a creature of a kind the place has an area for is placed in it, spread apart', () => {
  const level = level_of_place();
  const game = game_with(level, [UNTUVA, UNTUVA]);
  spawn_enter(game, level);
  const place = game_here(game);
  assert.equal(level.grid.area_kind[1], UNTUVA);
  const [left, top, width, height] = [level.grid.area_x[1], level.grid.area_y[1], level.grid.area_w[1], level.grid.area_h[1]];
  for (let i = 0; i < 2; i++) {
    assert.ok(place.cr_x[i] >= left && place.cr_x[i] < left + width && place.cr_y[i] >= top && place.cr_y[i] < top + height, 'creature ' + i);
  }
  assert.ok(Math.max(Math.abs(place.cr_x[0] - place.cr_x[1]), Math.abs(place.cr_y[0] - place.cr_y[1])) >= 2, 'spread 3, else 2');
});

test('the same creatures with another expedition number are placed by another stream', () => {
  const level = level_of_place();
  const base = game_with(level, KINDS);
  spawn_enter(base, level);
  const moved = [];
  for (let expedition = 2; expedition < 8; expedition++) {
    const other = game_with(level, KINDS);
    other.exp_n = expedition;
    spawn_enter(other, level);
    moved.push(JSON.stringify(standing(other)) !== JSON.stringify(standing(base)));
  }
  assert.ok(moved.some((differs) => differs), 'some expedition places them elsewhere');
});

test('a creature is ready to shed when its kind is not known to the Station, else by the kind\'s share', () => {
  const level = level_of_place();
  const game = game_with(level, [UNTUVA, TUIKIS]);
  dock_known_add(game.dock, TUIKIS);
  spawn_enter(game, level);
  const place = game_here(game);
  assert.equal(place.cr_ready[0], 1, 'the Untuva is not known');
  const draw = dice_draw_isii(level.cw.seed, 'ready', 41, game.exp_n);
  assert.equal(place.cr_ready[1], draw < SP_SHED_BELOW[TUIKIS] ? 1 : 0);
});

test('a Loika keeps her haunts and no other kind gets any', () => {
  const level = level_of_place();
  const game = game_with(level, [LOIKA, TUIKIS]);
  spawn_enter(game, level);
  const place = game_here(game);
  assert.ok(Array.from(place.cr_hs.subarray(0, SLOT_N)).some((site) => site !== NO_SITE), 'the Loika has haunts');
  assert.deepEqual(Array.from(place.cr_hs.subarray(SLOT_N, 2 * SLOT_N)), new Array(SLOT_N).fill(NO_SITE));
  assert.deepEqual([place.cr_wary[1], place.cr_drive[1], place.cr_late[1]], [0, 0, 0]);
});

test('a Loika he fed comes into her place in the afternoon already at her bed', () => {
  const level = level_of_place();
  const stood = (fed) => {
    const game = game_with(level, [LOIKA]);
    game_light_spend(game, 1080);   // the afternoon
    if (fed) night_fed_add(game.night, 40);
    spawn_enter(game, level);
    const place = game_here(game);
    const bed = place.cr_hs[SLOT_BED];
    return cheb(place.cr_x[0], place.cr_y[0], level.cw.sites.x[bed], level.cw.sites.y[bed]);
  };
  assert.ok(stood(1) <= 2, 'fed: she stands at her bed');
  assert.ok(stood(0) > 2, 'not fed: she stands at the afternoon haunt of her routine');
});

test('a place with a save\'s list takes it as it is: every kind, none drawn', () => {
  const level = level_of_place();
  const game = game_with(level, [TUIKIS]);
  game_set_cell(game, level.cw.cell, 0);
  const spec = creature_spec_new();
  [spec.id, spec.sp, spec.x, spec.y, spec.bold] = [77, UNTUVA, 3, 4, 55];
  game_cr_token(game, game.slot, spec);
  game_cr_listed(game, game.slot);
  spawn_arrive(game, level);
  assert.deepEqual(standing(game), [[77, UNTUVA, 3, 4]]);
  assert.equal(game_here(game).cr_bold[0], 55);
});

// The idle step: the reference's `rnd(seed, id, actions, 'w') < wander`, then a step to the first neighbour, from the one the draw
// 'wr' picks (up, down, left, right), that can be stood on.
test('a creature of a kind without a routine takes the idle step by its row, and only when it is idle', () => {
  const level = level_of_place();
  const game = game_with(level, [UNTUVA]);
  spawn_enter(game, level);
  const place = game_here(game);
  let steps = 0;
  let waits = 0;
  for (let acts = 0; acts < 60; acts++) {
    game.acts = acts;
    const before = [place.cr_x[0], place.cr_y[0]];
    creatures_tick(game, level, 0, { ...WAITED });
    const moved = place.cr_x[0] !== before[0] || place.cr_y[0] !== before[1];
    const chance = dice_draw_iiis(level.cw.seed, 40, acts, 'w') < SP_WANDER_BELOW[UNTUVA];
    if (moved) assert.ok(chance, 'acts ' + acts + ': it stepped on a draw that fails the chance');
    if (!chance) assert.equal(moved, false);
    steps += moved ? 1 : 0;
    waits += chance ? 0 : 1;
  }
  assert.ok(steps > 5 && waits > 20, 'steps ' + steps + ', waits ' + waits);
  place.cr_st[0] = ST_HAB;   // a state no rule acts on for this kind
  const held = [place.cr_x[0], place.cr_y[0]];
  for (let acts = 60; acts < 120; acts++) {
    game.acts = acts;
    creatures_tick(game, level, 0, { ...WAITED });
  }
  assert.deepEqual([place.cr_x[0], place.cr_y[0]], held, 'a creature that is not idle stands');
  assert.equal(ST_IDLE, 0);
});

test('a step is one tile, to ground it can stand on, with the facing of its side', () => {
  const level = level_of_place();
  const game = game_with(level, [UNTUVA, TUIKIS]);
  spawn_enter(game, level);
  const place = game_here(game);
  for (let acts = 0; acts < 80; acts++) {
    game.acts = acts;
    const before = standing(game);
    creatures_tick(game, level, 0, { ...WAITED });
    for (let i = 0; i < place.cr_n; i++) {
      const dx = place.cr_x[i] - before[i][2];
      const dy = place.cr_y[i] - before[i][3];
      assert.ok(Math.abs(dx) + Math.abs(dy) <= 1, 'one tile');
      assert.equal(stand_ground(level, place.cr_x[i], place.cr_y[i]), 1);
      if (dx !== 0) assert.equal(place.cr_face[i], dx);
    }
  }
});

test('a creature put on a tile where a gap\'s rocks stand starts on the nearest free tile beside', () => {
  const level = level_of_place();
  const game = game_with(level, KINDS);
  spawn_enter(game, level);
  const place = game_here(game);
  const [x, y] = [place.cr_x[0], place.cr_y[0]];
  level.dgap_n = 1;   // rocks on her tile (a spot to the west of it, facing east)
  level.dgap_x[0] = x - 1;
  level.dgap_y[0] = y;
  level.dgap_face[0] = 1;
  assert.equal(stand_walks(level, x, y), 0);
  spawn_off_rocks(game, level);
  assert.equal(stand_walks(level, place.cr_x[0], place.cr_y[0]), 1, 'she stands on ground that walks');
  assert.ok(cheb(x, y, place.cr_x[0], place.cr_y[0]) <= 3 && cheb(x, y, place.cr_x[0], place.cr_y[0]) >= 1, 'beside');
  assert.equal(place.cr_px[0], place.cr_x[0]);
});
