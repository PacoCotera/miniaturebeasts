// Unit tests of the check button's idle acts: the compass word of a turn, the way a turn is made, "Keep still" and its one wait, "Face the pod", and what gives the button no idle word.
// Run: node --test src/rules/idle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { idle_way_of, idle_face_of } from './idle-way.mjs';
import { idle_way } from './idle.mjs';
import { finds_action } from './finds.mjs';
import { press_action } from './press.mjs';
import { game_new, game_set_world, game_set_pos, game_set_cell, game_set_facing, game_set_carry, game_here, game_light_spend } from '../state/game.mjs';
import { podw_put, podw_put_her, hold_pod_put_her } from '../state/hold.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { game_cr_move, game_cr_hide, game_cr_state } from '../state/creature-turn.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { wild_line_new, wild_line_fill } from './wild-line.mjs';
import { ST_HIDDEN, ST_IDLE } from '../data/creatures.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { HOW_SLAB, HOLD_PODS } from '../data/hold.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { FEAT_CUP, FEAT_MARK } from '../data/pieces.mjs';
import { COST_WAIT, PART_FROM, PART_NIGHT, PART_MIDDAY } from '../data/day.mjs';
import { CHECK_FACE_MARK, CHECK_KEEP, CHECK_READ_PRINTS } from '../data/codes.mjs';
import { set_build } from '../store/set.mjs';
import { set_files } from '../../parity/set-files.mjs';
import { expedition_start, expedition_press } from './expedition.mjs';
import { night_met_add } from '../state/night.mjs';
import { ACT_CONFIRM, CHECK_NONE, CHECK_PUT_DOWN, CHECK_PRESS_DIM, CHECK_PRESS_TREE, MSG_PRESS_BUMP, CHECK_NEEDS_TULIKO, CHECK_STILL, CHECK_FACE_POD, MSG_NOTHING_MOVING } from '../data/codes.mjs';
import {
  DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, WAY_CLOSE, WAY_N, WAY_NE, WAY_E, WAY_SE, WAY_S, WAY_SW, WAY_W, WAY_NW, T_DEEP, T_SCREE,
} from '../data/walk.mjs';

const blocked = Uint8Array.from([0, 1]);
const AZKON = 6;   // a kind that keeps no routine (data/species.mjs)
function field(w, h, feats, tiles_at) {
  const p = place_hand(w, h);
  for (const [x, y, t] of tiles_at || []) p.tiles[y * w + x] = t;
  for (const f of feats || []) place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
  return level_make(p, blocked);
}

test('the compass word of a turn is the reference\'s dirWord, on whole numbers', () => {
  assert.equal(idle_way_of(0, 0), WAY_CLOSE);
  assert.equal(idle_way_of(0, -5), WAY_N);
  assert.equal(idle_way_of(0, 5), WAY_S);
  assert.equal(idle_way_of(5, 0), WAY_E);
  assert.equal(idle_way_of(-5, 0), WAY_W);
  assert.equal(idle_way_of(3, -3), WAY_NE);
  assert.equal(idle_way_of(3, 3), WAY_SE);
  assert.equal(idle_way_of(-3, 3), WAY_SW);
  assert.equal(idle_way_of(-3, -3), WAY_NW);
  assert.equal(idle_way_of(9, -3), WAY_E);     // a leg more than twice the other is said alone
  assert.equal(idle_way_of(2, 40), WAY_S);     // the short leg under 15 hundredths of the length does not lean
});

test('he turns toward a tile along the longer axis, the row on a tie, and not at all on his own tile', () => {
  assert.equal(idle_face_of(5, 5, 9, 6), DIR_RIGHT);
  assert.equal(idle_face_of(5, 5, 1, 4), DIR_LEFT);
  assert.equal(idle_face_of(5, 5, 6, 9), DIR_DOWN);
  assert.equal(idle_face_of(5, 5, 4, 1), DIR_UP);
  assert.equal(idle_face_of(5, 5, 7, 7), DIR_RIGHT);
  assert.equal(idle_face_of(5, 5, 5, 5), -1);
});

