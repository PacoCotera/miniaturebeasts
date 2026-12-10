// The rows of the menu over the field by phase: in a place her page (when a Loika is in sight), the Map, End expedition, the Probe, the
// Case and the Log; on the reach view the Map stands after End expedition, where the reference has "Full map", so End expedition keeps
// its press and the Probe, the Case and the Log are one row down; the start map has no Map row (it is the whole land already).
// Run: node --test src/ui/menu-rows.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_DOWN } from '../data/codes.mjs';
import { ROW_END, ROW_CASE, ROW_LOG, ROW_PROBE, ROW_HER, ROW_MAP, ROW_WAIT, MENU_WAIT_NONE, MENU_WAIT_PLAIN } from '../data/end.mjs';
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

test('in a place: the Map, End expedition, the Probe, the Case and the Log', () => {
  assert.deepEqual(rows_of(PHASE_PLACE), [ROW_MAP, ROW_END, ROW_PROBE, ROW_CASE, ROW_LOG]);
});

test('on the reach view: End expedition keeps its place, the Map follows it, the Probe, the Case and the Log are one row down', () => {
  assert.deepEqual(rows_of(PHASE_MAP), [ROW_END, ROW_MAP, ROW_PROBE, ROW_CASE, ROW_LOG]);
});

test('on the start map there is no Map row', () => {
  assert.deepEqual(rows_of(PHASE_START), [ROW_END, ROW_PROBE, ROW_CASE, ROW_LOG]);
});

test('in a place the Wait row stands right after End expedition, the same whether it is plain or runs to a part of day', () => {
  assert.deepEqual(rows_of(PHASE_PLACE, -1, MENU_WAIT_PLAIN), [ROW_MAP, ROW_END, ROW_WAIT, ROW_PROBE, ROW_CASE, ROW_LOG]);
  assert.deepEqual(rows_of(PHASE_PLACE, 0, 2), [ROW_HER, ROW_MAP, ROW_END, ROW_WAIT, ROW_PROBE, ROW_CASE, ROW_LOG]);
});

test('her page stays the first row where a Loika is in sight, in a place and on the reach view', () => {
  assert.deepEqual(rows_of(PHASE_PLACE, 0).slice(0, 2), [ROW_HER, ROW_MAP]);
  assert.deepEqual(rows_of(PHASE_MAP, 0).slice(0, 2), [ROW_HER, ROW_END]);
});

test('End expedition away from the start is greyed and says on its row where he must stand; its check button stays plain', () => {
  const game = game_new();
  game_set_phase(game, PHASE_PLACE);
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  assert.equal(menu_row_words(ROW_END), 'End expedition');   // at the start: plain
  game_set_cell(game, game.start_cell + 1);
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  assert.equal(menu_row_words(ROW_END), 'End expedition \u00b7 only at the start or a lit outpost');
  menu_key(ACT_DOWN, false);   // the Map row is first, End second
  assert.equal(menu_ok(), 'End expedition');   // the check button's words never carry the reason
});

test('the greyed End expedition keeps its name on one line and its reason on the next, so the reason never wraps into the row beneath', () => {
  const game = game_new();
  game_set_phase(game, PHASE_PLACE);
  game_set_cell(game, game.start_cell + 1);
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  assert.deepEqual(row_parts(ROW_END), ['End expedition', 'only at the start or a lit outpost']);
  assert.deepEqual(row_parts(ROW_LOG), [menu_row_words(ROW_LOG)]);
});
