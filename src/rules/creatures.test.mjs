// Unit tests of the wild Loikas (step 5): the dice against the reference's own hash, the haunts and the routine on the baked place of seed 1 cell 29, and the walk on a small made-up level.
// Run: node --test src/rules/creatures.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dice_draw_isisi, dice_draw_isis, dice_draw_isii, dice_draw_isiis, dice_draw_isiii, dice_pick_index } from './dice.mjs';
import { doings_new, haunts_doings, haunts_on, haunts_slot, haunts_apart } from './haunts.mjs';
import { sites_walkable } from './sites.mjs';
import { stand_loika_out as creatures_stand_at } from './stand.mjs';
import { creatures_tick } from './creatures.mjs';
import { creatures_rt_part } from './night.mjs';
import { spawn_enter, spawn_arrive } from './spawn.mjs';
import { walk_press } from './walk.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { walk_block_creature } from '../ui/walk-lines.mjs';
import { press_action } from './press.mjs';
import { wait_light } from './wait.mjs';
import {
  game_new, game_set_pos, game_light_spend, game_set_cell, game_here, game_set_gait, game_set_phase,
} from '../state/game.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { night_met_add } from '../state/night.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../store/place.mjs';
import { place_json_bytes } from '../../tools/place-pack.mjs';
import { tiles_load } from '../store/tiles.mjs';
import { PACK_OK } from '../store/pack.mjs';
import { creatures_load, CREATURES_OK } from '../store/creatures.mjs';
import { manifest_record } from '../store/seed-hand.test.mjs';
import { sites_new } from '../state/sites.mjs';
import { level_make } from '../store/level.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { DIR_UP, WHY_BLOCKED } from '../data/walk.mjs';
import { MSG_NONE, MSG_BLOCK_LOIKA, MSG_BLOCK_CREATURE, ACT_LEFT, ACT_RIGHT, EV_HEARD } from '../data/codes.mjs';
import { GAIT_WALK, EASE_GRAZE, EASE_WATCH, EASE_GONE } from '../data/ease.mjs';
import { HAB_NONE, HAB_SLEEP, DAY_LOST } from '../data/habit.mjs';
import {
  SLOT_WATER, SLOT_GRASS, SLOT_THIRD, SLOT_BED, SLOT_N, NO_SITE, TILE_KEY, RT_DAWN, RT_MORNING, RT_MIDDAY, RT_AFTERNOON, RT_DUSK,
  RT_DUSK2, RT_NIGHT, SITE_REED, ST_APPROACH, ST_ALERT,
} from '../data/creatures.mjs';
import { game_cr_add, game_cr_haunts, game_cr_token, game_cr_token_hs, game_cr_listed } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
const here = (rel) => new URL(rel, import.meta.url).pathname;
const json = (rel) => JSON.parse(readFileSync(here(rel), 'utf8'));

test('the dice give the reference\'s own draws, whatever the shape of the call', () => {
  assert.equal(dice_draw_isisi(1, 'loika', 8, 'attitude', 0), 2367802946);
  assert.equal(dice_draw_isisi(1, 'loika', 94, 'efficiency', 1), 1664259942);
  assert.equal(dice_draw_isis(1, 'pick', 10, 'water'), 2194939442);
  assert.equal(dice_draw_isii(1, 'nchg', 11, 3), 2272590482);
  assert.equal(dice_draw_isiis(7, 'ord', 9, 4, 'third'), 610289782);
  assert.equal(dice_draw_isiii(1, 'st', 91, 209, 0), 575485016);
  assert.equal(dice_draw_isis(1, 'pick', 8, 'n12water'), 654416102);
});

test('a pick is the whole-number share of the draw, never past the list', () => {
  for (let n = 1; n <= 40; n++) {
    assert.equal(dice_pick_index(0, n), 0);
    assert.equal(dice_pick_index(4294967295, n), n - 1);
  }
  assert.equal(dice_pick_index(2147483648, 5), 2);
});

// The place of seed 1 cell 29 with its four wild Loikas (ids 8 to 11), as the page lays it.
function place_world() {
  const place = place_new();
  const viewed = place_view(place_json_bytes(json('../../baked/places/g7-45-41.json')), place);
  const tiles = tiles_load(new Uint8Array(readFileSync(here('../../baked/pack/tiles.pack'))));
  assert.equal(viewed, PLACE_VIEW_OK);
  assert.equal(tiles.err, PACK_OK);
  const made = creatures_load(place, tiles.set, manifest_record(json('../../baked/creatures.json')));
  assert.equal(made.err, CREATURES_OK);
  const lv = level_make(place, tiles.set.blocked);
  lv.cw = made.cw;
  return lv;
}

