// Unit tests of her page's rules (step 11a): where a cell lies from the flag, a Loika met and written, which Loika her page names, and the facts the page says. Run: node --test src/rules/her.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { her_from, her_met, her_record_new, her_fill } from './her.mjs';
import { her_screen } from './her-screen.mjs';
import { HER_FROM_FLAG, HER_FROM_NORTH, HER_FROM_EAST, HER_FROM_SOUTH, HER_FROM_WEST, HER_STATE_NONE, HER_STATE_FED, HER_STATE_CASE, HER_POD_NONE, HER_POD_CASE, HER_POD_HOME } from '../data/her.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { game_new } from '../state/game.mjs';

const START = 5 * MAP_W + 5;

test('a cell lies at the flag or the way of the longer distance (east or west on a tie)', () => {
  assert.equal(her_from(START, START), HER_FROM_FLAG);
  assert.equal(her_from(START, START - MAP_W), HER_FROM_NORTH);
  assert.equal(her_from(START, START + MAP_W), HER_FROM_SOUTH);
  assert.equal(her_from(START, START + 2), HER_FROM_EAST);
  assert.equal(her_from(START, START - 2), HER_FROM_WEST);
  assert.equal(her_from(START, START + MAP_W + 1), HER_FROM_EAST);
  assert.equal(her_from(START, START - MAP_W - 1), HER_FROM_WEST);
  assert.equal(her_from(START, START + 2 * MAP_W + 1), HER_FROM_SOUTH);
});

test('meeting a Loika writes the expedition, the world turn, the cell and where from the flag', () => {
  const g = game_new();
  g.start_cell = START;
  g.cell = START + 3;
  g.exp_n = 2;
  g.days = 4;
  her_met(g, 9);
  assert.equal(g.her.day[9], 2);
  assert.equal(g.her.turn[9], 5);
  assert.equal(g.her.cell[9], START + 3);
  assert.equal(g.her.from[9], HER_FROM_EAST);
  assert.equal(g.her.day[8], 0);
});

test('her page fills the facts of her meeting and her place among those met', () => {
  const g = game_new();
  g.start_cell = START;
  g.cell = START;
  g.exp_n = 1;
  g.night.met_n = 2;
  g.night.met_id[0] = 4;
  g.night.met_id[1] = 9;
  her_met(g, 9);
  const out = her_record_new();
  her_fill(out, g, 9);
  assert.equal(out.id, 9);
  assert.equal(out.n, 2);
  assert.equal(out.at, 2);
  assert.equal(out.met, 1);
  assert.equal(out.day, 1);
  assert.equal(out.from, HER_FROM_FLAG);
  assert.equal(out.pod, HER_POD_NONE);
  assert.equal(out.state, HER_STATE_NONE);
});

test('a Loika never written has no meeting on her page', () => {
  const g = game_new();
  g.night.met_n = 1;
  g.night.met_id[0] = 3;
  const out = her_record_new();
  her_fill(out, g, 3);
  assert.equal(out.met, 0);
});

test('fed today shows, a pod in the Case shows the Case, gone home shows her crate', () => {
  const g = game_new();
  g.night.met_n = 1;
  g.night.met_id[0] = 6;
  g.night.fed[6] = 1;
  const out = her_record_new();
  her_fill(out, g, 6);
  assert.equal(out.state, HER_STATE_FED);
  g.hold.pod_n = 1;
  g.hold.pod_loika[0] = 6;
  her_fill(out, g, 6);
  assert.equal(out.pod, HER_POD_CASE);
  assert.equal(out.state, HER_STATE_CASE);
  g.hold.pod_n = 0;
  g.night.home[6] = 1;
  her_fill(out, g, 6);
  assert.equal(out.pod, HER_POD_HOME);
  assert.equal(out.state, HER_STATE_NONE);
});

test('the screen names no one when no one is in sight', () => {
  const g = game_new();
  assert.equal(her_screen(g), -1);
});