test('nothing in front and nothing to face: Keep still, one wait, and "Nothing is moving here" when nothing else is to be said', () => {
  const lv = field(9, 9);
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_UP);
  assert.equal(finds_action(g, lv), CHECK_STILL);
  const spent = g.spent;
  const presses = g.presses;
  press_action(g, lv, ACT_CONFIRM);
  assert.equal(g.spent - spent, COST_WAIT);
  assert.equal(g.presses, presses + 1);
  assert.equal(g.msg_kind, MSG_NOTHING_MOVING);
});

test('a pod in view, not faced: Face the pod; the turn spends nothing and clears the box; faced already, it keeps still', () => {
  const lv = field(9, 9);
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_UP);
  lv.veilable.fill(0);                              // no tile under the veil: the pod is in view
  podw_put(game_here(g).pod, 7, 4, 0, HOW_SLAB);
  assert.equal(finds_action(g, lv), CHECK_FACE_POD);
  const spent = g.spent;
  press_action(g, lv, ACT_CONFIRM);
  assert.equal(g.spent, spent);
  assert.equal(g.facing, DIR_RIGHT);
  assert.equal(finds_action(g, lv), CHECK_STILL);   // the tile in front is open and he already faces the pod
  assert.equal(idle_way(CHECK_FACE_POD), WAY_CLOSE);
});

test('a pod in the Case: her pod in view is still faced while a cradle is free; a pod of the ground is not; the Case full, nothing', () => {
  const lv = field(9, 9);
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_UP);
  lv.veilable.fill(0);
  const held = { ground: 0, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 };
  hold_pod_put_her(g.hold, g.hold.pod_n, held);
  podw_put(game_here(g).pod, 7, 4, 0, HOW_SLAB);
  assert.equal(finds_action(g, lv), CHECK_STILL);   // a pod of the ground, the Case holds one: as before
  podw_put_her(game_here(g).pod, 4, 5, { ground: 0, how: 0, loika: 8, bx: 4, by: 5 });
  assert.equal(finds_action(g, lv), CHECK_FACE_POD);   // hers, beside him (the other is passed over): turn to her
  press_action(g, lv, ACT_CONFIRM);
  assert.equal(g.facing, DIR_DOWN);
  while (g.hold.pod_n < HOLD_PODS) hold_pod_put_her(g.hold, g.hold.pod_n, held);
  game_set_facing(g, DIR_UP);
  assert.equal(finds_action(g, lv), CHECK_STILL);   // no cradle free: as before
});

