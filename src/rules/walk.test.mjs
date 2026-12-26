// Unit tests of the walking rule on a small made-up level: state in, changes and events out. Run: node --test src/rules/walk.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { walk_press, walk_arrive } from './walk.mjs';
import { walk_check } from '../state/edge.mjs';
import { game_new, game_set_pos, game_here, game_set_facing } from '../state/game.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, WHY_OPEN, WHY_EDGE, WHY_RIM, WHY_BLOCKED, FEAT_BUSH } from '../data/walk.mjs';
import { EV_MOVED, EV_REFUSED, MSG_NONE, MSG_BLOCK_WATER, MSG_BLOCK_THING, MSG_BLOCK_VEILED, MSG_BLOCK_WADE, MSG_BLOCK_SCREE,
  CHECK_NEEDS_TULIKO, CHECK_STILL } from '../data/codes.mjs';
import { idle_check, idle_confirm } from './idle.mjs';
import { CHECK_TEXT, MSG_TEXT } from '../ui/line-table.mjs';

// 3 x 3 tiles, kinds 0 (open) and 1 (blocks); the middle tile blocks; the top-left tile refuses a step up (a rim line on the place's edge); the left-middle tile refuses a step right.
const blocked = Uint8Array.from([0, 1, 0, 0, 0, 1]);   // kind 1 blocks; kind 5 is water (T_WATER)
export function level_small(feats) {
  const p = place_hand(3, 3);
  p.tiles.set([0, 0, 0, 0, 1, 0, 0, 0, 0]);
  p.rim[0] = 1 << DIR_UP;
  p.rim[3] = 1 << DIR_RIGHT;
  for (const f of feats || []) place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
  return level_make(p, blocked);
}

test('an open step moves the pawn, turns it and says so', () => {
  const lv = level_small();
  const g = game_new();
  game_set_pos(g, 1, 0);
  walk_press(g, lv, DIR_LEFT);
  assert.deepEqual([g.x, g.y, g.facing, g.last_why, g.moves, g.presses], [0, 0, DIR_LEFT, WHY_OPEN, 1, 1]);
  assert.equal(g.ev_count, 1);
  assert.deepEqual([g.ev_kind[0], g.ev_a[0], g.ev_b[0]], [EV_MOVED, 0, 0]);
});

test('a blocked tile stops the pawn, which still turns', () => {
  const lv = level_small();
  const g = game_new();
  game_set_pos(g, 1, 0);
  walk_press(g, lv, DIR_DOWN);
  assert.deepEqual([g.x, g.y, g.facing, g.last_why, g.moves], [1, 0, DIR_DOWN, WHY_BLOCKED, 0]);
  assert.deepEqual([g.ev_kind[0], g.ev_a[0], g.ev_b[0]], [EV_REFUSED, WHY_BLOCKED, DIR_DOWN]);
});

test('the place edge is an edge, and a rim line there is a rim', () => {
  const lv = level_small();
  assert.equal(walk_check(lv, 1, 0, DIR_UP), WHY_EDGE);
  assert.equal(walk_check(lv, 2, 2, DIR_RIGHT), WHY_EDGE);
  assert.equal(walk_check(lv, 0, 0, DIR_UP), WHY_RIM);
  assert.equal(walk_check(lv, 0, 0, DIR_LEFT), WHY_EDGE);
});

test('a rim line inside the place refuses the step across it, and only that way', () => {
  const lv = level_small();
  assert.equal(walk_check(lv, 0, 1, DIR_RIGHT), WHY_RIM);   // the tile beyond is blocked too: the rim is asked first
  assert.equal(walk_check(lv, 0, 1, DIR_DOWN), WHY_OPEN);
  assert.equal(walk_check(lv, 1, 1, DIR_LEFT), WHY_OPEN);   // from the other side the line does not refuse
});

test('a press names its refusal in the event queue, and the queue starts empty on each press', () => {
  const lv = level_small();
  const g = game_new();
  game_set_pos(g, 0, 0);
  walk_press(g, lv, DIR_UP);
  assert.equal(g.ev_count, 1);
  walk_press(g, lv, DIR_DOWN);
  assert.equal(g.ev_count, 1);
  assert.deepEqual([g.x, g.y, g.presses, g.moves], [0, 1, 2, 1]);
});

test('a direction that is no direction changes nothing', () => {
  const lv = level_small();
  const g = game_new();
  game_set_pos(g, 0, 0);
  walk_press(g, lv, 9);
  assert.deepEqual([g.x, g.y, g.presses], [0, 0, 0]);
});

