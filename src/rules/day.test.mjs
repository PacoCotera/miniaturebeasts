// Unit tests of the day: the parts, the light level, the costs of an act, dusk and night, the night passing, and the notes of the message box. Run: node --test src/rules/day.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { day_to_next, day_level, day_spend } from './day.mjs';
import { press_action } from './press.mjs';
import { game_new, game_set_pos, game_set_facing, game_here } from '../state/game.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import {
  DAY_LIGHT, PART_DAWN, PART_MORNING, PART_MIDDAY, PART_AFTERNOON, PART_DUSK, PART_NIGHT, LEVEL_CLEAR, LEVEL_NIGHT, LEVEL_DUSK, COST_STEP,
  CALL_R_NIGHT,
} from '../data/day.mjs';
import {
  ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM, EV_PART, EV_DAY_TURNED, MSG_NONE, MSG_NOTHING_MOVING, MSG_CALL_FRUIT, MSG_TOOK_FRUIT,
  MSG_DUSK, MSG_NIGHT, MSG_NEW_DAY, MSG_TURN_FRUIT, MSG_TURN_QUIET,
} from '../data/codes.mjs';
import { DIR_UP, WHY_BLOCKED, FEAT_BUSH } from '../data/walk.mjs';
import { day_part } from '../state/night.mjs';
import { once_has } from '../state/once.mjs';
import { ONCE_FRUIT } from '../data/once.mjs';

const blocked = Uint8Array.from([0, 1]);
function field(w, h, walls, feats) {
  const p = place_hand(w, h);
  for (const [x, y] of walls || []) p.tiles[y * w + x] = 1;
  for (const f of feats || []) place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
  return level_make(p, blocked);
}
const events = (g) => Array.from(g.ev_kind.subarray(0, g.ev_count));
const light = (g, n) => { for (let i = 0; i < n; i++) day_spend(g, { feat_n: 0 }, 1); };

test('the six parts start where the reference\'s DAY table puts them', () => {
  assert.equal(day_part(0), PART_DAWN);
  assert.equal(day_part(49), PART_DAWN);
  assert.equal(day_part(50), PART_MORNING);
  assert.equal(day_part(199), PART_MORNING);
  assert.equal(day_part(200), PART_MIDDAY);
  assert.equal(day_part(350), PART_AFTERNOON);
  assert.equal(day_part(499), PART_AFTERNOON);
  assert.equal(day_part(500), PART_DUSK);
  assert.equal(day_part(550), PART_NIGHT);
  assert.equal(day_part(599), PART_NIGHT);
});

test('how far the next change is: the night before it starts, the dawn after', () => {
  assert.equal(day_to_next(0), 550);
  assert.equal(day_to_next(500), 50);
  assert.equal(day_to_next(549), 1);
  assert.equal(day_to_next(550), 50);
  assert.equal(day_to_next(599), 1);
});

test('the clock gives night and dusk their levels, and the first half of the dawn dusk\'s', () => {
  assert.equal(day_level(0), LEVEL_DUSK);
  assert.equal(day_level(24), LEVEL_DUSK);
  assert.equal(day_level(25), LEVEL_CLEAR);
  assert.equal(day_level(300), LEVEL_CLEAR);
  assert.equal(day_level(499), LEVEL_CLEAR);
  assert.equal(day_level(500), LEVEL_DUSK);
  assert.equal(day_level(549), LEVEL_DUSK);
  assert.equal(day_level(550), LEVEL_NIGHT);
});

test('a step, the Call and a take cost one light each; a refused step costs none', () => {
  const lv = field(9, 9, [[5, 4]], [{ kind: FEAT_BUSH, id: 0, x: 4, y: 3 }]);
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_UP);
  press_action(g, lv, ACT_RIGHT);        // the wall at (5, 4)
  assert.equal(g.last_why, WHY_BLOCKED);
  assert.equal(g.spent, 0);
  press_action(g, lv, ACT_UP);           // the bush at (4, 3) blocks too
  assert.equal(g.spent, 0);
  press_action(g, lv, ACT_CALL);
  assert.equal(g.spent, 1);
  press_action(g, lv, ACT_CONFIRM);      // a pick
  assert.equal(g.spent, 2);
  press_action(g, lv, ACT_CONFIRM);      // nothing to take now
  assert.equal(g.spent, 2);
  press_action(g, lv, ACT_DOWN);
  assert.equal(g.spent, 2 + COST_STEP);
});

test('crossing into dusk says so once, with the light to the night; so does the night', () => {
  const lv = field(5, 5);
  const g = game_new();
  game_set_pos(g, 2, 2);
  light(g, 498);
  press_action(g, lv, ACT_RIGHT);
  assert.equal(g.spent, 499);
  assert.equal(g.msg_kind, MSG_NONE);
  press_action(g, lv, ACT_LEFT);
  assert.equal(g.spent, 500);
  assert.equal(g.msg_kind, MSG_DUSK);
  assert.equal(g.msg_a, 50);
  assert.ok(events(g).includes(EV_PART));
  press_action(g, lv, ACT_RIGHT);
  assert.equal(g.msg_kind, MSG_NONE);
  light(g, 548 - g.spent);
  press_action(g, lv, ACT_LEFT);
  assert.equal(g.spent, 550 - 1);
  press_action(g, lv, ACT_LEFT);
  assert.equal(g.spent, 550);
  assert.equal(g.msg_kind, MSG_NIGHT);
  assert.equal(g.msg_a, 50);
});

