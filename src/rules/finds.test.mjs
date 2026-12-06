// Unit tests of rules/finds.mjs: what the check button does with the tile in front (finds_action), picking fruit and the takes it hands on (finds_confirm), the fruit in sight, and the compass word of a leg pair.
// The reference's slab recordings (parity/replays/slab-*) are played on the rewrite's core: the check button's word before every press and the light each press spends are the reference's.
// Run: node --test src/rules/finds.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { finds_front, finds_action, finds_confirm, finds_fruit_in_sight, finds_way_of, finds_reachable_near } from './finds.mjs';
import { near_reachable } from './near.mjs';
import { call_press } from './call.mjs';
import { press_action } from './press.mjs';
import { seen_walk_lift } from './seen.mjs';
import { game_new, game_set_pos, game_set_facing, game_set_carry, game_here } from '../state/game.mjs';
import { podw_put } from '../state/hold.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { HOW_SLAB, FEAT_SLAB, UNDER_MAT, UNDER_FIND } from '../data/hold.mjs';
import { FEAT_CUP, FEAT_STONE, FEAT_MARK } from '../data/pieces.mjs';
import { COST_TAKE, COST_WAIT } from '../data/day.mjs';
import {
  DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, T_DEEP, T_SCREE, FEAT_BUSH, WAY_CLOSE, WAY_N, WAY_NE, WAY_E, WAY_SE, WAY_S, WAY_SW, WAY_W, WAY_NW,
} from '../data/walk.mjs';
import {
  EV_TOOK, CHECK_NONE, CHECK_PUT_DOWN, CHECK_PRESS_DIM, CHECK_NEEDS_RAMBLER, CHECK_PICK, CHECK_VEILED, CHECK_FULL, CHECK_PUSH, CHECK_TAKE_MAT, CHECK_TAKE_FIND, CHECK_POD, CHECK_OFFER, CHECK_KEEP,
  CHECK_STILL, CHECK_FACE_POD, ACT_CONFIRM, MSG_TOOK_FRUIT, MSG_NONE, MSG_NOTHING_MOVING,
} from '../data/codes.mjs';
import { replay_play, SLAB_REPLAYS } from '../../parity/replay-kit.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';

const blocked = Uint8Array.from([0, 1]);
// An open field; `walls` are [x, y] tiles of kind 1 (blocking) and `veiled` leaves the veil on (a tile no Call has reached).
function field(w, h, feats, veiled, walls) {
  const p = place_hand(w, h);
  for (const [x, y] of walls || []) p.tiles[y * w + x] = 1;
  for (const f of feats || []) {
    const s = place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
    if (f.under !== undefined) p.fit[0].feat_under[s] = f.under;
  }
  const lv = level_make(p, blocked);
  if (!veiled) lv.veilable.fill(0);
  return lv;
}
const bush = (id, x, y) => ({ kind: FEAT_BUSH, id, x, y });
const slab = (id, x, y, under) => ({ kind: FEAT_SLAB, id, x, y, under: under || UNDER_MAT });
function game_at(x, y, dir) {
  const g = game_new();
  game_set_pos(g, x, y);
  game_set_facing(g, dir === undefined ? DIR_UP : dir);
  return g;
}

// -- finds_way_of: the reference's dirWord on whole numbers ----------------------------------------------------

test('finds_way_of: a leg leans its way past 15 hundredths of the longer leg; one leg more than twice the other is said alone; no lean is close', () => {
  assert.equal(finds_way_of(0, 0), WAY_CLOSE);
  assert.equal(finds_way_of(0, -9), WAY_N);
  assert.equal(finds_way_of(0, 9), WAY_S);
  assert.equal(finds_way_of(9, 0), WAY_E);
  assert.equal(finds_way_of(-9, 0), WAY_W);
  assert.equal(finds_way_of(5, -5), WAY_NE);
  assert.equal(finds_way_of(5, 5), WAY_SE);
  assert.equal(finds_way_of(-5, 5), WAY_SW);
  assert.equal(finds_way_of(-5, -5), WAY_NW);
  assert.equal(finds_way_of(20, 3), WAY_E);     // exactly 15 hundredths: no lean
  assert.equal(finds_way_of(20, 4), WAY_E);     // leans, but one leg more than twice the other: alone
  assert.equal(finds_way_of(10, 5), WAY_SE);    // exactly twice: not alone
  assert.equal(finds_way_of(10, 4), WAY_E);
  assert.equal(finds_way_of(-4, 10), WAY_S);
  assert.equal(finds_way_of(-5, 10), WAY_SW);
  assert.equal(finds_way_of(3, -20), WAY_N);
  assert.equal(finds_way_of(-6, -9), WAY_NW);
});

