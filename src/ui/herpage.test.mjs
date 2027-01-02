// Her page: the pad turns to the other Loikas met, round, and the page says her name, her place in the order met, where she keeps and where her
// pod is. Run: node --test src/ui/herpage.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SP_LOIKA, SP_UNTUVA, SP_TUIKIS, SP_RUPAR, SP_WICKLE } from '../data/species.mjs';
import { WORD_HER_KIND_TUIKIS } from '../data/ease-words.mjs';
import { ACT_LEFT, ACT_RIGHT, ACT_UP } from '../data/codes.mjs';
import { HER_POD_BED, HER_POD_NONE, HER_HABIT_HELD, WORD_HER_HOW } from '../data/her.mjs';
import {
  WORD_HER_KEEPS, WORD_HER_COUNT, WORD_HER_HABIT, WORD_HER_SAMPLE, WORD_HER_SAMPLE_JOIN, WORD_HER_IN_CASE, WORD_HER_ROOMS,
} from '../data/her-words.mjs';
import { HAB_SLEEP, HAB_CALM, HAB_SHAKE, HAB_SWAY, HAB_SAMPLE, REC_NOTED, REC_KEPT, HAB_ROW_UNTUVA } from '../data/habit.mjs';
import { WORD_HER_HAUNT } from '../data/prints-words.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { game_new } from '../state/game.mjs';
import { night_met_add, night_has_page, night_has_her_page, night_earned_add } from '../state/night.mjs';
import { EARNED_FED } from '../data/night.mjs';
import { her_record_new, her_kind_fill } from '../rules/her.mjs';
import { WORD_SPECIES_PLURAL } from '../data/species-words.mjs';
import { WORD_FIND_HER } from '../data/map-words.mjs';
import {
  herpage_build, herpage_open, herpage_close, herpage_is_open, herpage_id, herpage_key, herpage_kind, herpage_show,
} from './herpage.mjs';
import { screens_fixture, said_since, hud_pieces, page_art } from './screens-fixture.mjs';

const log = screens_fixture();
herpage_build(page_art, hud_pieces);

// A game that has met the Loikas with these realm ids, in this order, named by the numbers 1, 2, 3, and fed each by hand: all are listed.
function game_met(ids) {
  const game = game_new();
  ids.forEach((id, k) => night_met_add(game.night, id, k + 1));
  ids.forEach((id) => night_earned_add(game.night, id, EARNED_FED));
  return game;
}

test('her page opens on the Loika it is given and closes', () => {
  herpage_open(5);
  assert.equal(herpage_is_open(), 1);
  assert.equal(herpage_id(), 5);
  herpage_close();
  assert.equal(herpage_is_open(), 0);
});

test('◀ and ▶ turn to the Loika met before and after, round, and the other keys do not turn it', () => {
  const game = game_met([4, 7, 9]);
  herpage_open(7);
  assert.equal(herpage_key(game, ACT_RIGHT), 1);
  assert.equal(herpage_id(), 9);
  assert.equal(herpage_key(game, ACT_RIGHT), 1);
  assert.equal(herpage_id(), 4, 'after the last, the first');
  assert.equal(herpage_key(game, ACT_LEFT), 1);
  assert.equal(herpage_id(), 9, 'before the first, the last');
  assert.equal(herpage_key(game, ACT_UP), 0);
});

// A Tuikis is named by her kind's number shifted up a byte (data/loika-names.mjs), the first of the kind 1.
const tuikis = (k) => (SP_TUIKIS << 8) + k;

test('a kind that has named ones not listed is a page after the listed ones; ◀ ▶ turn round through both', () => {
  const game = game_met([4, 7]);
  [10, 11, 12].forEach((id, k) => night_met_add(game.night, id, tuikis(k + 1)));   // three Tuikis met and never fed: counted
  herpage_open(4);
  assert.equal(herpage_kind(), -1);
  assert.equal(herpage_key(game, ACT_RIGHT), 1);
  assert.equal(herpage_id(), 7);
  assert.equal(herpage_key(game, ACT_RIGHT), 1);
  assert.equal(herpage_kind(), SP_TUIKIS, 'after the last listed one, the kind');
  assert.equal(herpage_key(game, ACT_RIGHT), 1);
  assert.equal(herpage_kind(), -1);
  assert.equal(herpage_id(), 4, 'round to the first');
  assert.equal(herpage_key(game, ACT_LEFT), 1);
  assert.equal(herpage_kind(), SP_TUIKIS, 'before the first, the last: the kind');
  assert.equal(herpage_key(game, ACT_LEFT), 1);
  assert.equal(herpage_id(), 7);
});

