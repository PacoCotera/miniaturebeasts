// The rows of the menu over the field by phase: the Map, the Probe, the Case and the Log, her page (when a Loika is in sight), her
// partner, End expedition and Wait; the start map has no Map row (it is the whole land already).
// Run: node --test src/ui/menu-rows.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_DOWN } from '../data/codes.mjs';
import { ROW_END, ROW_CASE, ROW_LOG, ROW_PROBE, ROW_HER, ROW_MAP, ROW_WAIT, ROW_STAY, ROW_FIND, MENU_WAIT_NONE } from '../data/end.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { PHASE_START, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { game_new, game_set_phase } from '../state/game.mjs';
import { menu_open, menu_key, menu_row_words, menu_ok, row_parts } from './menu.mjs';
import { game_set_cell } from '../state/game.mjs';
import { MAT_D } from '../data/hold.mjs';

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

// The rows of the menu as it opens, read through the pad.
function rows_read(game, n) {
  const rows = [];
  for (let i = 0; i < n; i++) { rows.push(menu_key(0, true)); menu_key(ACT_DOWN, false); }
  return rows;
}

test('the Find a kind row stands under the Probe once he knows a kind: in the field, and on the start map with 3 Data carried', () => {
  const game = game_new();
  dock_known_add(game.dock, 19);
  game_set_phase(game, PHASE_START);
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  assert.deepEqual(rows_read(game, 4), [ROW_PROBE, ROW_CASE, ROW_LOG, ROW_END]);   // he carries none (an ending sealed the hold): no row
  game.hold.mat[MAT_D] = 2;
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  assert.ok(!rows_read(game, 4).includes(ROW_FIND));
  game.hold.mat[MAT_D] = 3;
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  assert.deepEqual(rows_read(game, 5), [ROW_PROBE, ROW_FIND, ROW_CASE, ROW_LOG, ROW_END]);
  assert.equal(menu_row_words(ROW_FIND), 'Find a kind \u00b7 3 Data');
  assert.deepEqual(row_parts(ROW_FIND), ['Find a kind \u00b7', '3 Data']);   // breaks at the dot, never between 3 and Data
  game.hold.mat[MAT_D] = 0;
  game_set_phase(game, PHASE_PLACE);
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  assert.deepEqual(rows_read(game, 6), [ROW_MAP, ROW_PROBE, ROW_FIND, ROW_CASE, ROW_LOG, ROW_END]);   // in the field, with no Data too
  game_set_phase(game, PHASE_MAP);
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  assert.ok(rows_read(game, 6).includes(ROW_FIND));
});

test('in the field with her page, her partner and the Wait row the menu holds nine rows, Find a kind among them', () => {
  const game = game_new();
  dock_known_add(game.dock, 19);
  game_set_phase(game, PHASE_PLACE);
  menu_open(game, 0, 0, 1, 1);
  assert.deepEqual(rows_read(game, 9), [ROW_MAP, ROW_PROBE, ROW_FIND, ROW_CASE, ROW_LOG, ROW_HER, ROW_STAY, ROW_END, ROW_WAIT]);
});

test('in a place the Wait row stands right after End expedition, the same whether it is plain or runs to a part of day', () => {
  assert.deepEqual(rows_of(PHASE_PLACE, -1, 1), [ROW_MAP, ROW_PROBE, ROW_CASE, ROW_LOG, ROW_END, ROW_WAIT]);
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
  assert.equal(menu_row_words(ROW_END), 'End expedition \u00b7 only at the start');
  for (let i = 0; i < 4; i++) menu_key(ACT_DOWN, false);   // End is the fifth row
  assert.equal(menu_ok(), 'End expedition');   // the check button's words never carry the reason
});

test('the greyed End expedition keeps its reason on its own line, so it never wraps into the row beneath', () => {
  const game = game_new();
  game_set_phase(game, PHASE_PLACE);
  game_set_cell(game, game.start_cell + 1);
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  assert.deepEqual(row_parts(ROW_END), ['End expedition', 'only at the start']);
  assert.deepEqual(row_parts(ROW_LOG), [menu_row_words(ROW_LOG)]);
});
