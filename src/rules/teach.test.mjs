// Unit tests of the fruit teaching line: when it is due. Run: node --test src/rules/teach.test.mjs
// The line is the reference's loikaTeach :989: a named Loika in sight with ease below gone, the first walk, no fruit in hand, `teach:eats` not spent; no pod in the Case (:905-909).
import test from 'node:test';
import assert from 'node:assert/strict';
import { teach_fruit_due, teach_take_due } from './teach.mjs';
import { status_is_teach } from './status.mjs';
import { MSG_TEXT } from '../ui/line-table.mjs';
import { piece_set_ch, piece_set_ws } from '../state/pieces.mjs';
import { MSG_NONE, MSG_TEACH_STONE, MSG_TEACH_WARM, MSG_TEACH_STRIKE } from '../data/codes.mjs';
import { FEAT_STONE, FEAT_MARK } from '../data/pieces.mjs';
import { MAT_E } from '../data/hold.mjs';
import { hold_set_mat } from '../state/hold.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { game_new, game_set_pos, game_set_facing, game_here, game_set_carry } from '../state/game.mjs';
import { night_met_add } from '../state/night.mjs';
import { dock_known_add, dock_mibi_add } from '../state/dock.mjs';
import { once_spend } from '../state/once.mjs';
import { ONCE_TEACH_EATS, ONCE_FRUIT } from '../data/once.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_RIGHT, DIR_LEFT, DIR_DOWN } from '../data/walk.mjs';
import { game_cr_token } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself

function setup() {
  const g = game_new();
  g.phase = PHASE_PLACE;
  g.slot = 0;
  game_set_pos(g, 10, 10);
  game_set_facing(g, DIR_RIGHT);
  game_cr_token(g, 0, cr_spec({ id: 1, x: 12, y: 10, face: 0 }));
  night_met_add(g.night, 1, 1);
  return g;
}

test('due on a first walk for a named Loika in sight, nothing in the hand and the flag not spent', () => {
  assert.equal(teach_fruit_due(setup(), 1), 1);
});

test('due whether or not the Station has identified her kind: that is not what the line asks', () => {
  const g = setup();
  dock_known_add(g.dock, LOIKA_KIND);
  assert.equal(teach_fruit_due(g, 1), 1);
});

test('not due once the flag is spent, and no other flag spends it', () => {
  const g = setup();
  once_spend(g.once, ONCE_FRUIT);
  assert.equal(teach_fruit_due(g, 1), 1, 'the fruit sign is another flag');
  once_spend(g.once, ONCE_TEACH_EATS);
  assert.equal(teach_fruit_due(g, 1), 0);
});

test('not due once a pod is home: a mibi, or a pod the Station gave back', () => {
  const mibi = setup();
  dock_mibi_add(mibi.dock, 5, LOIKA_KIND);
  assert.equal(teach_fruit_due(mibi, 1), 0);
  const back = setup();
  back.dock.ret_seen = 1;
  assert.equal(teach_fruit_due(back, 1), 0);
  const waiting = setup();
  waiting.dock.pend_n = 1;
  assert.equal(teach_fruit_due(waiting, 1), 0);
});

test('not due with no Loika named in sight, fruit in the hand or a pod in the Case', () => {
  assert.equal(teach_fruit_due(setup(), -1), 0);
  const g = setup();
  game_set_carry(g, 1);
  assert.equal(teach_fruit_due(g, 1), 0);
  const p = setup();
  p.hold.pod_n = 1;
  assert.equal(teach_fruit_due(p, 1), 0);
});

test('not due on the reach view, where he stands in no place', () => {
  const g = setup();
  g.slot = -1;
  assert.equal(teach_fruit_due(g, -1), 0);
});

test('not due once she has bolted', () => {
  const g = setup();
  game_here(g).cr_ease[0] = 3;
  assert.equal(teach_fruit_due(g, 1), 0);
});

// A place of 9 x 9 with a stone holding a storm charge at (3, 3) and an unread strike mark at (6, 3), no veil; he stands at (1, 3).
function take_field(veiled) {
  const p = place_hand(9, 9);
  const stone = place_hand_piece(p, 0, FEAT_STONE, 0, 3, 3);
  p.fit[0].feat_ch[stone] = 2;
  const mark = place_hand_piece(p, 0, FEAT_MARK, 0, 6, 3);
  p.fit[0].feat_age[mark] = 4;
  const g = game_new();
  g.slot = 5;
  g.x = 1;
  g.y = 3;
  g.trip.turn = 3;
  const lv = level_make(p, Uint8Array.from([0, 1]));
  if (!veiled) lv.veilable.fill(0);
  return { g, lv };
}

test('the first walk teaches the charged stone on the screen, and the nearer strike mark once it is the nearer', () => {
  const { g, lv } = take_field(false);
  assert.equal(teach_take_due(g, lv), MSG_TEACH_STONE);
  g.x = 5;
  assert.equal(teach_take_due(g, lv), MSG_TEACH_STRIKE);
});

test('the box names the thing he faces: the stone in front, though a mark underfoot is nearer', () => {
  const { g, lv } = take_field(false);
  lv.feat_x[1] = 4;   // the mark on his own tile
  g.x = 4;
  game_set_facing(g, DIR_LEFT);   // the stone at (3, 3) in front
  assert.equal(teach_take_due(g, lv), MSG_TEACH_STONE);
  game_set_facing(g, DIR_RIGHT);   // nothing in front: the nearest on the screen, as before (the stone; his own tile's mark is none)
  assert.equal(teach_take_due(g, lv), MSG_TEACH_STONE);
});

test('the box names the mark he faces, though a stone is as near', () => {
  const { g, lv } = take_field(false);
  lv.feat_x[0] = 5;
  lv.feat_y[0] = 4;   // the stone at (5, 4)
  g.x = 5;
  g.y = 3;
  game_set_facing(g, DIR_RIGHT);   // the mark at (6, 3) in front
  assert.equal(teach_take_due(g, lv), MSG_TEACH_STRIKE);
  game_set_facing(g, DIR_DOWN);   // down: the stone in front
  assert.equal(teach_take_due(g, lv), MSG_TEACH_STONE);
});

test('a stone that is only warm says so: the same line with "A warm stone"', () => {
  const { g, lv } = take_field(false);
  const here = game_here(g).piece;
  piece_set_ch(here, 0, 0);
  piece_set_ws(here, 0, g.trip.turn);   // lifted by the sun this turn, no storm charge
  assert.equal(teach_take_due(g, lv), MSG_TEACH_WARM);
  assert.equal(status_is_teach({ msg_kind: MSG_TEACH_WARM }), 1);
  assert.equal(MSG_TEXT[MSG_TEACH_WARM], 'A warm stone · its Energy builds things at home');
});

test('no line for a stone or a mark under the veil, nor once a pod is home, nor with Energy in the hold', () => {
  const veiled = take_field(true);
  assert.equal(teach_take_due(veiled.g, veiled.lv), MSG_NONE);
  const { g, lv } = take_field(false);
  hold_set_mat(g.hold, MAT_E, 1);
  assert.equal(teach_take_due(g, lv), MSG_TEACH_STRIKE);
  g.dock.mibi_n = 1;
  assert.equal(teach_take_due(g, lv), MSG_NONE);
});
