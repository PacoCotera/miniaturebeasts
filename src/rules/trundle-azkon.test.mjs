// Unit tests of the Azkon's two noted habits (rules/trundle.mjs): standing firm when she is planted, lumbering to the next fruit when
// she sets out for a bush; each once a day, a named Azkon's only; the first is lost to nothing, the second to her ease as the trundle is.
// Run: node --test src/rules/trundle-azkon.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { note_take } from './note.mjs';
import { scene_of, wild, step_of, GAIT_CREEP } from './wild-scene.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { PART_FROM, PART_MORNING, PART_MIDDAY, DAY_PART_N } from '../data/day.mjs';
import { ST_IDLE, ST_WATCH, ST_HUDDLE, ST_HAB } from '../data/creatures.mjs';
import {
  HAB_NONE, HAB_PLANT, HAB_LUMBER, ROW_PLANT, ROW_LUMBER, PLANT_DAY_BIT, LUMBER_DAY_BIT, TELL_FIRST_STOP, BEATS, GOT_PLACE, GOT_FACE,
  REC_KEPT, habit_sample, item_noun,
} from '../data/habit.mjs';
import { SP_AZKON } from '../data/species.mjs';
import { HINT_FRUIT } from '../data/diet.mjs';
import { ITEM_TUFT, ITEM_COAT } from '../data/hold.mjs';
import { night_met_add, night_sleep_of, night_sleep_set, night_rec } from '../state/night.mjs';
import { game_set_pos, game_notes_reset } from '../state/game.mjs';
import { habit_tell_line } from '../ui/habit-lines.mjs';
import { WORD_NAME, WORD_BEAT } from '../data/habit-words.mjs';

const BUSH_X = 16;
const NEAR_BUSH_X = 9;
const BUSH_Y = 5;
const AZKON = 41;
const AZKON_NAME = (SP_AZKON << 8) | 1;   // her kind in the high byte of her name's number

function tick(s, times = 1) {
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
  }
}

// A 24 x 11 place with a bush at (bush_x, 5), an Azkon (id 41) at (6, 3), named or not, him at the left edge, the clock a little into the morning.
function azkon_scene(named, bush_x = BUSH_X) {
  const p = place_hand(24, 11);
  place_hand_piece(p, 0, FEAT_BUSH, 1, bush_x, BUSH_Y);
  const s = scene_of(p);
  s.g.roster.count = 1;
  s.g.roster.id[0] = AZKON;
  if (named) night_met_add(s.g.night, AZKON, AZKON_NAME);
  const i = wild(s, { id: AZKON, sp: SP_AZKON, x: 6, y: 3 });
  s.g.spent = PART_FROM[PART_MORNING] + 60;
  game_notes_reset(s.g);
  return { ...s, i };
}

test('a named Azkon planted by his step stands firm: a tell, four beats, nowhere moved, and once a day', () => {
  const s = azkon_scene(true);
  s.g.spent = PART_FROM[PART_MIDDAY] + 60;   // her round is the morning's: she has no walk to lumber for
  s.pl.cr_st[s.i] = ST_WATCH;
  tick(s);
  assert.equal(s.pl.cr_hab[s.i], HAB_PLANT);
  assert.equal(s.pl.cr_st[s.i], ST_HAB);
  assert.equal(night_sleep_of(s.g.night, AZKON) & PLANT_DAY_BIT, PLANT_DAY_BIT);
  const at = [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];
  for (let k = 0; k < 3 + BEATS && s.pl.cr_hab[s.i] === HAB_PLANT; k++) {
    tick(s);
    assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], at, 'she does not move');
  }
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'the habit has played');
  s.pl.cr_st[s.i] = ST_WATCH;
  tick(s);
  assert.notEqual(s.pl.cr_hab[s.i], HAB_PLANT, 'not a second time the same day');
});

test('planted in rain she stands firm as well; an unnamed Azkon has no habit', () => {
  const rain = azkon_scene(true);
  rain.pl.cr_st[rain.i] = ST_HUDDLE;
  tick(rain);
  assert.equal(rain.pl.cr_hab[rain.i], HAB_PLANT);
  const plain = azkon_scene(false);
  plain.pl.cr_st[plain.i] = ST_WATCH;
  tick(plain, 3);
  assert.equal(plain.pl.cr_hab[plain.i], HAB_NONE);
  assert.equal(night_sleep_of(plain.g.night, AZKON), 0);
});

test('standing firm is lost to nothing: her ease at 2 does not end it', () => {
  const s = azkon_scene(true);
  s.pl.cr_st[s.i] = ST_WATCH;
  tick(s, 2);
  s.pl.cr_ease[s.i] = 2;
  tick(s);
  assert.equal(s.pl.cr_hab[s.i], HAB_PLANT);
});