test('a bush blocks the step, and says so: "In the way" when seen, the veil line when not', () => {
  const lv = level_small([{ kind: FEAT_BUSH, id: 0, x: 2, y: 0 }]);
  const g = game_new();
  game_set_pos(g, 1, 0);
  assert.equal(walk_check(lv, 1, 0, DIR_RIGHT), WHY_BLOCKED);
  walk_arrive(g, lv);   // the whole 3 x 3 is within the walk flood, so the bush is seen
  walk_press(g, lv, DIR_RIGHT);
  assert.equal(g.msg_kind, MSG_BLOCK_THING);
  const g2 = game_new();
  game_set_pos(g2, 1, 0);
  game_here(g2).seen.fill(0);
  lv.veilable.fill(1);
  walk_press(g2, lv, DIR_RIGHT);   // a step is refused before any lift: the bush stands under the veil
  assert.equal(g2.msg_kind, MSG_BLOCK_VEILED);
});

// A level with mud (19), scree (20) and an earth bank (21) in the top row, all of which block until a partner crosses them (the reference's T_BLOCK holds them).
function level_soft() {
  const p = place_hand(3, 3);
  p.tiles[0] = 19; p.tiles[1] = 20; p.tiles[2] = 21;
  const block = new Uint8Array(22);
  block[19] = 1; block[20] = 1; block[21] = 1;
  const lv = level_make(p, block);
  lv.veilable.fill(0);
  return lv;
}

test('mud and scree refuse the step with what they need, not as steep rock', () => {
  const lv = level_soft();
  const g = game_new();
  game_set_pos(g, 0, 1);
  walk_press(g, lv, DIR_UP);
  assert.equal(g.msg_kind, MSG_BLOCK_WADE);
  game_set_pos(g, 1, 1);
  walk_press(g, lv, DIR_UP);
  assert.equal(g.msg_kind, MSG_BLOCK_SCREE);
  assert.equal(MSG_TEXT[MSG_BLOCK_SCREE], 'Loose scree · a Tuliko could take you over');
  assert.equal(MSG_TEXT[MSG_BLOCK_WADE], 'Shallow water · a Tuliko could take you over');
});

test('the check button in front of mud or scree says what is lacking and the press only says why', () => {
  const lv = level_soft();
  const g = game_new();
  game_set_pos(g, 1, 1);
  game_set_facing(g, DIR_UP);
  assert.equal(idle_check(g, null, lv, 1, 0), CHECK_NEEDS_TULIKO);
  assert.equal(CHECK_TEXT[CHECK_NEEDS_TULIKO], 'Needs a Tuliko');
  assert.equal(idle_confirm(g, lv, CHECK_NEEDS_TULIKO), 1);
  assert.equal(g.msg_kind, MSG_BLOCK_SCREE);
  assert.deepEqual([g.x, g.y], [1, 1]);
});

test('a rim line across scree is no wall: without a Tuliko the box says scree, and the button is not Keep still', () => {
  const lv = level_soft();
  lv.grid.rim[4] = 1 << DIR_UP;
  const g = game_new();
  game_set_pos(g, 1, 1);
  game_set_facing(g, DIR_UP);
  assert.notEqual(idle_check(g, null, lv, 1, 0), CHECK_STILL);
  walk_press(g, lv, DIR_UP);
  assert.equal(MSG_TEXT[g.msg_kind], 'Loose scree · a Tuliko could take you over');
});

test('a refusal by water says water; an open step clears the message', () => {
  const lv = level_small();
  lv.grid.tiles[1] = 5;
  const g = game_new();
  game_set_pos(g, 0, 0);
  walk_press(g, lv, DIR_RIGHT);
  assert.equal(g.msg_kind, MSG_BLOCK_WATER);
  walk_press(g, lv, DIR_DOWN);
  assert.equal(g.msg_kind, MSG_NONE);
});

test('each step he takes, and coming into the place, tread the tile he stands on; a refused step treads none', () => {
  const lv = level_small();
  const g = game_new();
  game_set_pos(g, 1, 0);
  walk_arrive(g, lv);
  assert.equal(game_here(g).trod[0], 1 << 1, 'the way in');
  walk_press(g, lv, DIR_LEFT);
  assert.equal(game_here(g).trod[0], (1 << 1) | 1, 'one step left');
  walk_press(g, lv, DIR_UP);   // the rim line at the top left tile refuses it
  assert.deepEqual([game_here(g).trod[0], game_here(g).trod[1]], [(1 << 1) | 1, 0], 'a refused step has no tile');
});