test('a note of the day outranks the Call\'s report, which waits and is said at the next press', () => {
  const lv = field(9, 9, [], [{ kind: FEAT_BUSH, id: 0, x: 6, y: 4 }]);
  const g = game_new();
  game_set_pos(g, 4, 4);
  light(g, 499);
  press_action(g, lv, ACT_CALL);
  assert.equal(g.msg_kind, MSG_DUSK);
  press_action(g, lv, ACT_UP);
  assert.equal(g.msg_kind, MSG_CALL_FRUIT);
  press_action(g, lv, ACT_DOWN);
  assert.equal(g.msg_kind, MSG_NONE);
});

test('a check on nothing is a wait (Keep still), a press that says what waits', () => {
  const lv = field(9, 9, [], [{ kind: FEAT_BUSH, id: 0, x: 6, y: 4 }]);
  const g = game_new();
  game_set_pos(g, 4, 4);
  light(g, 499);
  press_action(g, lv, ACT_CALL);
  const presses = g.presses;
  press_action(g, lv, ACT_CONFIRM);
  assert.equal(g.presses, presses + 1);
  assert.equal(g.msg_kind, MSG_CALL_FRUIT);   // the Call's report that waited behind the dusk line
  press_action(g, lv, ACT_UP);
  assert.equal(g.msg_kind, MSG_NOTHING_MOVING);   // this wait made no note, so it said so at the lowest priority; the Call's report stood over it and it waited
});

test('the fruit line is said once ever; a louder note keeps it unspent', () => {
  const lv = field(9, 9, [], [{ kind: FEAT_BUSH, id: 0, x: 4, y: 3 }, { kind: FEAT_BUSH, id: 1, x: 4, y: 6 }]);
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_UP);
  press_action(g, lv, ACT_CALL);
  light(g, 498);
  press_action(g, lv, ACT_CONFIRM);       // the pick at the 500th light: dusk is louder than the fruit line
  assert.equal(g.msg_kind, MSG_DUSK);
  assert.equal(once_has(g.once, ONCE_FRUIT), 0);
  press_action(g, lv, ACT_UP);            // a held Call report comes first, then nothing more
  press_action(g, lv, ACT_DOWN);
  press_action(g, lv, ACT_DOWN);
  press_action(g, lv, ACT_DOWN);
  assert.equal(game_here(g).bare[0], 1);
  assert.equal(g.carry, 1);
});

test('the 600th light ends the day: a new day at dawn, every picked bush bears again, and the turn says so', () => {
  const lv = field(9, 9, [], [{ kind: FEAT_BUSH, id: 0, x: 4, y: 3 }]);
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_UP);
  press_action(g, lv, ACT_CALL);
  press_action(g, lv, ACT_CONFIRM);
  assert.equal(game_here(g).bare[0], 1);
  assert.equal(g.carry, 1);
  assert.equal(g.msg_kind, MSG_TOOK_FRUIT);
  light(g, DAY_LIGHT - 1 - g.spent);
  press_action(g, lv, ACT_DOWN);
  assert.equal(g.spent, 0);
  assert.equal(g.days, 1);
  assert.equal(game_here(g).bare[0], 0);
  assert.equal(g.carry, 1);              // what is in the hand stays
  assert.equal(g.msg_kind, MSG_NEW_DAY);
  assert.equal(g.msg_a, PART_DAWN);
  assert.ok(events(g).includes(EV_DAY_TURNED));
  press_action(g, lv, ACT_UP);           // the turn's line waited
  assert.equal(g.msg_kind, MSG_TURN_FRUIT);
  assert.equal(g.msg_a, 1);
  assert.equal(FEAT_BUSH, lv.feat_kind[0]);
});

test('a day with nothing picked turns quietly', () => {
  const lv = field(5, 5);
  const g = game_new();
  game_set_pos(g, 2, 2);
  light(g, DAY_LIGHT - 1);
  press_action(g, lv, ACT_RIGHT);
  assert.equal(g.msg_kind, MSG_NEW_DAY);
  press_action(g, lv, ACT_LEFT);
  assert.equal(g.msg_kind, MSG_TURN_QUIET);
});

test('at night a Call reaches four tiles, not seven', () => {
  const lv = field(30, 30);
  const day = game_new();
  const night = game_new();
  game_set_pos(day, 15, 15);
  game_set_pos(night, 15, 15);
  light(night, 560);
  press_action(day, lv, ACT_CALL);
  press_action(night, lv, ACT_CALL);
  const count = (g) => game_here(g).seen.reduce((n, row) => n + row.toString(2).split('1').length - 1, 0);
  assert.ok(count(night) < count(day));
  assert.equal(game_here(night).seen[15 - CALL_R_NIGHT - 1] & (1 << 15), 0);
  assert.notEqual(game_here(night).seen[15 - CALL_R_NIGHT] & (1 << 15), 0);
});