test('a pod in the Case: by day her pod in view is not faced (as without the change); at night it is', () => {
  const lv = field(9, 9);
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_UP);
  lv.veilable.fill(0);
  hold_pod_put_her(g.hold, g.hold.pod_n, { ground: 0, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
  podw_put_her(game_here(g).pod, 4, 5, { ground: 0, how: 0, loika: 8, bx: 4, by: 5 });
  game_light_spend(g, PART_FROM[2]);
  assert.equal(finds_action(g, lv), CHECK_STILL);   // midday: Keep still, one press
  game_light_spend(g, PART_FROM[PART_NIGHT] - PART_FROM[2]);
  assert.equal(finds_action(g, lv), CHECK_FACE_POD);
});

test('at night her pod is faced only from beside it; farther the button keeps still, with the Case empty or holding a pod', () => {
  const lv = field(9, 9);
  for (const held of [1, 0]) {
    const g = game_new();
    game_set_pos(g, 4, 4);
    game_set_facing(g, DIR_UP);
    lv.veilable.fill(0);
    if (held) hold_pod_put_her(g.hold, g.hold.pod_n, { ground: 0, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
    podw_put_her(game_here(g).pod, 4, 7, { ground: 0, how: 0, loika: 8, bx: 4, by: 7 });
    game_light_spend(g, PART_FROM[PART_NIGHT]);
    assert.equal(finds_action(g, lv), CHECK_STILL);   // three tiles off
    game_set_pos(g, 4, 6);
    assert.equal(finds_action(g, lv), CHECK_FACE_POD);   // beside her
  }
});

test('a pod on his own tile is not a thing to face: the button keeps still and never turns him to -1', () => {
  const lv = field(9, 9);
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_UP);
  lv.veilable.fill(0);
  podw_put(game_here(g).pod, 4, 4, 0, HOW_SLAB);
  assert.equal(finds_action(g, lv), CHECK_STILL);
  press_action(g, lv, ACT_CONFIRM);
  assert.equal(g.facing, DIR_UP);
});

test('fruit in the hand, or a tile in front with words of its own, gives the button no idle word', () => {
  const lv = field(9, 9, [{ kind: FEAT_CUP, id: 0, x: 4, y: 3 }], [[5, 4, T_DEEP], [3, 4, T_SCREE]]);
  lv.veilable.fill(0);   // a cup under the veil says "Veiled · Call to see" instead
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_UP);
  assert.equal(finds_action(g, lv), CHECK_NONE);    // a dew cup stands in front: its words are another step's
  game_set_facing(g, DIR_RIGHT);
  assert.equal(finds_action(g, lv), CHECK_NONE);    // deep water
  game_set_facing(g, DIR_LEFT);
  assert.equal(finds_action(g, lv), CHECK_NEEDS_TULIKO);    // scree: what it needs
  game_set_facing(g, DIR_DOWN);
  assert.equal(finds_action(g, lv), CHECK_STILL);
  game_set_carry(g, 1);
  assert.equal(finds_action(g, lv), CHECK_PUT_DOWN);    // open ground, fruit in the hand
});

test('fruit in the hand: open ground says "Put down the fruit"; a blocked tile that is no stone or tree says the dimmed "Press on a stone or tree", and pressing it spends nothing and keeps the fruit', () => {
  const lv = field(9, 9, [], [[5, 4, 1]]);
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_carry(g, 1);
  game_set_facing(g, DIR_DOWN);
  assert.equal(finds_action(g, lv), CHECK_PUT_DOWN);
  game_set_facing(g, DIR_RIGHT);
  assert.equal(finds_action(g, lv), CHECK_PRESS_DIM);
  const spent = g.spent;
  const presses = g.presses;
  press_action(g, lv, ACT_CONFIRM);
  assert.equal(g.spent, spent);
  assert.equal(g.presses, presses + 1);
  assert.equal(g.carry, 1);
  assert.equal(g.msg_kind, MSG_PRESS_BUMP);
  lv.grid.press[4 * 9 + 5] = 2;   // a tree: its own word, the press of fruit on the tree (rewrite-stones-2)
  assert.equal(finds_action(g, lv), CHECK_PRESS_TREE);
});

// A mark two tiles east of him (readable, as rules/marks.test.mjs makes one) and an Azkon on the tile north of him, which he faces.
function creature_scene(sp) {
  const p = place_hand(9, 9);
  const mark = place_hand_piece(p, 0, FEAT_MARK, 0, 6, 4);
  p.fit[0].feat_age[mark] = 4;
  p.fit[0].feat_glass[mark] = 1;
  const lv = level_make(p, blocked);
  lv.veilable.fill(0);
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_UP);
  const i = game_cr_add(g, cr_spec({ id: 12, sp, x: 4, y: 3 }));
  return { g, lv, i };
}

test('a creature of any kind on the faced tile: the check keeps still, it does not turn him to a mark beside him', () => {
  const s = creature_scene(AZKON);
  game_cr_move(s.g, s.i, 4, 2, 1);                  // not in front yet: the mark is the thing to face
  assert.equal(finds_action(s.g, s.lv), CHECK_FACE_MARK);
  game_cr_move(s.g, s.i, 4, 3, 1);
  assert.equal(finds_action(s.g, s.lv), CHECK_STILL, 'an Azkon, a kind without a routine');
  const facing = s.g.facing;
  press_action(s.g, s.lv, ACT_CONFIRM);
  assert.equal(s.g.facing, facing, 'one check: he still faces her');
  game_set_facing(s.g, DIR_RIGHT);                  // the pad turns him to the mark's way: he reads it from there
  assert.equal(finds_action(s.g, s.lv), CHECK_STILL, 'facing the open tile toward the mark, nothing to turn to');
});