test('the place offers the reference\'s 58 sites, in its order, and each Loika the reference\'s doings and haunts', () => {
  const lv = place_world();
  sites_walkable(lv.cw, lv);
  assert.equal(lv.cw.sites.count, 58);
  const at = (s) => [lv.cw.sites.x[s], lv.cw.sites.y[s]];
  const d = doings_new();
  haunts_doings(1, 8, d);
  assert.deepEqual([d.wary, d.drive, d.late], [50, 60, 0]);
  const hs = new Int16Array(SLOT_N);
  assert.ok(haunts_on(d, lv.cw.sites, 0, hs));
  assert.deepEqual([hs[SLOT_WATER], hs[SLOT_GRASS], hs[SLOT_THIRD], hs[SLOT_BED]].map(at), [[19, 24], [1, 20], [11, 12], [16, 2]]);
  assert.equal(lv.cw.sites.kind[hs[SLOT_WATER]], SITE_REED);
  assert.ok(haunts_apart(lv.cw.sites, hs));
  haunts_doings(1, 9, d);
  assert.deepEqual([d.wary, d.drive, d.late], [0, 60, 50]);
  assert.ok(haunts_on(d, lv.cw.sites, 0, hs));
  assert.deepEqual([hs[SLOT_WATER], hs[SLOT_GRASS], hs[SLOT_THIRD], hs[SLOT_BED]].map(at), [[19, 24], [1, 20], [13, 1], [3, 5]]);
});

test('every night draws her haunts again from the same seed: three apart, and the same walk gives the same haunts', () => {
  const lv = place_world();
  sites_walkable(lv.cw, lv);
  const d = doings_new();
  for (let i = 0; i < lv.cw.loika_n; i++) {
    haunts_doings(1, lv.cw.loika_id[i], d);
    for (let night = 0; night <= 6; night++) {
      const a = new Int16Array(SLOT_N).fill(NO_SITE);
      const b = new Int16Array(SLOT_N).fill(NO_SITE);
      assert.ok(haunts_on(d, lv.cw.sites, night, a));
      assert.ok(haunts_on(d, lv.cw.sites, night, b));
      assert.deepEqual(Array.from(a), Array.from(b));
      for (let s = 0; s < SLOT_N; s++) assert.ok(a[s] >= 0 && a[s] < lv.cw.sites.count);
    }
  }
});

test('the routine: an early one is at water, grass, the third haunt, grass, then her bed; a late one wakes slow and beds in the dusk', () => {
  const early = { wary: 0, drive: 100, late: 0 };
  const late = { wary: 0, drive: 100, late: 50 };
  assert.deepEqual([RT_DAWN, RT_MORNING, RT_MIDDAY, RT_AFTERNOON, RT_DUSK, RT_DUSK2, RT_NIGHT].map((p) => haunts_slot(early, p)), [SLOT_WATER, SLOT_GRASS, SLOT_THIRD, SLOT_GRASS, SLOT_BED, SLOT_BED, SLOT_BED]);
  assert.deepEqual([RT_DAWN, RT_MORNING, RT_MIDDAY, RT_AFTERNOON, RT_DUSK, RT_DUSK2, RT_NIGHT].map((p) => haunts_slot(late, p)), [SLOT_BED, SLOT_WATER, SLOT_BED, SLOT_THIRD, SLOT_WATER, SLOT_BED, SLOT_BED]);
});

test('the clock\'s part and the routine\'s: the last 60 light of the dusk is the late one\'s bed time', () => {
  assert.equal(creatures_rt_part(0, 1), RT_DAWN);
  assert.equal(creatures_rt_part(149, 1), RT_DAWN);
  assert.equal(creatures_rt_part(150, 1), RT_MORNING);
  assert.equal(creatures_rt_part(600, 1), RT_MIDDAY);
  assert.equal(creatures_rt_part(1050, 1), RT_AFTERNOON);
  assert.equal(creatures_rt_part(1500, 1), RT_DUSK);
  assert.equal(creatures_rt_part(1589, 1), RT_DUSK);
  assert.equal(creatures_rt_part(1590, 1), RT_DUSK2);
  assert.equal(creatures_rt_part(1590, 0), RT_DUSK);   // arriving reads the clock's part, not the routine's
  assert.equal(creatures_rt_part(1650, 1), RT_NIGHT);
  assert.equal(creatures_rt_part(1799, 1), RT_NIGHT);
});