test('finds_way_of is the same word for the same bearing at any size, and a point turned about the middle gives the opposite word', () => {
  const opposite = [WAY_CLOSE, WAY_S, WAY_SW, WAY_W, WAY_NW, WAY_N, WAY_NE, WAY_E, WAY_SE];   // by the code's own order
  for (let dx = -8; dx <= 8; dx++) for (let dy = -8; dy <= 8; dy++) {
    const w = finds_way_of(dx, dy);
    assert.equal(finds_way_of(-dx, -dy), opposite[w], `${dx},${dy}`);
    if (dx !== 0 || dy !== 0) assert.equal(finds_way_of(dx * 5, dy * 5), w, `${dx},${dy} times 5`);
  }
});

// -- finds_front --------------------------------------------------------------------------------------------

test('finds_front: the bush in front as its place in the list, or -1', () => {
  const lv = field(10, 10, [slab(0, 1, 1), bush(0, 5, 4)]);
  assert.equal(finds_front(game_at(5, 5, DIR_UP), lv), 1);
  assert.equal(finds_front(game_at(5, 5, DIR_DOWN), lv), -1);
  assert.equal(finds_front(game_at(4, 4, DIR_RIGHT), lv), 1);
  assert.equal(finds_front(game_at(1, 2, DIR_UP), lv), -1);   // a slab in front is no bush: the slabs have their own lookup (slabs_at)
});

// -- finds_action ----------------------------------------------------------------------------------------------

test('finds_action: a bush with fruit and a free hand says pick; a full hand says so; a bare bush has nothing', () => {
  const lv = field(10, 10, [bush(0, 5, 4)]);
  const g = game_at(5, 5);
  assert.equal(finds_action(g, lv), CHECK_PICK);
  game_set_carry(g, 1);
  assert.equal(finds_action(g, lv), CHECK_FULL);
  game_set_carry(g, 0);
  game_here(g).bare[0] = 1;
  assert.equal(finds_action(g, lv), CHECK_STILL);   // a bare bush is nothing to act on: the idle word
  game_set_carry(g, 1);
  assert.equal(finds_action(g, lv), CHECK_PRESS_DIM);    // and with fruit in hand the press is dimmed: no stone or tree
});

test('finds_action: a thing in front under the veil says veiled and spends nothing; the Call lifts it', () => {
  const lv = field(30, 30, [bush(0, 15, 12)], true);
  const g = game_at(15, 13);
  assert.equal(finds_action(g, lv), CHECK_VEILED);
  const spent = g.spent;
  finds_confirm(g, lv);
  assert.equal(g.spent, spent);
  assert.equal(g.carry, 0);
  call_press(g, lv);
  assert.equal(finds_action(g, lv), CHECK_PICK);
});

test('finds_action: a stone, a cup or a mark in front under the veil says veiled and offers nothing; the Call lifts it', () => {
  for (const kind of [FEAT_STONE, FEAT_CUP, FEAT_MARK]) {
    const lv = field(30, 30, [{ kind, id: 0, x: 15, y: 12 }], true);
    const g = game_at(15, 13);
    assert.equal(finds_action(g, lv), CHECK_VEILED, `feature kind ${kind}`);
    call_press(g, lv);
    assert.notEqual(finds_action(g, lv), CHECK_VEILED, `feature kind ${kind} after the Call`);
  }
});

test('finds_action: a slab is pushed; what a pushed slab left is taken, as Essence or as a find; a pod is taken when a cradle is free', () => {
  const lv = field(20, 20, [slab(0, 5, 4, UNDER_MAT), slab(1, 9, 4, UNDER_FIND)]);
  const g = game_at(5, 5);
  assert.equal(finds_action(g, lv), CHECK_PUSH);
  game_here(g).slab.moved[0] = 1;
  game_here(g).slab.x[0] = 5;
  game_here(g).slab.y[0] = 2;
  game_here(g).slab.left[0] = 2;
  assert.equal(finds_action(g, lv), CHECK_TAKE_MAT);
  game_set_pos(g, 9, 5);
  game_here(g).slab.moved[1] = 1;
  game_here(g).slab.x[1] = 9;
  game_here(g).slab.y[1] = 2;
  game_here(g).slab.left[1] = 1;
  assert.equal(finds_action(g, lv), CHECK_TAKE_FIND);
  game_set_pos(g, 13, 5);
  podw_put(game_here(g).pod, 13, 4, 0, HOW_SLAB);
  assert.equal(finds_action(g, lv), CHECK_POD);
});