test('a kind page says the kind, how many are counted and where, and its count of the kinds; it has no Find her', () => {
  const game = game_met([4]);
  [10, 11].forEach((id, k) => { night_met_add(game.night, id, tuikis(k + 1)); game.her.land[id] = 2; });
  const rec = her_record_new();
  her_kind_fill(rec, game, SP_TUIKIS);
  herpage_open(4);
  herpage_key(game, ACT_RIGHT);
  const from = log.length;
  herpage_show(rec, 0);
  const said = said_since(log, from);
  assert.ok(said.includes(WORD_SPECIES_PLURAL[SP_TUIKIS]));
  assert.ok(said.some((words) => words.includes('2 seen') && words.includes('the rock field')), said.join('|'));
  assert.ok(said.includes('kind 1 of 1'));
  assert.equal(said.includes(WORD_FIND_HER), false);
});

test('a page opened on one who is not listed turns to the first listed page (▶) or the last page (◀)', () => {
  const game = game_met([4, 7]);
  night_met_add(game.night, 9, 3);   // met, not fed: not listed
  herpage_open(9);
  assert.equal(herpage_key(game, ACT_RIGHT), 1);
  assert.equal(herpage_id(), 4);
  herpage_open(9);
  assert.equal(herpage_key(game, ACT_LEFT), 1);
  assert.equal(herpage_kind(), SP_LOIKA, 'the last page is her kind, the Loika');
});

test('with only one Loika met there is nowhere to turn', () => {
  const game = game_met([4]);
  herpage_open(4);
  assert.equal(herpage_key(game, ACT_RIGHT), 0);
  assert.equal(herpage_key(game, ACT_LEFT), 0);
});

test('the page says her name, which of those met she is, and where she keeps', () => {
  const rec = her_record_new();
  rec.id = 4;
  rec.name_no = 2;
  rec.met_count = 3;
  rec.at = 2;
  rec.keep_n = 1;
  rec.keep_haunt[0] = 1;
  rec.keep_parts[0] = 0b11;   // the first two parts of the day
  rec.pod = HER_POD_BED;
  const from = log.length;
  herpage_show(rec, 1);
  const said = said_since(log, from);
  assert.ok(said.includes(loika_name_of(2)));
  assert.ok(said.includes(2 + WORD_HER_COUNT + 3));
  assert.ok(said.includes(WORD_HER_KEEPS));
  assert.ok(said.some((words) => words.includes('dawn, morning')), 'the parts she keeps there, in the day’s order');
});

test("the page says the habits she was noted at: the name, the keepsake and where it is, and the three rooms", () => {
  const rec = her_record_new();
  rec.name_no = 1;
  rec.habit[HAB_SLEEP] = REC_NOTED | REC_KEPT | HER_HABIT_HELD;
  const from = log.length;
  herpage_show(rec, 0);
  const said = said_since(log, from);
  assert.ok(said.includes(WORD_HER_HABIT[HAB_SLEEP]));
  assert.ok(said.includes(WORD_HER_SAMPLE[HAB_SAMPLE[HAB_SLEEP]] + WORD_HER_SAMPLE_JOIN + WORD_HER_IN_CASE));
  for (const room of WORD_HER_ROOMS) assert.ok(said.includes(room), room);
  const bare = her_record_new();
  bare.name_no = 1;
  const after = log.length;
  herpage_show(bare, 0);
  assert.equal(said_since(log, after).includes(WORD_HER_HABIT[HAB_SLEEP]), false, 'a plain sight has no block');
});

test("each habit an Untuva has is named on her page", () => {
  for (const row of HAB_ROW_UNTUVA) if (row !== 0) assert.notEqual(WORD_HER_HABIT[row], '', 'row ' + row);
});