test('arriving, each Loika stands where the reference puts her at dawn; the next morning she walks two tiles an action to her new haunt and stops there', () => {
  const lv = place_world();
  const g = game_new();
  game_set_pos(g, 12, 25);
  spawn_enter(g, lv);
  assert.equal(game_here(g).cr_n, 4);
  assert.deepEqual([0, 1, 2, 3].map((i) => [game_here(g).cr_id[i], game_here(g).cr_x[i], game_here(g).cr_y[i]]), [[8, 19, 24], [9, 3, 5], [10, 13, 23], [11, 12, 1]]);
  game_light_spend(g, 150);   // the morning
  const before = [game_here(g).cr_x[0], game_here(g).cr_y[0]];
  creatures_tick(g, lv, 0);
  assert.ok(Math.abs(game_here(g).cr_x[0] - before[0]) + Math.abs(game_here(g).cr_y[0] - before[1]) <= 2 && (game_here(g).cr_x[0] !== before[0] || game_here(g).cr_y[0] !== before[1]), 'she took up to two steps');
  for (let i = 0; i < 60; i++) creatures_tick(g, lv, 0);
  assert.deepEqual([game_here(g).cr_x[0], game_here(g).cr_y[0]], [1, 20], 'Heron keeps the grass in the morning');
  assert.equal(game_here(g).cr_go_tile[0], 20 * TILE_KEY + 1);
});

test('a wild Loika stops the explorer\'s step, and the box says a Loika is there; it spends nothing', () => {
  const lv = place_world();
  const g = game_new();
  game_set_pos(g, 13, 24);
  spawn_enter(g, lv);
  assert.ok(creatures_stand_at(g, 13, 23));
  const spent = g.spent;
  walk_press(g, lv, DIR_UP);
  assert.equal(g.last_why, WHY_BLOCKED);
  assert.equal(g.msg_kind, MSG_BLOCK_LOIKA);
  assert.deepEqual([g.x, g.y, g.spent], [13, 24, spent]);
  assert.notEqual(MSG_BLOCK_LOIKA, MSG_NONE);
  assert.equal(walk_block_creature({ msg_a: g.msg_a, msg_b: g.msg_b }), 'A Loika is there');
  dock_known_add(g.dock, 0);   // once the Station knows her kind, she says what she eats, as the other kinds do
  walk_press(g, lv, DIR_UP);
  assert.equal(g.msg_kind, MSG_BLOCK_LOIKA);
  assert.equal(walk_block_creature({ msg_a: g.msg_a, msg_b: g.msg_b }), 'A Loika · eats fruit');
});

const SP_UNTUVA = 2;   // WORD_SPECIES[2]

test('a herd Untuva stops the step too, and the box names her kind, not a Loika', () => {
  const lv = place_world();
  const g = game_new();
  game_set_pos(g, 13, 24);
  spawn_enter(g, lv);
  const at = [0, 1, 2, 3].find((i) => game_here(g).cr_x[i] === 13 && game_here(g).cr_y[i] === 23);
  game_here(g).cr_sp[at] = SP_UNTUVA;
  walk_press(g, lv, DIR_UP);
  assert.equal(g.msg_kind, MSG_BLOCK_CREATURE);
  assert.equal(walk_block_creature({ msg_a: g.msg_a, msg_b: g.msg_b }), 'An Untuva is there');
  dock_known_add(g.dock, SP_UNTUVA);   // once the Station knows the kind, the box says what it eats
  walk_press(g, lv, DIR_UP);
  assert.equal(walk_block_creature({ msg_a: g.msg_a, msg_b: g.msg_b }), 'An Untuva · eats fruit');
});

