// The menu's pad and words: up and down go round the rows, ✓ answers the chosen row, the sealed screen has its own rows, New world asks twice, End
// expedition is dimmed away from where it can be sent, and the box says each row's words. Run: node --test src/ui/menu.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_UP, ACT_DOWN } from '../data/codes.mjs';
import {
  ROW_NEXT, ROW_PROBE, ROW_CASE, ROW_RIDING, ROW_LOG, ROW_HER, ROW_WAIT, MENU_WAIT_NONE,
} from '../data/end.mjs';
import { BAR_H } from '../data/walk.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { game_new, game_set_phase } from '../state/game.mjs';
import { night_met_add } from '../state/night.mjs';
import {
  menu_build, menu_open, menu_close, menu_is_open, menu_key, menu_back, menu_her, menu_ok, menu_show, menu_hide,
  menu_far, menu_wait_set, menu_row_at, menu_sel_set,
} from './menu.mjs';
import { screens_fixture, said_since } from './screens-fixture.mjs';

const log = screens_fixture();
const pixels = new Uint8Array(450 * 600);
menu_build({ pixels: () => pixels });
const icon = { width: 1, height: 1, pixels: new Uint8Array(1), flip: 0 };
const icons = new Proxy({}, { get: () => icon });

// The rows from the first one down, read by moving the choice and asking what ✓ would answer.
function rows_now() {
  const rows = [];
  for (let i = 0; i < 12; i++) {
    const row = menu_key(0, true);
    if (rows.length > 0 && row === rows[0]) break;
    rows.push(row);
    menu_key(ACT_DOWN, false);
  }
  return rows;
}

test('the choice goes round: up from the first row is the last, down from the last is the first', () => {
  menu_open(game_new(), 0, -1, MENU_WAIT_NONE);
  const rows = rows_now();
  assert.equal(menu_key(ACT_UP, false), -1, 'moving answers no row');
  assert.equal(menu_key(0, true), rows[rows.length - 1]);
  menu_key(ACT_DOWN, false);
  assert.equal(menu_key(0, true), rows[0]);
});

test('the sealed screen offers Next expedition, the Probe, the Case, Riding while no mibi is held and the Log', () => {
  const game = game_new();
  menu_open(game, 1, -1, MENU_WAIT_NONE);
  assert.deepEqual(rows_now(), [ROW_NEXT, ROW_PROBE, ROW_CASE, ROW_RIDING, ROW_LOG]);
  game.dock.mibi_n = 1;
  menu_open(game, 1, -1, MENU_WAIT_NONE);
  assert.deepEqual(rows_now(), [ROW_NEXT, ROW_PROBE, ROW_CASE, ROW_LOG]);
});

test('a Loika met in sight puts her page under the Log, and the menu remembers whose', () => {
  const game = game_new();
  night_met_add(game.night, 3, 2);
  menu_open(game, 0, 3, MENU_WAIT_NONE);
  assert.notEqual(rows_now()[0], ROW_HER);
  assert.ok(rows_now().includes(ROW_HER));
  assert.equal(menu_her(), 3);
});

test('the menu closes, comes back as it was left, and hides', () => {
  menu_open(game_new(), 0, -1, MENU_WAIT_NONE);
  assert.equal(menu_is_open(), 1);
  menu_close();
  assert.equal(menu_is_open(), 0);
  menu_back();
  assert.equal(menu_is_open(), 1);
  menu_hide();
});

test('the box says its rows in the field and large on the sealed screen', () => {
  const game = game_new();
  game_set_phase(game, PHASE_PLACE);
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  let from = log.length;
  menu_show(true, icons);
  assert.ok(said_since(log, from).some((words) => words.includes('Probe')));
  menu_open(game, 1, -1, MENU_WAIT_NONE);
  from = log.length;
  menu_show(false, icons);
  assert.ok(said_since(log, from).some((words) => words.includes('Log')));
});

test('the Wait row says the part of day the wait runs to; ✓ on it says the same; docked it is dimmed', () => {
  const game = game_new();
  game_set_phase(game, PHASE_PLACE);
  menu_open(game, 0, -1, 2);
  while (menu_key(0, true) !== ROW_WAIT) menu_key(ACT_DOWN, false);
  assert.equal(menu_ok(), 'Wait · until midday');
  let from = log.length;
  menu_show(true, icons);
  assert.ok(said_since(log, from).join(' ').includes('until midday'));
  assert.equal(menu_far(ROW_WAIT), 0);
  game.dock.seated = 1;
  menu_open(game, 0, -1, 1);
  assert.equal(menu_far(ROW_WAIT), 1);
  menu_wait_set(3);
  from = log.length;
  menu_show(true, icons);
  assert.ok(said_since(log, from).join(' ').includes('until afternoon'));
});

test('a tap lands on the row as drawn, the whole width of the box; the margins and outside the box hit nothing', () => {
  menu_open(game_new(), 0, -1, MENU_WAIT_NONE);
  menu_show(0, icons);
  const rows = rows_now();
  const top = BAR_H + 8 + 10;   // the first row's top
  let x0 = 0;
  while (menu_row_at(x0, top) < 0) x0 += 1;   // the box's left edge
  assert.equal(menu_row_at(x0 - 1, top), -1, 'left of the box');
  for (let i = 0; i < rows.length; i++) {
    assert.equal(menu_row_at(x0, top + i * 44), i, 'first pixel of row ' + i);
    assert.equal(menu_row_at(x0 + 5, top + i * 44 + 43), i, 'last pixel of row ' + i);
  }
  assert.equal(menu_row_at(x0, top + rows.length * 44), -1, 'below the last row');
  assert.equal(menu_row_at(x0, top - 1), -1, 'the top margin');
  menu_sel_set(2);
  assert.equal(menu_key(0, true), rows[2], 'the ring is on the tapped row and ✓ answers it');
  menu_close();
  assert.equal(menu_row_at(x0, top), -1, 'no box while the menu is shut');
});
