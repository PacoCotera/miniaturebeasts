// The partner's four strings (the editor's final words, bus db9e7c) where they are said: the first place's sign, the menu's row, the check
// button beside her, and the top bar while she waits. Run: node --test src/ui/partner-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_DOWN, CHECK_COME, MSG_SIGN_PARTNER } from '../data/codes.mjs';
import { ROW_STAY, ROW_HER, MENU_WAIT_NONE } from '../data/end.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { game_new, game_set_phase } from '../state/game.mjs';
import { dock_mibi_add } from '../state/dock.mjs';
import { status_new } from '../rules/status.mjs';
import { menu_open, menu_key, menu_row_words, menu_ok } from './menu.mjs';
import { lines_check, lines_message } from './lines.mjs';

function game_with_tita() {
  const game = game_new();
  dock_mibi_add(game.dock, 1, 0, 0);
  [...'Tita'].forEach((letter, k) => { game.dock.mibi_name[k] = letter.charCodeAt(0); });
  game.partner = 0;
  game_set_phase(game, PHASE_PLACE);
  return game;
}

test('her row is "<name> · stay here", right after her page, and ✓ on it says the same words', () => {
  const game = game_with_tita();
  menu_open(game, 0, 2, MENU_WAIT_NONE, 1);
  for (let i = 0; i < 5; i++) menu_key(ACT_DOWN, false);   // the Map, the Probe, Find a kind (he knows a kind), the Case, the Log come first
  assert.equal(menu_key(0, true), ROW_HER);
  menu_key(ACT_DOWN, false);
  assert.equal(menu_key(0, true), ROW_STAY);
  assert.equal(menu_row_words(ROW_STAY), 'Tita \u00b7 stay here');
  assert.equal(menu_ok(), 'Tita \u00b7 stay here');
});

test('no row for her when she is not at his heel', () => {
  const game = game_with_tita();
  menu_open(game, 0, -1, MENU_WAIT_NONE, 0);
  for (let i = 0; i < 6; i++) {
    assert.notEqual(menu_key(0, true), ROW_STAY);
    menu_key(ACT_DOWN, false);
  }
});

test('beside her the check button says "<name>, come" with a comma, and the first place says "<name> walks at your heel"', () => {
  const st = status_new();
  st.pt_name = 'Tita';
  st.check = CHECK_COME;
  assert.equal(lines_check(st), 'Tita, come');
  st.msg_kind = MSG_SIGN_PARTNER;
  assert.equal(lines_message(st, 'meadow'), 'Tita walks at your heel');
});