test('each place keeps its own Loikas: leaving keeps them in the place, coming back finds them where they were', () => {
  const lv = place_world();
  const g = game_new();
  game_set_pos(g, 12, 25);
  game_set_cell(g, 0, 0);
  spawn_enter(g, lv);
  const stood = [0, 1, 2, 3].map((i) => [game_here(g).cr_id[i], game_here(g).cr_x[i], game_here(g).cr_y[i]]);
  game_set_cell(g, 1, 1);   // into another place: it holds none yet
  assert.equal(game_here(g).cr_n, 0);
  game_cr_add(g, cr_spec({ id: 7, x: 3, y: 3, drive: 100 }));
  game_set_cell(g, 0, 0);   // back: the first place's four stand as they stood
  assert.equal(game_here(g).cr_n, 4);
  assert.deepEqual([0, 1, 2, 3].map((i) => [game_here(g).cr_id[i], game_here(g).cr_x[i], game_here(g).cr_y[i]]), stood);
  game_set_cell(g, 1, 1);
  assert.equal(game_here(g).cr_n, 1);
  assert.deepEqual([game_here(g).cr_id[0], game_here(g).cr_x[0], game_here(g).cr_y[0]], [7, 3, 3]);
});

test('a Loika walks round another that stands in her way, and waits when there is no way round', () => {
  // an open field with a one-tile corridor: A walks from the left end to the right end; B stands in the corridor
  const w = 12;
  const h = 5;
  const p = place_hand(w, h);
  p.tiles.fill(1);   // kind 1 blocks
  for (let x = 0; x < w; x++) p.tiles[2 * w + x] = 0;
  p.spawn_y = 2;
  const lv = level_make(p, Uint8Array.from([0, 1]));
  lv.cw = { seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(w * h), scratch: new Int16Array(w * h), loika_n: 0, loika_id: new Int16Array(12) };
  lv.cw.sites.count = 1;
  lv.cw.sites.kind[0] = SITE_REED;
  lv.cw.sites.x[0] = 10;
  lv.cw.sites.y[0] = 2;
  const g = game_new();
  game_set_pos(g, 0, 0);
  const a = game_cr_add(g, cr_spec({ id: 1, x: 1, y: 2, drive: 100 }));
  const b = game_cr_add(g, cr_spec({ id: 2, x: 5, y: 2, drive: 100 }));
  for (let i = 0; i < 4; i++) { game_cr_haunts(g, a, i, 0); game_cr_haunts(g, b, i, 0); }
  for (let i = 0; i < 12; i++) {
    creatures_tick(g, lv, 0);
    assert.ok(game_here(g).cr_x[a] < game_here(g).cr_x[b], 'she never passes through her: tick ' + i);
  }
  assert.equal(game_here(g).cr_x[b], 10, 'the one ahead is at the haunt');
  assert.equal(game_here(g).cr_x[a], 9, 'and the one behind has the nearest free tile, beside her');
  assert.equal(game_here(g).cr_y[a], 2);
});

test('a Loika walks round the partner who stays in her way, in an open meadow', () => {
  const w = 12;
  const h = 5;
  const p = place_hand(w, h);
  p.tiles.fill(0);
  p.spawn_y = 2;
  const lv = level_make(p, Uint8Array.from([0, 1]));
  lv.cw = {
    seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(w * h),
    scratch: new Int16Array(w * h), loika_n: 0, loika_id: new Int16Array(12),
  };
  lv.cw.sites.count = 1;
  lv.cw.sites.kind[0] = SITE_REED;
  lv.cw.sites.x[0] = 10;
  lv.cw.sites.y[0] = 2;
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_set_pos(g, 0, 0);
  game_set_phase(g, PHASE_PLACE);
  g.partner = 0;
  game_here(g).pt_x = 5;
  game_here(g).pt_y = 2;
  const a = game_cr_add(g, cr_spec({ id: 1, x: 1, y: 2, drive: 100 }));
  for (let i = 0; i < 4; i++) game_cr_haunts(g, a, i, 0);
  for (let i = 0; i < 14; i++) {
    creatures_tick(g, lv, 0);
    assert.ok(game_here(g).cr_x[a] !== 5 || game_here(g).cr_y[a] !== 2, 'never on her tile: tick ' + i);
  }
  assert.deepEqual([game_here(g).cr_x[a], game_here(g).cr_y[a]], [10, 2], 'she is at the haunt');
});

