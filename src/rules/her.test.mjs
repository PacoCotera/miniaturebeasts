// Unit tests of her page's rules (step 11a): where a cell lies from the flag, a Loika met and written, which Loika her page names, and the facts the page says. Run: node --test src/rules/her.test.mjs
import test from 'node:test';
import { night_met_add } from '../state/night.mjs';
import { EARNED_FED, EARNED_SETTLED } from '../data/night.mjs';
import assert from 'node:assert/strict';
import { her_met, her_record_new, her_fill, her_kind_fill, her_can_find } from './her.mjs';
import { her_pages, her_pages_new } from '../state/her-list.mjs';
import { her_screen } from './her-screen.mjs';
import { book_from } from '../state/book.mjs';
import { FROM_FLAG, FROM_NORTH, FROM_EAST, FROM_SOUTH, FROM_WEST } from '../data/log.mjs';
import { HER_STATE_NONE, HER_STATE_FED, HER_STATE_CASE, HER_STATE_HOME, HER_POD_NONE, HER_POD_CASE, HER_POD_HOME } from '../data/her.mjs';
import { MAP_W, MAP_CELLS, PHASE_START, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { game_new, game_set_phase } from '../state/game.mjs';
import { her_seen_put } from '../state/her.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { WORD_HER_HOW } from '../data/her.mjs';
import { night_rec_set } from '../state/night.mjs';
import { hold_sample_put } from '../state/hold.mjs';
import { HER_HABIT_HELD } from '../data/her.mjs';
import { HAB_SLEEP, HAB_CALM, HAB_SAMPLE, GOT_COAT, GOT_PLACE, REC_NOTED, REC_KEPT } from '../data/habit.mjs';

const START = 5 * MAP_W + 5;
const WOOD = 3;
const realm = { land: new Uint8Array(MAP_CELLS).fill(1) };   // every place a pond edge, but the one a Loika is met in
realm.land[START + 3] = WOOD;

test('a cell lies at the flag or the way of the longer distance (east or west on a tie)', () => {
  assert.equal(book_from(START, START), FROM_FLAG);
  assert.equal(book_from(START, START - MAP_W), FROM_NORTH);
  assert.equal(book_from(START, START + MAP_W), FROM_SOUTH);
  assert.equal(book_from(START, START + 2), FROM_EAST);
  assert.equal(book_from(START, START - 2), FROM_WEST);
  assert.equal(book_from(START, START + MAP_W + 1), FROM_EAST);
  assert.equal(book_from(START, START - MAP_W - 1), FROM_WEST);
  assert.equal(book_from(START, START + 2 * MAP_W + 1), FROM_SOUTH);
});

test('meeting a Loika writes the expedition, the world turn, the land of the place and where from the flag', () => {
  const g = game_new();
  g.start_cell = START;
  g.cell = START + 3;
  g.exp_n = 2;
  g.days = 4;
  her_met(g, realm, 9);
  assert.equal(g.her.day[9], 2);
  assert.equal(g.her.turn[9], 5);
  assert.equal(g.her.land[9], WOOD);
  assert.equal(g.her.from[9], FROM_EAST);
  assert.equal(g.her.day[8], 0);
});

test('her page fills the facts of her meeting and her place among those met', () => {
  const g = game_new();
  g.start_cell = START;
  g.cell = START;
  g.exp_n = 1;
  night_met_add(g.night, 4, 1);
  night_met_add(g.night, 9, 2);
  night_met_add(g.night, 12, 3);   // met, not listed: not counted
  g.night.earned[4] = EARNED_FED;
  g.night.earned[9] = EARNED_SETTLED;
  her_met(g, realm, 9);
  const out = her_record_new();
  her_fill(out, g, realm, 9);
  assert.equal(out.id, 9);
  assert.equal(out.met_count, 2);
  assert.equal(out.at, 2);
  assert.equal(out.met, 1);
  assert.equal(out.day, 1);
  assert.equal(out.from, FROM_FLAG);
  assert.equal(out.pod, HER_POD_NONE);
  assert.equal(out.state, HER_STATE_NONE);
});

test('her page fills where she was last seen: the place\'s land, the T the page says, and whether it was today', () => {
  const g = game_new();
  g.night.met_n = 1;
  g.night.met_id[0] = 5;
  g.days = 6;
  const out = her_record_new();
  her_fill(out, g, realm, 5);
  assert.equal(out.seen, 0, 'never seen');
  her_seen_put(g.her, 5, START + 3, 6, 5 * 256 + 7);
  her_fill(out, g, realm, 5);
  assert.deepEqual([out.seen, out.seen_today, out.seen_turn, out.seen_land], [1, 1, 7, WOOD]);
  g.days = 8;
  her_fill(out, g, realm, 5);
  assert.deepEqual([out.seen, out.seen_today, out.seen_turn, out.seen_land], [1, 0, 7, WOOD]);
});

test('her page offers "Find her" once she has been seen, on an expedition', () => {
  const g = game_new();
  g.night.met_n = 1;
  g.night.met_id[0] = 5;
  const out = her_record_new();
  game_set_phase(g, PHASE_PLACE);
  her_fill(out, g, realm, 5);
  assert.equal(out.find, 0, 'never seen');
  her_seen_put(g.her, 5, START + 3, 6, 5 * 256 + 7);
  her_fill(out, g, realm, 5);
  assert.equal(out.find, 1);
  game_set_phase(g, PHASE_MAP);
  assert.equal(her_can_find(g, 5), 1, 'on the reach view too');
  game_set_phase(g, PHASE_START);
  assert.equal(her_can_find(g, 5), 0, 'there is no map between expeditions');
});

test('a Loika never written has no meeting on her page', () => {
  const g = game_new();
  g.night.met_n = 1;
  g.night.met_id[0] = 3;
  const out = her_record_new();
  her_fill(out, g, realm, 3);
  assert.equal(out.met, 0);
});

test('fed today shows, a pod in the Case shows the Case, gone home shows her crate', () => {
  const g = game_new();
  night_met_add(g.night, 6, 3);   // a named Loika
  g.night.fed[6] = 1;
  const out = her_record_new();
  her_fill(out, g, realm, 6);
  assert.equal(out.state, HER_STATE_FED);
  g.hold.pod_n = 1;
  g.hold.pod_loika[0] = 6;
  her_fill(out, g, realm, 6);
  assert.equal(out.pod, HER_POD_CASE);
  assert.equal(out.state, HER_STATE_CASE);
  g.hold.pod_n = 0;
  g.night.home[6] = 3;
  her_fill(out, g, realm, 6);
  assert.equal(out.pod, HER_POD_HOME);
  assert.equal(out.state, HER_STATE_HOME);
  assert.equal(out.home_day, 3);
});

test('a named Tuikis settled today is on the fed list but her page does not say fed; a fed Loika still does', () => {
  const g = game_new();
  night_met_add(g.night, 7, 256 + 3);   // a named Tuikis
  night_met_add(g.night, 6, 3);         // a named Loika
  g.night.fed[7] = 1;
  g.night.fed[6] = 1;
  const out = her_record_new();
  her_fill(out, g, realm, 7);
  assert.equal(out.state, HER_STATE_NONE);
  her_fill(out, g, realm, 6);
  assert.equal(out.state, HER_STATE_FED);
});

test("her page's habits: her record of each habit with a range noted, and whether her keepsake is still in the Case", () => {
  const g = game_new();
  const out = her_record_new();
  her_fill(out, g, realm, 6);
  assert.deepEqual(Array.from(out.habit), [0, 0, 0, 0], 'a plain sight has none');
  night_rec_set(g.night, 6, HAB_SLEEP, REC_NOTED | GOT_COAT | GOT_PLACE);
  her_fill(out, g, realm, 6);
  assert.equal(out.habit[HAB_SLEEP], REC_NOTED | GOT_COAT | GOT_PLACE);
  night_rec_set(g.night, 6, HAB_SLEEP, REC_NOTED | GOT_COAT | REC_KEPT);
  her_fill(out, g, realm, 6);
  assert.equal(out.habit[HAB_SLEEP] & HER_HABIT_HELD, 0, 'given and gone home');
  hold_sample_put(g.hold, HAB_SAMPLE[HAB_SLEEP], 6, 77);
  her_fill(out, g, realm, 6);
  assert.equal(out.habit[HAB_SLEEP], REC_NOTED | GOT_COAT | GOT_PLACE | REC_KEPT | HER_HABIT_HELD, 'still in the Case');
  night_rec_set(g.night, 6, HAB_CALM, REC_NOTED);
  her_fill(out, g, realm, 6);
  assert.equal(out.habit[HAB_CALM], REC_NOTED);
  her_fill(out, g, realm, 7);
  assert.deepEqual(Array.from(out.habit), [0, 0, 0, 0], 'another Loika has none');
});

test('the screen names no one when no one is in sight', () => {
  const g = game_new();
  assert.equal(her_screen(g), -1);
});

test('her record names her kind for the line under where she keeps from the first meeting, known at the Station or not', () => {
  const g = game_new();
  g.start_cell = START;
  g.cell = START;
  g.exp_n = 1;
  const UNTUVA = 2;
  night_met_add(g.night, 9, (UNTUVA << 8) | 1);
  her_met(g, realm, 9);
  const out = her_record_new();
  her_fill(out, g, realm, 9);
  assert.equal(out.how, UNTUVA);
  dock_known_add(g.dock, UNTUVA);
  her_fill(out, g, realm, 9);
  assert.equal(out.how, UNTUVA);
  assert.ok(WORD_HER_HOW.has(out.how));
  assert.equal(WORD_HER_HOW.has(0), true);   // the Loika's and the Rupar's have words since the editor worded them true to the code
  assert.equal(WORD_HER_HOW.has(7), true);
});

test('her pages list the named ones he fed, settled, followed, watched, saw at her bed or who went home; the rest are counted by kind', () => {
  const g = game_new();
  const SP = (sp, k) => (sp << 8) + k;
  const ids = [10, 11, 12, 13, 14, 15, 16, 17];
  ids.forEach((id, k) => night_met_add(g.night, id, SP(id < 15 ? 1 : 2, k + 1)));   // 10 to 14 Tuikis, 15 to 17 Untuva
  g.night.earned[10] = EARNED_FED;
  night_rec_set(g.night, 11, HAB_SLEEP, REC_NOTED);
  g.her.bed_seen[12] = 1;
  g.night.home[13] = 2;
  g.night.earned[15] = EARNED_SETTLED;
  const pages = her_pages(g, her_pages_new());
  assert.deepEqual(pages.ids, [10, 11, 12, 13, 15]);
  assert.deepEqual(pages.kinds.map((kind) => [kind.sp, kind.count]), [[1, 1], [2, 2]]);
  g.her.land[14] = 2;
  g.her.land[16] = 2;
  g.her.land[17] = 3;
  assert.deepEqual(her_pages(g, her_pages_new()).kinds.map((kind) => kind.land), [2, 2]);
  const out = her_record_new();
  her_fill(out, g, realm, 11);
  assert.deepEqual([out.met_count, out.at, out.pages], [5, 2, 7]);
  her_fill(out, g, realm, 14);
  assert.deepEqual([out.met_count, out.at], [5, 0], 'a page of one not listed is no number of the list');
  her_kind_fill(out, g, 2);
  assert.deepEqual([out.is_kind, out.kind_sp, out.kind_n, out.kind_land, out.kind_at, out.kind_of], [1, 2, 2, 2, 2, 2]);
});
