// Unit tests of the partner on the walk (rules/partner.mjs): who walks, the heel step, the stay, the tile she holds, and the extra tile of
// carry at his heel. Made-up open places (no baked land). Run: node --test src/rules/partner.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { partner_heel } from '../state/partner-lights.mjs';
import { partner_pick, partner_stands, partner_arrive, partner_follow, partner_stay, partner_come } from './partner.mjs';
import { walk_press } from './walk.mjs';
import { partner_heel_in } from './expedition.mjs';
import { partner_drawn } from '../render/partner.mjs';
import { finds_action, finds_confirm } from './finds.mjs';
import { ease_env_fill, ease_carry } from './ease.mjs';
import { front_new, front_find, front_stops, FRONT_PARTNER } from './front.mjs';
import { game_new, game_set_pos, game_set_cell, game_set_phase, game_set_facing, game_here } from '../state/game.mjs';
import { dock_mibi_add, dock_mibi_set, dock_carry_add, dock_mibi_release } from '../state/dock.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_RIGHT, DIR_LEFT } from '../data/walk.mjs';
import { CHECK_COME, CHECK_NEEDS_TULIKO, CHECK_GO_ACROSS, MSG_BLOCK_WADE } from '../data/codes.mjs';
import { idle_check } from './idle.mjs';
import { walk_check } from '../state/edge.mjs';
import { soft_ask } from '../state/soft.mjs';
import { WHY_OPEN, WHY_BLOCKED } from '../data/walk.mjs';
import { SP_LOIKA, SP_UNTUVA, SP_TULIKO } from '../data/species.mjs';
import { GAIT_CREEP, CARRY_HEEL } from '../data/ease.mjs';
import { sites_new } from '../state/sites.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { game_partner_put } from '../state/partner.mjs';

const NOW = 5000;   // the wall clock in seconds
const says = (grow_at) => ({ born: 0, grow_at, since: 0, since_floor: 0, bonded: 0, name: new Uint8Array(16), name_at: 0 });

// Three mibis at home: a young Loika (id 1, grows after NOW), a grown Untuva (id 2) and a grown Loika (id 3); the first two are carried.
function dock_of(carried) {
  const game = game_new();
  [[1, SP_LOIKA, NOW + 99], [2, SP_UNTUVA, NOW - 1], [3, SP_LOIKA, NOW - 9]].forEach(([id, sp, grow], at) => {
    dock_mibi_add(game.dock, id, sp, 0);
    dock_mibi_set(game.dock, at, says(grow));
  });
  for (const id of carried) dock_carry_add(game.dock, id);
  return game;
}

function field() {
  const lv = level_make(place_hand(10, 6), Uint8Array.from([0, 1]));
  lv.veilable.fill(1);
  lv.cw = { sites: sites_new(), seed: 7, prop_n: 0, prop_x: [], prop_y: [], prop_fam: [] };
  return lv;
}

function in_place(game, x, y) {
  game_set_cell(game, 40, 40);
  game_set_phase(game, PHASE_PLACE);
  game_set_pos(game, x, y);
  partner_arrive(game, x, y);
}

test('the partner is the first grown one carried: a young one rides along, nobody carried means nobody walks', () => {
  const game = dock_of([1, 2, 3]);
  partner_pick(game, NOW);
  assert.equal(game.partner, 1, 'the Untuva (the young Loika before her rides)');
  const alone = dock_of([]);
  partner_pick(alone, NOW);
  assert.equal(alone.partner, -1);
  const young = dock_of([1]);
  partner_pick(young, NOW);
  assert.equal(young.partner, -1);
  partner_pick(young, NOW + 100);
  assert.equal(young.partner, 0, 'she is grown when her time has come');
});

test('a mibi the Station released does not walk, and one with no growing time is not grown', () => {
  const game = dock_of([2, 3]);
  dock_mibi_release(game.dock, 1);
  partner_pick(game, NOW);
  assert.equal(game.partner, 2);
  const unknown = dock_of([3]);
  unknown.dock.mibi_grow_at[2] = 0;
  partner_pick(unknown, NOW);
  assert.equal(unknown.partner, -1);
});