test('setting out for a bush she is not beside, a named Azkon lifts her head, then lumbers across, once a morning', () => {
  const s = azkon_scene(true);
  for (let k = 0; k < 80 && s.pl.cr_hab[s.i] === HAB_NONE; k++) tick(s);
  assert.equal(s.pl.cr_hab[s.i], HAB_LUMBER);
  assert.equal(night_sleep_of(s.g.night, AZKON) & LUMBER_DAY_BIT, LUMBER_DAY_BIT);
  const at = [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];
  tick(s, 2);
  assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], at, 'she stands in her tell');
  tick(s, BEATS + 2);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'the habit has played');
  assert.notDeepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], at, 'she has walked toward her bush');
  tick(s, 80);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'no second lumbering the same morning');
});

test('a bush under four tiles away by her path is no lumbering: she goes to it the plain way and the day\'s bit stays unset', () => {
  const s = azkon_scene(true, NEAR_BUSH_X);
  const at = [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];
  for (let k = 0; k < 40; k++) {
    tick(s);
    assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'no habit plays');
  }
  assert.notDeepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], at, 'she walked to the bush');
  assert.equal(night_sleep_of(s.g.night, AZKON) & LUMBER_DAY_BIT, 0, 'the bit stays unset');
});

test('lumbering is lost as the trundle is: her ease at 2 ends it and she walks on', () => {
  const s = azkon_scene(true);
  for (let k = 0; k < 80 && s.pl.cr_hab[s.i] === HAB_NONE; k++) tick(s);
  s.pl.cr_ease[s.i] = 2;
  tick(s);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE);
  assert.equal(s.pl.cr_st[s.i], ST_IDLE);
});

test('her first stop of the day is "a bush", the next is "the next bush"; the habits have their names and beats', () => {
  const names = new Uint16Array(64);
  names[AZKON] = AZKON_NAME;
  const tell = (row) => habit_tell_line({ msg_a: 0, msg_b: row, names, tell_away: 0 });
  assert.equal(tell(ROW_LUMBER | TELL_FIRST_STOP), 'she lifts her head toward a bush · lumbering to the next fruit · learned');
  assert.equal(tell(ROW_LUMBER), 'she lifts her head toward the next bush · lumbering to the next fruit · learned');
  assert.equal(tell(ROW_PLANT), 'she stops · her head goes down, her front feet set wide · standing firm · learned');
  const named = habit_tell_line({ msg_a: 7 | ((AZKON + 1) << 3), msg_b: ROW_LUMBER | TELL_FIRST_STOP, names, tell_away: 0 });
  assert.ok(named.endsWith(' lifts her head toward a bush · lumbering to the next fruit · keep still to note it'), named);
  assert.deepEqual([WORD_NAME[ROW_PLANT], WORD_NAME[ROW_LUMBER]], ['standing firm', 'lumbering to the next fruit']);
  assert.equal(WORD_BEAT[ROW_LUMBER][3], 'she is on her way to the fruit');
});

test('noting lumbering from far keeps her bush on her page and leaves no keepsake; standing firm leaves a tuft of her coat, once', () => {
  const s = azkon_scene(true);
  for (let k = 0; k < 80 && s.pl.cr_hab[s.i] === HAB_NONE; k++) tick(s);
  game_set_pos(s.g, 6 + 8, 3);
  assert.notEqual(note_take(s.g, s.lv, null, s.i), 0);
  assert.equal(night_rec(s.g.night, AZKON, HAB_LUMBER) & GOT_PLACE, GOT_PLACE);
  const at = AZKON * DAY_PART_N + 1;   // her morning
  assert.equal(s.g.her.keep_k[at], HINT_FRUIT);
  assert.equal(s.g.her.keep_y[at] * 256 + s.g.her.keep_x[at], BUSH_Y * 256 + BUSH_X);
  game_set_pos(s.g, 6 + 1, 3);
  note_take(s.g, s.lv, null, s.i);
  assert.equal(night_rec(s.g.night, AZKON, HAB_LUMBER) & GOT_FACE, GOT_FACE);
  assert.equal(s.g.hold.sample_n, 0, 'lumbering leaves no keepsake');
  assert.equal(habit_sample(SP_AZKON, HAB_LUMBER), 0);
  const firm = azkon_scene(true);
  firm.pl.cr_st[firm.i] = ST_WATCH;
  tick(firm, 3);
  game_set_pos(firm.g, 6 + 1, 3);
  note_take(firm.g, firm.lv, null, firm.i);
  assert.equal(night_rec(firm.g.night, AZKON, HAB_PLANT) & REC_KEPT, REC_KEPT);
  assert.equal(firm.g.hold.sample_item[0], ITEM_TUFT);
  assert.equal(item_noun(SP_AZKON, ITEM_TUFT), ITEM_COAT);
});