test('a place an old save lists holds exactly its list: none made, none left out, state kept, doings and haunts drawn on the first entry; a hiding Loika does not stop a step', () => {
  const lv = place_world();
  const g = game_new();
  game_set_cell(g, 29, 29);
  game_cr_token(g, 29, cr_spec({ id: 9, x: 3, y: 5, st: ST_APPROACH, timer: 2, face: -1, gone: 1 }));
  game_cr_token(g, 29, cr_spec({ id: 77, x: 4, y: 5, st: ST_ALERT, timer: 1, hide: 3 }));   // an id the realm does not name: she is the save's, so she stays
  assert.equal(game_here(g).cr_live, 1);
  assert.equal(game_here(g).cr_made, 0);
  spawn_arrive(g, lv);
  const p = game_here(g);
  assert.equal(p.cr_n, 2, 'the four of the place are not made');
  assert.equal(p.cr_made, 1);
  assert.equal(p.cr_live, 0);
  assert.deepEqual([p.cr_id[0], p.cr_x[0], p.cr_y[0], p.cr_st[0], p.cr_t[0], p.cr_hide[0], p.cr_face[0], p.cr_gone[0]], [9, 3, 5, ST_APPROACH, 2, 0, -1, 1]);
  assert.deepEqual([p.cr_id[1], p.cr_st[1], p.cr_hide[1], p.cr_face[1], p.cr_gone[1]], [77, ST_ALERT, 3, 1, 0]);
  assert.ok(p.cr_hs[0] !== NO_SITE || p.cr_hs[1] !== NO_SITE, 'her haunts are drawn from her id');
  assert.ok(p.cr_wary[0] + p.cr_drive[0] + p.cr_late[0] > 0, 'and her doings');
  assert.ok(creatures_stand_at(g, 3, 5), 'she stops a step');
  assert.ok(!creatures_stand_at(g, 4, 5), 'a hiding one does not');
  game_set_cell(g, 30, 30);
  game_cr_listed(g, 30);
  spawn_arrive(g, lv);
  assert.equal(game_here(g).cr_n, 0, 'a place listed with none has none');
  assert.equal(game_here(g).cr_made, 1);
});

test('an old save\'s haunts are kept when they hold and drawn again when they do not (keepHaunts)', () => {
  const lv = place_world();
  const g = game_new();
  game_set_cell(g, 29, 29);
  const i = game_cr_token(g, 29, cr_spec({ id: 8, x: 19, y: 24 }));
  const j = game_cr_token(g, 29, cr_spec({ id: 9, x: 3, y: 5 }));
  const k = game_cr_token(g, 29, cr_spec({ id: 10, x: 3, y: 5 }));
  const tiles = [24 * TILE_KEY + 19, 20 * TILE_KEY + 1, 12 * TILE_KEY + 11, 2 * TILE_KEY + 16];   // Heron's own four (19,24) (1,20) (11,12) (16,2)
  for (let s = 0; s < SLOT_N; s++) game_cr_token_hs(g, 29, i, s, tiles[s]);
  game_cr_token_hs(g, 29, j, SLOT_BED, 5 * TILE_KEY + 3);   // the second has only her bed: a haunt the save has none for is none
  game_cr_token_hs(g, 29, k, SLOT_BED, 5 * TILE_KEY + 3);   // the third's water is (0, 0), no site: hers do not hold
  game_cr_token_hs(g, 29, k, SLOT_WATER, 0);
  spawn_arrive(g, lv);
  const p = game_here(g);
  const at = (c, s) => (p.cr_hs[c * SLOT_N + s] < 0 ? -1 : lv.cw.sites.y[p.cr_hs[c * SLOT_N + s]] * TILE_KEY + lv.cw.sites.x[p.cr_hs[c * SLOT_N + s]]);
  assert.deepEqual([0, 1, 2, 3].map((s) => at(0, s)), tiles);
  assert.deepEqual([0, 1, 2, 3].map((s) => at(1, s)), [-1, -1, -1, 5 * TILE_KEY + 3]);
  const drawn = doings_new();
  haunts_doings(lv.cw.seed, 10, drawn);
  const hs = new Int16Array(SLOT_N);
  assert.ok(haunts_on(drawn, lv.cw.sites, g.days, hs), 'the place offers her haunts');
  assert.deepEqual([0, 1, 2, 3].map((s) => at(2, s)), Array.from(hs).map((site) => lv.cw.sites.y[site] * TILE_KEY + lv.cw.sites.x[site]));
  assert.ok(Array.from(p.cr_hs.slice(0, 3 * SLOT_N)).every((v) => v >= NO_SITE), 'the saved tiles are made sites');
});