test('she steps into the tile he leaves, one tile behind, and a step that is refused leaves her where she is', () => {
  const game = dock_of([3]);
  const lv = field();
  partner_pick(game, NOW);
  in_place(game, 2, 2);
  walk_press(game, lv, DIR_RIGHT);
  walk_press(game, lv, DIR_RIGHT);
  assert.deepEqual([game.x, game.y, game_here(game).pt_x, game_here(game).pt_y], [4, 2, 3, 2]);
  game_set_pos(game, 9, 2);
  partner_arrive(game, 9, 2);
  walk_press(game, lv, DIR_RIGHT);   // the edge of the place: refused
  assert.deepEqual([game.x, game_here(game).pt_x], [9, 9]);
});

test('nobody carried: nothing is written and nothing changes', () => {
  const game = dock_of([]);
  const lv = field();
  partner_pick(game, NOW);
  in_place(game, 2, 2);
  walk_press(game, lv, DIR_RIGHT);
  assert.deepEqual([game.x, game_here(game).pt_x, game_here(game).pt_y, partner_heel(game)], [3, -1, -1, 0]);
});

test('told to stay she keeps her tile while he walks on, and her tile is not free; come puts her at his heel again', () => {
  const game = dock_of([3]);
  const lv = field();
  partner_pick(game, NOW);
  in_place(game, 2, 2);
  walk_press(game, lv, DIR_RIGHT);
  partner_stay(game);
  assert.equal(partner_heel(game), 0);
  walk_press(game, lv, DIR_RIGHT);
  walk_press(game, lv, DIR_RIGHT);
  assert.deepEqual([game.x, game_here(game).pt_x, partner_stands(game, 2, 2)], [5, 2, 1]);
  assert.equal(partner_stands(game, 3, 2), 0);
  game_set_pos(game, 3, 2);
  game_set_facing(game, DIR_LEFT);
  const front = front_new();
  front_find(game, lv, front);
  assert.equal(front.kind, FRONT_PARTNER);
  assert.equal(front_stops(front.kind), 1);
  walk_press(game, lv, DIR_LEFT);
  assert.equal(game.x, 3, 'she is in the way');
  assert.equal(finds_action(game, lv), CHECK_COME);
  finds_confirm(game, lv);
  assert.equal(partner_heel(game), 1);
  assert.notEqual(finds_action(game, lv), CHECK_COME, 'the check button no longer says come');
});

test('coming into a place, or into a new one, puts her at his heel whatever she was told before', () => {
  const game = dock_of([3]);
  partner_pick(game, NOW);
  in_place(game, 2, 2);
  partner_stay(game);
  partner_arrive(game, 6, 4);
  assert.deepEqual([partner_heel(game), game_here(game).pt_x, game_here(game).pt_y], [1, 6, 4]);
});

test('coming in she is drawn in the first picture: on the free tile behind him, else another beside him, never on his own', () => {
  const game = dock_of([3]);
  partner_pick(game, NOW);
  const lv = field();
  game_set_cell(game, 40, 40);
  game_set_phase(game, PHASE_PLACE);
  game_set_pos(game, 5, 3);
  game_set_facing(game, DIR_RIGHT);
  partner_heel_in(game, lv);
  assert.deepEqual([game_here(game).pt_x, game_here(game).pt_y, partner_drawn(game)], [4, 3, 1]);
  game_set_pos(game, 0, 3);   // the left edge: behind him is outside the place
  partner_heel_in(game, lv);
  assert.equal(partner_drawn(game), 1);
  assert.notDeepEqual([game_here(game).pt_x, game_here(game).pt_y], [0, 3]);
  game_set_pos(game, 5, 3);   // a wild one on the tile behind him: she takes another
  game_cr_add(game, cr_spec({ id: 9, x: 4, y: 3, wary: 50, drive: 60 }));
  partner_heel_in(game, lv);
  assert.equal(partner_drawn(game), 1);
  assert.notDeepEqual([game_here(game).pt_x, game_here(game).pt_y], [4, 3], 'never on a wild one');
});

test('an older save has her on no tile: the first step puts her on the tile he left', () => {
  const game = dock_of([3]);
  partner_pick(game, NOW);
  in_place(game, 2, 2);
  game_here(game).pt_x = -1;
  game_here(game).pt_y = -1;
  partner_follow(game, 2, 2);
  assert.deepEqual([game_here(game).pt_x, game_here(game).pt_y], [2, 2]);
  partner_stay(game);
  partner_come(game);
  assert.equal(partner_heel(game), 1);
});