test('a Loika with no pod and no haunt says nothing of where she keeps', () => {
  const rec = her_record_new();
  rec.name_no = 1;
  rec.pod = HER_POD_NONE;
  const from = log.length;
  herpage_show(rec, 0);
  const said = said_since(log, from);
  assert.equal(said.includes(WORD_HER_KEEPS), false);
  assert.equal(said.includes(WORD_HER_COUNT), false);
});

test("an Untuva's page draws her own picture, a Loika's page the Loika's", () => {
  const picture = () => log.filter((call) => call.name === 'image_set_src').pop().args[1];
  const rec = her_record_new();
  rec.name_no = (SP_UNTUVA << 8) | 1;
  herpage_show(rec, 0);
  assert.equal(picture(), page_art.her_untuva.dsc);
  rec.name_no = (SP_TUIKIS << 8) | 1;
  const from = log.length;
  herpage_show(rec, 0);
  assert.equal(picture(), page_art.her_tuikis.dsc);
  assert.ok(said_since(log, from).includes(WORD_HER_KIND_TUIKIS));
  rec.name_no = 1;
  herpage_show(rec, 0);
  assert.equal(picture(), page_art.her.dsc);
});

test("a Rupar has a page, and her flags still do not make her a kind the rules treat as having one", () => {
  const game = game_new();
  night_met_add(game.night, 3, (SP_RUPAR << 8) | 1);
  assert.equal(night_has_her_page(game.night, 3), 1);
  assert.equal(night_has_page(game.night, 3), 0);
  const rec = her_record_new();
  rec.name_no = (SP_RUPAR << 8) | 1;
  herpage_show(rec, 0);
  assert.equal(log.filter((call) => call.name === 'image_set_src').pop().args[1], page_art.her_rupar.dsc);
});

test("a Wickle's habit and its keepsake, too long for one line, are each said whole, the keepsake on its own line", () => {
  const rec = her_record_new();
  rec.name_no = (SP_WICKLE << 8) | 1;
  rec.habit[HAB_SWAY] = REC_NOTED | REC_KEPT | HER_HABIT_HELD;
  const from = log.length;
  herpage_show(rec, 0);
  const said = said_since(log, from);
  assert.ok(said.includes('swaying with the stems'));
  assert.ok(said.includes('tuft of her plume' + WORD_HER_SAMPLE_JOIN + WORD_HER_IN_CASE));
  const row = (text) => log.slice(from).find((call) => call.name === 'label_set_text' && call.args[1] === text).args[0];
  const at = (text) => log.slice(from).filter((call) => call.name === 'obj_set_pos' && call.args[0] === row(text)).pop().args;
  assert.ok(at('tuft of her plume' + WORD_HER_SAMPLE_JOIN + WORD_HER_IN_CASE)[2] > at('swaying with the stems')[2]);
});

test("a full Loika page keeps every row of where she keeps: the line of how her kind comes gives way, and shows when there is room", () => {
  const full = her_record_new();
  full.name_no = 1;
  full.how = SP_LOIKA;
  full.young = 1;
  for (const habit of [HAB_SLEEP, HAB_CALM, HAB_SHAKE]) full.habit[habit] = REC_NOTED | REC_KEPT | HER_HABIT_HELD;
  full.keep_n = 3;
  for (let i = 0; i < 3; i++) { full.keep_haunt[i] = i; full.keep_parts[i] = 1 << i; }
  const from = log.length;
  herpage_show(full, 0);
  const said = said_since(log, from);
  assert.equal(said.includes(WORD_HER_HOW.get(SP_LOIKA)), false, 'no room for the line on a full page');
  for (let i = 0; i < 3; i++) assert.ok(said.some((words) => words.includes(WORD_HER_HAUNT[full.keep_haunt[i]])), 'row ' + i);
  const room = her_record_new();
  room.name_no = 1;
  room.how = SP_LOIKA;
  room.keep_n = 1;
  room.keep_haunt[0] = 0;
  room.keep_parts[0] = 1;
  const after = log.length;
  herpage_show(room, 0);
  assert.ok(said_since(log, after).includes(WORD_HER_HOW.get(SP_LOIKA)), 'with room the line shows');
});