test('her haunts are drawn for the realm\'s world turn (the reference\'s S.turn), not for the nights of this walk', () => {
  const lv = place_world();
  const g = game_new();
  game_set_cell(g, 29, 29);
  g.trip.turn = 7;   // an old save at its seventh world turn, two nights into this walk
  g.days = 2;
  game_cr_token(g, 29, cr_spec({ id: 8, x: 19, y: 24 }));
  spawn_arrive(g, lv);
  const drawn = doings_new();
  haunts_doings(lv.cw.seed, 8, drawn);
  const hs = new Int16Array(SLOT_N);
  assert.ok(haunts_on(drawn, lv.cw.sites, 7, hs), 'the place offers her haunts');
  assert.deepEqual(Array.from(game_here(g).cr_hs.slice(0, SLOT_N)), Array.from(hs));
});

// A made-up open place for presses, with one Loika (id 8, wary 50, drive 60) at (5, 5), the explorer at (px, 5) walking, the clock at
// `spent`. `bed`: her four haunts are the one site at (5, 5), so her bed is where she stands; else she has no haunt at all.
function press_scene(px, spent, bed) {
  const w = 20;
  const h = 16;
  const plain = () => new Uint8Array(w * h);
  const lv = level_make(place_hand(w, h), Uint8Array.from([0, 1]));
  lv.veilable.fill(1);
  lv.cw = {
    seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: plain(), scratch: new Int16Array(w * h),
    loika_n: 0, loika_id: new Int16Array(12),
  };
  lv.cw.sites.count = 1;
  lv.cw.sites.kind[0] = SITE_REED;
  lv.cw.sites.x[0] = 5;
  lv.cw.sites.y[0] = 5;
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_set_pos(g, px, 5);
  game_set_gait(g, GAIT_WALK);
  game_light_spend(g, spent);
  const i = game_cr_add(g, cr_spec({ id: 8, x: 5, y: 5, wary: 50, drive: 60 }));
  for (let s = 0; s < SLOT_N; s++) game_cr_haunts(g, i, s, bed ? 0 : NO_SITE);
  night_met_add(g.night, 8, 1);
  return { g, lv, i };
}

test('played: a Loika bolted at dusk stays gone through the night and is at ease again once the day has turned', () => {
  const s = press_scene(7, 1500, false);
  const pl = game_here(s.g);
  press_action(s.g, s.lv, ACT_RIGHT);   // a walking step to 8: she hears it
  assert.equal(pl.cr_ease[s.i], EASE_WATCH);
  press_action(s.g, s.lv, ACT_LEFT);    // and the next
  assert.equal(pl.cr_ease[s.i], EASE_GONE);
  const day = s.g.days;
  while (s.g.days === day) {
    assert.equal(pl.cr_gone[s.i], 1, 'still bolted at light ' + s.g.spent);
    wait_light(s.g, s.lv, null);
  }
  wait_light(s.g, s.lv, null);
  assert.deepEqual([pl.cr_gone[s.i], pl.cr_ease[s.i]], [0, EASE_GRAZE], 'dawn: at ease at her routine');
});

test('played: a step she hears while her sleep habit plays ends it, and the day\'s record says lost', () => {
  const s = press_scene(9, 1500, true);
  const pl = game_here(s.g);
  wait_light(s.g, s.lv, null);   // the first action of the dusk makes her routine's target
  wait_light(s.g, s.lv, null);
  assert.equal(pl.cr_hab[s.i], HAB_SLEEP, 'at her bed at dusk she starts it');
  wait_light(s.g, s.lv, null);
  assert.equal(pl.cr_hab[s.i], HAB_SLEEP);
  press_action(s.g, s.lv, ACT_LEFT);   // a walking step to 8, 3 tiles off
  assert.equal(pl.cr_ease[s.i], EASE_WATCH);
  assert.equal(pl.cr_hab[s.i], HAB_NONE);
  assert.equal(s.g.night.sleep[8], DAY_LOST);
});

test('played: a step she hears says so in the press\'s events, with her id; one she does not hear says nothing', () => {
  const far = press_scene(12, 180, false);
  press_action(far.g, far.lv, ACT_RIGHT);   // a walking step to 13: 8 tiles from her
  assert.ok(!Array.from(far.g.ev_kind).includes(EV_HEARD), 'out of her ear');
  const near = press_scene(7, 180, false);
  press_action(near.g, near.lv, ACT_RIGHT);   // a walking step to 8: 3 tiles
  const at = Array.from(near.g.ev_kind).indexOf(EV_HEARD);
  assert.ok(at >= 0, 'in her ear');
  assert.equal(near.g.ev_a[at], 8, 'it names her');
});