test('a creature hiding on the faced tile is nobody there: the check turns to the mark, and the bar has no name for her', () => {
  const s = creature_scene(AZKON);
  game_cr_hide(s.g, s.i, 2);
  game_cr_state(s.g, s.i, ST_HIDDEN, 0);
  assert.equal(finds_action(s.g, s.lv), CHECK_FACE_MARK);
  const out = wild_line_new();
  wild_line_fill(out, s.g, s.lv, -1);
  assert.equal(out.cf, 0, 'the bar says neither her name nor her kind');
  game_cr_hide(s.g, s.i, 0);
  game_cr_state(s.g, s.i, ST_IDLE, 0);
  wild_line_fill(out, s.g, s.lv, -1);
  assert.equal(out.cf, 1, 'out of hiding she is named');
});

test('fruit in the hand with a creature on the faced tile: "Put down the fruit", as before', () => {
  const s = creature_scene(AZKON);
  game_set_carry(s.g, 1);
  assert.equal(finds_action(s.g, s.lv), CHECK_PUT_DOWN);
});

test('a creature that plays in view does not take the press from her pod: at night the foot offers to face her, Case holding a pod or empty; by day it keeps it', () => {
  const lv = field(9, 9);
  for (const held of [1, 0]) {
    const g = game_new();
    game_set_pos(g, 4, 4);
    game_set_facing(g, DIR_UP);
    lv.veilable.fill(0);
    if (held) hold_pod_put_her(g.hold, g.hold.pod_n, { ground: 0, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
    podw_put_her(game_here(g).pod, 4, 5, { ground: 0, how: 0, loika: 8, bx: 4, by: 5 });
    game_here(g).cr_hab[game_cr_add(g, cr_spec({ id: 3, x: 6, y: 3, sp: 0, st: ST_IDLE }))] = 1;
    game_light_spend(g, PART_FROM[2]);
    assert.equal(finds_action(g, lv), CHECK_KEEP);   // midday: as main, the creature that plays has the press
    game_light_spend(g, PART_FROM[PART_NIGHT] - PART_FROM[2]);
    assert.equal(finds_action(g, lv), CHECK_FACE_POD);
  }
});

test('at night a pod of the ground that is no Loika\'s (the Case empty) does not take the press from a creature that plays', () => {
  const lv = field(9, 9);
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_UP);
  lv.veilable.fill(0);
  podw_put(game_here(g).pod, 4, 7, 0, HOW_SLAB);
  game_here(g).cr_hab[game_cr_add(g, cr_spec({ id: 3, x: 6, y: 3, sp: 0, st: ST_IDLE }))] = 1;
  game_light_spend(g, PART_FROM[PART_NIGHT]);
  assert.equal(finds_action(g, lv), CHECK_KEEP);
});

test('at night or dawn her pod to face comes before an unread print beside him; by day the print keeps the press', () => {
  const world = set_build(set_files(1)).world;   // seed 1: wild Loikas keep haunts, so a print lies at (9,1) by day and by night
  for (const part of [PART_MIDDAY, PART_NIGHT]) {
    const g = game_new();
    game_set_world(g, world);
    expedition_start(g, world);
    expedition_press(g, world, ACT_CONFIRM);
    expedition_press(g, world, ACT_CONFIRM);
    for (let i = 0; i < game_here(g).cr_n; i++) night_met_add(g.night, game_here(g).cr_id[i], 1 + i);
    game_light_spend(g, PART_FROM[part]);
    world.lv[g.slot].veilable.fill(0);
    game_set_pos(g, 9, 1);
    game_set_facing(g, DIR_UP);
    assert.equal(finds_action(g, world.lv[g.slot]), CHECK_READ_PRINTS);
    podw_put_her(game_here(g).pod, 9, 2, { ground: 0, how: 0, loika: 8, bx: 9, by: 2 });
    assert.equal(finds_action(g, world.lv[g.slot]), part === PART_NIGHT ? CHECK_FACE_POD : CHECK_READ_PRINTS);
  }
});
