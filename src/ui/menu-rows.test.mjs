// The rows of the menu over the field by phase: the Map, the Probe, the Case and the Log, her page (when a Loika is in sight), her
// partner, End expedition and Wait; the start map has no Map row (it is the whole land already).
// Run: node --test src/ui/menu-rows.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_DOWN } from '../data/codes.mjs';
import {
  ROW_END, ROW_CASE, ROW_LOG, ROW_PROBE, ROW_HER, ROW_MAP, ROW_WAIT, ROW_STAY,
  MENU_WAIT_NONE, MENU_WAIT_PLAIN,
} from '../data/end.mjs';
import { PHASE_START, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { game_new, game_set_phase } from '../state/game.mjs';
import { menu_open, menu_key, menu_row_words, menu_ok, row_parts } from './menu.mjs';
import { game_set_cell } from '../state/game.mjs';

// The rows the menu opens with, top to bottom, read through the pad: ✓ on a row answers its code, down moves to the next.
function rows_of(phase, her = -1, wait = MENU_WAIT_NONE) {
  const game = game_new();
  game_set_phase(game, phase);
  menu_open(game, 0, her, wait);
  const rows = [];
  for (let i = 0; i < 8; i++) {
    const row = menu_key(0, true);
    if (rows.length > 0 && row === rows[0]) break;
    rows.push(row);
    menu_key(ACT_DOWN, false);
  }
  return rows;
}

test('in a place: the Map, the Probe, the Case, the Log, then End expedition', () => {
  assert.deepEqual(rows_of(PHASE_PLACE), [ROW_MAP, ROW_PROBE, ROW_CASE, ROW_LOG, ROW_END]);
});

test('on the reach view the rows keep the same places', () => {
  assert.deepEqual(rows_of(PHASE_MAP), [ROW_MAP, ROW_PROBE, ROW_CASE, ROW_LOG, ROW_END]);
});

test('on the start map there is no Map row, and End expedition is the last row', () => {
  assert.deepEqual(rows_of(PHASE_START), [ROW_PROBE, ROW_CASE, ROW_LOG, ROW_END]);
});

test('in a place the Wait row stands right after End expedition, the same whether it is plain or runs to a part of day', () => {
  assert.deepEqual(rows_of(PHASE_PLACE, -1, MENU_WAIT_PLAIN), [ROW_MAP, ROW_PROBE, ROW_CASE, ROW_LOG, ROW_END, ROW_WAIT]);
  assert.deepEqual(rows_of(PHASE_PLACE, 0, 2), [ROW_MAP, ROW_PROBE, ROW_CASE, ROW_LOG, ROW_HER, ROW_END, ROW_WAIT]);
});

test('her page and her partner stand under the Log; the partner row says stay at his heel and come while she waits', () => {
  assert.deepEqual(rows_of(PHASE_PLACE, 0).slice(3), [ROW_LOG, ROW_HER, ROW_END]);
  const game = game_new();
  game_set_phase(game, PHASE_PLACE);
  menu_open(game, 0, -1, MENU_WAIT_NONE, 1);
  assert.ok(menu_row_words(ROW_STAY).endsWith(' \u00b7 stay here'));
  menu_open(game, 0, -1, MENU_WAIT_NONE, 3);
  assert.ok(menu_row_words(ROW_STAY).endsWith(' \u00b7 come'));
  assert.equal(menu_key(0, true), ROW_MAP);   // the ring starts on the Map
});

test('End expedition away from the start is greyed and says on its row where he must stand; its check button stays plain', () => {
  const game = game_new();
  game_set_phase(game, PHASE_PLACE);
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  assert.equal(menu_row_words(ROW_END), 'End expedition');   // at the start: plain
  game_set_cell(game, game.start_cell + 1);
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  assert.equal(menu_row_words(ROW_END), 'End expedition \u00b7 only at the start or a lit outpost');
  for (let i = 0; i < 4; i++) menu_key(ACT_DOWN, false);   // End is the fifth row
  assert.equal(menu_ok(), 'End expedition');   // the check button's words never carry the reason
});

test('the greyed End expedition keeps its reason on its own line, so it never wraps into the row beneath', () => {
  const game = game_new();
  game_set_phase(game, PHASE_PLACE);
  game_set_cell(game, game.start_cell + 1);
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  assert.deepEqual(row_parts(ROW_END), ['End expedition', 'only at the start or a lit outpost']);
  assert.deepEqual(row_parts(ROW_LOG), [menu_row_words(ROW_LOG)]);
});