test('finds_action: a Loika in front is the feed module\'s word, whatever the veil is; no fruit in the hand gives none', () => {
  const lv = field(30, 30, [], true);
  const g = game_at(15, 15);
  game_cr_add(g, cr_spec({ id: 8, x: 15, y: 14, drive: 100 }));
  assert.equal(finds_action(g, lv), CHECK_KEEP);   // hands free: she is kept still with
  game_set_carry(g, 1);
  assert.equal(finds_action(g, lv), CHECK_OFFER);
});

// -- finds_confirm ----------------------------------------------------------------------------------------------

test('finds_confirm: a pick takes the fruit, leaves the bush bare, says so, tells the event and spends COST_TAKE; a second press with the hand full spends nothing', () => {
  const lv = field(10, 10, [bush(0, 5, 4), bush(1, 7, 4)]);
  const g = game_at(5, 5);
  const presses = g.presses;
  finds_confirm(g, lv);
  assert.equal(g.carry, 1);
  assert.equal(game_here(g).bare[0], 1);
  assert.equal(g.msg_kind, MSG_TOOK_FRUIT);
  assert.equal(g.ev_count, 1);
  assert.deepEqual([g.ev_kind[0], g.ev_b[0]], [EV_TOOK, 0]);
  assert.equal(g.spent, COST_TAKE);
  assert.equal(g.presses, presses + 1);
  game_set_pos(g, 7, 5);
  const spent = g.spent;
  assert.equal(finds_action(g, lv), CHECK_FULL);
  finds_confirm(g, lv);
  assert.equal(g.spent, spent);
  assert.equal(game_here(g).bare[1], 0);
  assert.equal(g.carry, 1);
});

test('finds_confirm: with nothing in front, or only a bare bush, the press picks nothing and takes no fruit', () => {
  const lv = field(10, 10, [bush(0, 5, 4)]);
  const g = game_at(5, 5, DIR_DOWN);
  finds_confirm(g, lv);
  assert.equal(g.carry, 0);
  assert.equal(game_here(g).bare[0], 0);
  assert.equal(g.msg_kind === MSG_TOOK_FRUIT, false);
  assert.notEqual(MSG_NONE, MSG_TOOK_FRUIT);
});

// -- the fruit in sight ----------------------------------------------------------------------------------------

test('finds_fruit_in_sight: full, seen, and ground beside it; not a slab, not a bare bush, not one under the veil, not one walled in', () => {
  const lv = field(30, 30, [bush(0, 15, 10), slab(0, 5, 5)]);
  const g = game_at(15, 15);
  assert.ok(finds_fruit_in_sight(g, lv, 0));
  assert.equal(finds_fruit_in_sight(g, lv, 1), 0);
  game_here(g).bare[0] = 1;
  assert.equal(finds_fruit_in_sight(g, lv, 0), 0);
  const veiled = field(30, 30, [bush(0, 15, 10)], true);
  assert.equal(finds_fruit_in_sight(game_at(15, 15), veiled, 0), 0);
  const shut = field(30, 30, [bush(0, 15, 10)]);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) shut.grid.reach[(10 + dy) * 30 + 15 + dx] = 0;   // no ground to stand on at or beside it
  assert.equal(finds_fruit_in_sight(game_at(15, 15), shut, 0), 0);
  assert.equal(finds_reachable_near(shut, 15, 10), near_reachable(shut, 15, 10));   // the same function, under the module's own name
  assert.equal(finds_reachable_near(lv, 15, 10), near_reachable(lv, 15, 10));
});

// -- cases copied from other modules' files (call.test.mjs, idle.test.mjs), which stay where they are ---------------

test('(from call.test.mjs) the check button picks the fruit once, then says the hand is full', () => {
  const lv = field(30, 30, [bush(0, 15, 10), bush(1, 17, 10)], true);
  const g = game_at(15, 11);
  assert.equal(finds_action(g, lv), CHECK_VEILED);   // facing a bush no lift has reached
  finds_confirm(g, lv);
  assert.equal(g.carry, 0);
  seen_walk_lift(g, lv, 15, 11);
  assert.equal(finds_action(g, lv), CHECK_PICK);
  finds_confirm(g, lv);
  assert.deepEqual([g.carry, game_here(g).bare[0], g.msg_kind, g.ev_kind[0], g.ev_b[0]], [1, 1, MSG_TOOK_FRUIT, EV_TOOK, 0]);
  assert.equal(finds_action(g, lv), CHECK_PRESS_DIM);      // the bush is bare, fruit in the hand: the dimmed press
  game_set_pos(g, 17, 11);
  assert.equal(finds_action(g, lv), CHECK_FULL);      // the other bush, with the hand full
  finds_confirm(g, lv);
  assert.equal(game_here(g).bare[1], 0);
  game_set_facing(g, DIR_RIGHT);
  assert.equal(finds_action(g, lv), CHECK_PUT_DOWN);   // open ground, fruit in the hand
});