test('at his heel his steps are heard one tile farther, never under 1; staying takes the tile away', () => {
  const game = dock_of([3]);
  const lv = field();
  partner_pick(game, NOW);
  in_place(game, 2, 2);
  const ear = { x: 5, y: 5, wary: 0 };
  game_here(game).cr_n = 1;
  ease_env_fill(game, lv, 1);
  assert.equal(ease_carry(ear, 9, 5, GAIT_CREEP), 2 + CARRY_HEEL);
  partner_stay(game);
  ease_env_fill(game, lv, 1);
  assert.equal(ease_carry(ear, 9, 5, GAIT_CREEP), 2);
});

test('told to stay before she has a tile (a save loaded inside a place): she is put on his tile, drawn-ready and callable', () => {
  const game = dock_of([3]);
  partner_pick(game, NOW);
  game_set_cell(game, 40, 40);
  game_set_phase(game, PHASE_PLACE);
  game_set_pos(game, 4, 3);
  assert.equal(game_here(game).pt_x, -1);
  partner_stay(game);
  assert.deepEqual([game_here(game).pt_x, game_here(game).pt_y, partner_heel(game), partner_stands(game, 4, 3)], [4, 3, 0, 1]);
});

// A ford: a column of mud at x 4 and of scree at x 6 (both block), the rest open ground.
function ford() {
  const p = place_hand(10, 6);
  for (let y = 0; y < 6; y++) { p.tiles[y * 10 + 4] = 19; p.tiles[y * 10 + 6] = 20; }
  const block = new Uint8Array(22);
  block[19] = 1; block[20] = 1;
  const lv = level_make(p, block);
  lv.veilable.fill(1);
  lv.cw = { sites: sites_new(), seed: 7, prop_n: 0, prop_x: [], prop_y: [], prop_fam: [] };
  return lv;
}
function with_tuliko() {
  const game = game_new();
  dock_mibi_add(game.dock, 3, SP_TULIKO, 0);
  dock_mibi_set(game.dock, 0, says(NOW - 9));
  dock_carry_add(game.dock, 3);
  partner_pick(game, NOW);
  return game;
}

test('mud and scree let him on with a grown Tuliko at his heel, and the button says Go across and takes one step', () => {
  const lv = ford();
  const game = with_tuliko();
  in_place(game, 3, 2);
  game_set_facing(game, DIR_RIGHT);
  assert.equal(idle_check(game, null, lv, 4, 2), CHECK_GO_ACROSS);
  finds_confirm(game, lv);
  assert.deepEqual([game.x, game_here(game).pt_x], [4, 3], 'one step onto the mud, she in the tile he left');
  walk_press(game, lv, DIR_RIGHT);
  walk_press(game, lv, DIR_RIGHT);
  assert.equal(game.x, 6, 'over the mud and onto the scree');
  const alone = game_new();
  in_place(alone, 3, 2);
  assert.equal(walk_check(lv, 3, 2, DIR_RIGHT, soft_ask(alone, alone.slot)), WHY_BLOCKED, 'nobody carried: as before');
  game_set_facing(alone, DIR_RIGHT);
  assert.equal(idle_check(alone, null, lv, 4, 2), CHECK_NEEDS_TULIKO);
  walk_press(alone, lv, DIR_RIGHT);
  assert.deepEqual([alone.x, alone.msg_kind], [3, MSG_BLOCK_WADE]);
});

test('told to stay on the far bank he walks back over his own path alone, and not over the tile beside it', () => {
  const lv = ford();
  const game = with_tuliko();
  in_place(game, 3, 2);
  walk_press(game, lv, DIR_RIGHT);   // onto the mud (4, 2), trodden
  walk_press(game, lv, DIR_RIGHT);   // off it
  assert.equal(game.x, 5);
  game_partner_put(game, 8, 4);   // she waits on the far bank, off his path, and is told to stay
  partner_stay(game);
  assert.equal(partner_heel(game), 0);
  walk_press(game, lv, DIR_LEFT);
  assert.equal(game.x, 4, 'back onto his own mud tile');
  walk_press(game, lv, DIR_LEFT);
  assert.equal(game.x, 3, 'and off it, alone');
  game_set_pos(game, 5, 3);
  assert.equal(walk_check(lv, 5, 3, DIR_LEFT, soft_ask(game, game.slot)), WHY_BLOCKED, 'the tile beside the path still stops him');
  assert.equal(walk_check(lv, 5, 2, DIR_LEFT, soft_ask(game, game.slot)), WHY_OPEN);
});
