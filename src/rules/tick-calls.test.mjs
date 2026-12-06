// The place's tick calls, played through press_action: under the fog bank the cups emptied three actions ago fill again (patchTick :3366), and a warm stone near him has its ring seen (:3389).
// Run: node --test src/rules/tick-calls.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { press_action } from './press.mjs';
import { ACT_UP } from '../data/codes.mjs';
import { DIR_UP } from '../data/walk.mjs';
import { game_new, game_here, game_set_pos, game_set_facing, game_seen_lift } from '../state/game.mjs';
import { piece_warm_add, piece_set_full, piece_set_at } from '../state/pieces.mjs';
import { weather_bank_set } from '../state/weather.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { FEAT_STONE, FEAT_CUP } from '../data/pieces.mjs';

function field(feats) {
  const p = place_hand(9, 9);
  for (const f of feats) {
    const s = place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
    if (f.full !== undefined) p.fit[0].feat_full[s] = Number(f.full);
  }
  const g = game_new();
  g.slot = 5;
  game_set_pos(g, 4, 6);
  game_set_facing(g, DIR_UP);
  return { g, lv: level_make(p, Uint8Array.from([0, 1])) };
}

test('a step under the fog bank fills the cup emptied four actions ago, not the one emptied two ago', () => {
  const { g, lv } = field([{ kind: FEAT_CUP, id: 0, x: 3, y: 3, full: false }, { kind: FEAT_CUP, id: 1, x: 5, y: 3, full: false }]);
  weather_bank_set(g.weather, { x: 5.5, y: 0.5, dx: 0, dy: 0, at: 0 });   // cell 5, standing still
  g.acts = 10;
  const p = game_here(g).piece;
  piece_set_full(p, 0, 0); piece_set_at(p, 0, 7);    // the step is action 11: 11 - 7 = 4 actions ago
  piece_set_full(p, 1, 0); piece_set_at(p, 1, 9);    // 11 - 9 = 2
  press_action(g, lv, ACT_UP);
  assert.equal(g.acts, 11);
  assert.equal(p.full[0], 1, 'the old cup is full');
  assert.equal(p.full[1], 0, 'the new one is not');
});

test('out of the bank the same step fills nothing', () => {
  const { g, lv } = field([{ kind: FEAT_CUP, id: 0, x: 3, y: 3, full: false }]);
  weather_bank_set(g.weather, { x: 50, y: 50, dx: 0, dy: 0, at: 0 });
  g.acts = 10;
  const p = game_here(g).piece;
  piece_set_full(p, 0, 0); piece_set_at(p, 0, 1);
  press_action(g, lv, ACT_UP);
  assert.equal(p.full[0], 0);
});

test('a step ends with the ring of a warm stone two tiles away seen this turn; one five tiles away is not', () => {
  const { g, lv } = field([{ kind: FEAT_STONE, id: 0, x: 4, y: 3 }, { kind: FEAT_STONE, id: 1, x: 4, y: 0 }]);
  const p = game_here(g).piece;
  g.trip.turn = 4;
  piece_warm_add(p, 0);
  piece_warm_add(p, 1);
  game_seen_lift(g, 4, 3);
  game_seen_lift(g, 4, 0);
  press_action(g, lv, ACT_UP);   // he stands at (4, 5): the near stone is 2 away, the far one 5
  assert.equal(g.y, 5);
  assert.deepEqual([p.wseen[0], p.wseen[1]], [4, -1]);
});
