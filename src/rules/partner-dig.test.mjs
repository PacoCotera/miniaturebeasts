// Unit tests of the Rupar's spade (rules/partner-dig.mjs): the check button at the foot and on the lip of a bank within her reach, the
// press that digs three times and opens the way, a stop before the third, told to stay, another kind, a way dug already.
// Run: node --test src/rules/partner-dig.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { partner_dig_check, partner_dig_press, partner_dig_back } from './partner-dig.mjs';
import { partner_pick, partner_arrive, partner_stay } from './partner.mjs';
import { idle_check } from './idle.mjs';
import { scene_of } from './wild-scene.test.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { dock_mibi_add, dock_mibi_set, dock_carry_add } from '../state/dock.mjs';
import { game_set_pos, game_set_facing, game_set_phase, game_here } from '../state/game.mjs';
import { dug_at } from '../state/dug.mjs';
import { partner_heel, partner_away } from '../state/partner-lights.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_UP, DIR_DOWN } from '../data/walk.mjs';
import { DUG_WAY } from '../data/dug.mjs';
import { FACE_ROWS } from '../data/round.mjs';
import { SP_RUPAR, SP_UNTUVA } from '../data/species.mjs';
import { CHECK_NONE, CHECK_DIG_UP, CHECK_DIG_DOWN, MSG_DIG_LINE, EV_DIG_HELP, EV_DIG_FROM } from '../data/codes.mjs';
import { CHECK_TEXT, MSG_COMPOSE } from '../ui/line-table.mjs';

const NOW = 5000;
const LIP = 3;
const FOOT = LIP + FACE_ROWS + 1;
const LEFT = 6;   // the cut's left column of a face of 8 from column 4 (the first window of 6 whole faces)
const says = { born: 0, grow_at: NOW - 1, since: 0, vigour: 0, bonded: 0, name: new Uint8Array(16), name_at: 0 };

// A place with a wall of 8 whole faces from column 4 and a Rupar (or `kind`) at his heel; him at (x, y).
function scene(kind, x, y, vigour = 0) {
  const p = place_hand(24, 14);
  p.clear.fill(1);
  for (let col = 0; col < p.width; col++) for (let row = 0; row <= LIP; row++) p.raised[row * p.width + col] = 1;
  for (let col = 4; col < 12; col++) for (let row = 1; row <= FACE_ROWS; row++) p.steep[(LIP + row) * p.width + col] = 1;
  const s = scene_of(p);
  dock_mibi_add(s.g.dock, 1, kind, 0);
  dock_mibi_set(s.g.dock, 0, { ...says, vigour });
  dock_carry_add(s.g.dock, 1);
  partner_pick(s.g, NOW);
  game_set_phase(s.g, PHASE_PLACE);
  game_set_pos(s.g, x, y);
  partner_arrive(s.g, x, y + 1);
  return s;
}

test('at the foot facing up, in reach, the button offers a way up; on the lip facing down, a way down; out of reach, none', () => {
  const s = scene(SP_RUPAR, LEFT, FOOT);
  game_set_facing(s.g, DIR_UP);
  assert.equal(partner_dig_check(s.g, s.lv), CHECK_DIG_UP);
  assert.equal(idle_check(s.g, null, s.lv, LEFT, FOOT - 1), CHECK_DIG_UP, 'idle_check asks it');
  assert.equal(CHECK_TEXT[CHECK_DIG_UP], 'Earth bank · dig a way up');
  game_set_facing(s.g, DIR_DOWN);
  assert.equal(partner_dig_check(s.g, s.lv), CHECK_NONE, 'on the foot row, only up');
  game_set_pos(s.g, LEFT + 1, LIP);
  assert.equal(partner_dig_check(s.g, s.lv), CHECK_DIG_DOWN);
  assert.equal(CHECK_TEXT[CHECK_DIG_DOWN], 'Earth bank · dig a way down');
  game_set_facing(s.g, DIR_UP);
  assert.equal(partner_dig_check(s.g, s.lv), CHECK_NONE, 'on the lip row, only down');
  game_set_pos(s.g, LEFT + 1 + 3, FOOT);
  game_set_facing(s.g, DIR_UP);
  assert.equal(partner_dig_check(s.g, s.lv), CHECK_DIG_UP, 'full vigour: three tiles from the nearer column');
  game_set_pos(s.g, LEFT + 1 + 4, FOOT);
  assert.equal(partner_dig_check(s.g, s.lv), CHECK_NONE, 'four is out of reach');
});

test('at the lowest vigour her reach is two tiles', () => {
  const s = scene(SP_RUPAR, LEFT - 2, FOOT, 50);
  game_set_facing(s.g, DIR_UP);
  assert.equal(partner_dig_check(s.g, s.lv), CHECK_DIG_UP);
  game_set_pos(s.g, LEFT - 3, FOOT);
  assert.equal(partner_dig_check(s.g, s.lv), CHECK_NONE);
});

test('the press digs three times, opens the way with its last line and the event, and she waits at the foot until his next step', () => {
  const s = scene(SP_RUPAR, LEFT, FOOT);
  game_set_facing(s.g, DIR_UP);
  const spent = s.g.spent;
  const was = [game_here(s.g).pt_x, game_here(s.g).pt_y];
  partner_dig_press(s.g, s.lv, null);
  assert.equal(s.g.spent - spent, 3, 'three actions');
  assert.ok(dug_at(s.g.dug, DUG_WAY, s.g.cell, LEFT, LIP) >= 0, 'the way is open');
  const place = game_here(s.g);
  assert.deepEqual([place.pt_x, place.pt_y, partner_away(s.g), partner_heel(s.g)], [LEFT + 1, FOOT, 1, 0]);
  const lines = [];
  for (let k = 0; k < s.g.note_n; k++) {
    if (s.g.note_kind[k] === MSG_DIG_LINE) lines.push(MSG_COMPOSE[MSG_DIG_LINE]({ msg_a: s.g.note_a[k], msg_b: s.g.note_b[k] }));
  }
  assert.deepEqual(lines, ['there is a way up now'], 'one note: the last of the four, the page paces the others with the digs');
  assert.equal(s.g.ev_kind[s.g.ev_count - 1], EV_DIG_HELP);
  const from = s.g.ev_count - 2;
  assert.deepEqual([s.g.ev_kind[from], s.g.ev_a[from], s.g.ev_b[from]], [EV_DIG_FROM, ...was], 'the tile she left');
  assert.equal(partner_dig_check(s.g, s.lv), CHECK_NONE, 'a way dug is not offered again');
  partner_dig_back(s.g);
  assert.equal(partner_heel(s.g), 1);
});

test('from the lip she digs a way down, standing on the lip', () => {
  const s = scene(SP_RUPAR, LEFT, LIP);
  game_set_facing(s.g, DIR_DOWN);
  partner_dig_press(s.g, s.lv, null);
  const place = game_here(s.g);
  assert.deepEqual([place.pt_x, place.pt_y], [LEFT + 1, LIP], 'not on his own tile');
  assert.ok(dug_at(s.g.dug, DUG_WAY, s.g.cell, LEFT, LIP) >= 0);
});

test('told to stay, or another kind, she does not help', () => {
  const s = scene(SP_RUPAR, LEFT, FOOT);
  game_set_facing(s.g, DIR_UP);
  partner_stay(s.g);
  assert.equal(partner_dig_check(s.g, s.lv), CHECK_NONE);
  const other = scene(SP_UNTUVA, LEFT, FOOT);
  game_set_facing(other.g, DIR_UP);
  assert.equal(partner_dig_check(other.g, other.lv), CHECK_NONE);
});
