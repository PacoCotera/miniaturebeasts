// The menu's pad and words: up and down go round the rows, ✓ answers the chosen row, the sealed screen has its own rows, New world asks twice, End
// expedition is dimmed away from where it can be sent, and the box says each row's words. Run: node --test src/ui/menu.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_UP, ACT_DOWN } from '../data/codes.mjs';
import {
  ROW_NEXT, ROW_PROBE, ROW_CASE, ROW_RIDING, ROW_LOG, ROW_WORLD, ROW_HER, ROW_WAIT, MENU_WAIT_NONE, MENU_WAIT_PLAIN,
} from '../data/end.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { WORD_NEW_WORLD, WORD_NEW_WORLD_KEEP, WORD_WAIT_ONE } from '../data/end-words.mjs';
import { game_new, game_set_phase } from '../state/game.mjs';
import { night_met_add } from '../state/night.mjs';
import {
  menu_build, menu_open, menu_close, menu_is_open, menu_key, menu_back, menu_her, menu_arm, menu_armed, menu_ok, menu_show, menu_hide,
  menu_far, menu_wait_set,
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

test('the sealed screen offers Next expedition, the Probe, the Case, Riding while no mibi is held, the Log and New world', () => {
  const game = game_new();
  menu_open(game, 1, -1, MENU_WAIT_NONE);
  assert.deepEqual(rows_now(), [ROW_NEXT, ROW_PROBE, ROW_CASE, ROW_RIDING, ROW_LOG, ROW_WORLD]);
  game.dock.mibi_n = 1;
  menu_open(game, 1, -1, MENU_WAIT_NONE);
  assert.deepEqual(rows_now(), [ROW_NEXT, ROW_PROBE, ROW_CASE, ROW_LOG, ROW_WORLD]);
});

test('a Loika met in sight puts her page first, and the menu remembers whose', () => {
  const game = game_new();
  night_met_add(game.night, 3, 2);
  menu_open(game, 0, 3, MENU_WAIT_NONE);
  assert.equal(rows_now()[0], ROW_HER);
  assert.equal(menu_her(), 3);
});

test('New world asks twice: its words change once armed, and the arm is the caller’s to clear', () => {
  menu_open(game_new(), 1, -1, MENU_WAIT_NONE);
  while (menu_key(0, true) !== ROW_WORLD) menu_key(ACT_DOWN, false);
  assert.equal(menu_ok(), WORD_NEW_WORLD);
  assert.equal(menu_armed(), 0);
  menu_arm(1);
  assert.equal(menu_ok(), WORD_NEW_WORLD_KEEP);
  menu_open(game_new(), 1, -1, MENU_WAIT_NONE);
  assert.equal(menu_armed(), 0, 'a menu opened again is not armed');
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
  assert.ok(said_since(log, from).some((words) => words.includes('New world')));
});

test('the Wait row says "Wait", or the part of day a rest at camp runs to; ✓ on it says one action; docked it is dimmed', () => {
  const game = game_new();
  game_set_phase(game, PHASE_PLACE);
  menu_open(game, 0, -1, MENU_WAIT_PLAIN);
  while (menu_key(0, true) !== ROW_WAIT) menu_key(ACT_DOWN, false);
  assert.equal(menu_ok(), WORD_WAIT_ONE);
  let from = log.length;
  menu_show(true, icons);
  assert.ok(said_since(log, from).includes('Wait'));
  menu_open(game, 0, -1, 2);
  from = log.length;
  menu_show(true, icons);
  assert.ok(said_since(log, from).join(' ').includes('until midday'));
  assert.equal(menu_far(ROW_WAIT), 0);
  game.dock.seated = 1;
  menu_open(game, 0, -1, MENU_WAIT_PLAIN);
  assert.equal(menu_far(ROW_WAIT), 1);
  menu_wait_set(3);
  from = log.length;
  menu_show(true, icons);
  assert.ok(said_since(log, from).join(' ').includes('until afternoon'));
});