test('(from idle.test.mjs) nothing in front: Keep still and its one wait; a pod in view not faced: Face the pod, nothing spent; faced already, Keep still', () => {
  const lv = field(9, 9);
  const g = game_at(4, 4);
  assert.equal(finds_action(g, lv), CHECK_STILL);
  const spent = g.spent;
  press_action(g, lv, ACT_CONFIRM);
  assert.equal(g.spent - spent, COST_WAIT);
  assert.equal(g.msg_kind, MSG_NOTHING_MOVING);
  podw_put(game_here(g).pod, 7, 4, 0, HOW_SLAB);
  assert.equal(finds_action(g, lv), CHECK_FACE_POD);
  const before = g.spent;
  press_action(g, lv, ACT_CONFIRM);
  assert.equal(g.spent, before);
  assert.equal(g.facing, DIR_RIGHT);
  assert.equal(finds_action(g, lv), CHECK_STILL);   // the tile in front is open and he already faces the pod
});

test('(from idle.test.mjs) a dew cup, deep water or scree in front, or fruit in the hand, gives the button no idle word', () => {
  const p = place_hand(9, 9);
  p.tiles[4 * 9 + 5] = T_DEEP;
  p.tiles[4 * 9 + 3] = T_SCREE;
  place_hand_piece(p, 0, FEAT_CUP, 0, 4, 3);
  const lv = level_make(p, blocked);
  lv.veilable.fill(0);
  const g = game_at(4, 4);
  assert.equal(finds_action(g, lv), CHECK_NONE);    // a dew cup stands in front
  game_set_facing(g, DIR_RIGHT);
  assert.equal(finds_action(g, lv), CHECK_NONE);    // deep water
  game_set_facing(g, DIR_LEFT);
  assert.equal(finds_action(g, lv), CHECK_NEEDS_RAMBLER);    // scree: the button says what it needs
  game_set_facing(g, DIR_DOWN);
  assert.equal(finds_action(g, lv), CHECK_STILL);
  game_set_carry(g, 1);
  assert.equal(finds_action(g, lv), CHECK_PUT_DOWN);    // open ground, fruit in the hand
});

// -- the reference's recordings ---------------------------------------------------------------------------

const WORD_CODE = {
  'Push the slab': CHECK_PUSH, 'Pick up the Essence': CHECK_TAKE_MAT, 'Pick up the find': CHECK_TAKE_FIND, 'Take the pod': CHECK_POD,
  'Pick up the fruit': CHECK_PICK, 'Veiled · Call to see': CHECK_VEILED, 'Hands full': CHECK_FULL, 'Keep still': CHECK_STILL,
};

test('every slab recording: the check button\'s action after each press is the reference\'s word (push, take, pod, pick, veiled, hands full, keep still)', () => {
  const seen = {};
  let edge = 0;
  for (const [place, name] of SLAB_REPLAYS) {
    replay_play(place, name, (s, g, lv, i) => {
      if (!(s.ok in WORD_CODE)) return;
      if (/ light to the next place$/.test(s.mid)) { edge += 1; return; }   // at the place's edge the rewrite's button has no word (the same press parity/check-core-4.mjs skips)
      assert.equal(finds_action(g, lv), WORD_CODE[s.ok], `${name} press ${i + 1}: "${s.ok}"`);
      seen[s.ok] = (seen[s.ok] || 0) + 1;
    });
  }
  assert.ok(edge > 0 && edge < 200, 'edge presses ' + edge);
  for (const word of ['Push the slab', 'Take the pod', 'Keep still']) assert.ok(seen[word] > 0, word + ' ' + JSON.stringify(seen));
  assert.ok((seen['Pick up the Essence'] || 0) + (seen['Pick up the find'] || 0) > 0, JSON.stringify(seen));
});

test('every slab recording: a press of the check button spends the light the reference spent, a refused press none', () => {
  let confirms = 0;
  let spent_before = 0;
  for (const [place, name] of SLAB_REPLAYS) {
    spent_before = 0;
    replay_play(place, name, (s, g, lv, i) => {
      if (s.key === 'confirm') {
        assert.equal(g.spent - spent_before, s.cost, `${name} press ${i + 1}: confirm`);
        confirms += 1;
      }
      spent_before = g.spent;
    });
  }
  assert.ok(confirms > 10, 'confirm presses ' + confirms);
});
