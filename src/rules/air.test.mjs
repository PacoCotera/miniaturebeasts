// Unit tests of a Tuliko's airing after rain (rules/air.mjs): wet from the rain, she steps out from under cover when it stops or lulls,
// airs her scales in four beats and is dry; a whole watch of his bonds her for the night; a step, a stir or a far stand does not.
// The place is open ground 20 x 11 with cover along tile column 18. Run: node --test src/rules/air.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { scene, wild, step_of, GAIT_CREEP, GAIT_WALK } from './wild-scene.test.mjs';
import { HAB_NONE, HAB_AIR, ROW_AIR, BEATS, habit_row, habit_sample, item_noun } from '../data/habit.mjs';
import { AIR_BROKEN_BIT, AIR_FRAME } from '../data/creature-tuliko.mjs';
import { ITEM_CLAW, ITEM_SCALE } from '../data/hold.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { night_fall } from './night.mjs';
import { LULL_FROM } from '../data/weather.mjs';
import { SP_TULIKO, SP_MOMENT, SP_WET, WET_AIRS } from '../data/species.mjs';
import { game_set_pos, game_notes_reset } from '../state/game.mjs';
import { weather_band_set } from '../state/weather.mjs';
import { WORD_TELL, WORD_TELL_LEAD, WORD_BEAT } from '../data/habit-words.mjs';
import { game_here } from '../state/game.mjs';

const ID = 40;
const COVER_X = 18;
const ROW = 5;
const NAME = (SP_TULIKO << 8) | 1;

// A named Tuliko in the rain: she runs for the cover at COVER_X, is wet and huddles there; then the rain stops. He stands `him` tiles
// west of the open tile beside her cover (the one she steps out to).
function aired(him = 2, named = true) {
  const s = scene(20, 11);
  for (let y = 0; y < 11; y++) s.lv.grid.shelter[y * 20 + COVER_X] = 1;
  if (named) {   // met and named at first sight
    s.g.night.named[ID] = 1;
    s.g.night.name_no[ID] = NAME;
  }
  const i = wild(s, { id: ID, sp: SP_TULIKO, x: COVER_X - 2, y: ROW });
  s.g.roster.count = 1;
  s.g.roster.id[0] = ID;
  game_notes_reset(s.g);
  game_set_pos(s.g, COVER_X - 1 - him, ROW);
  weather_band_set(s.g.weather, (s.g.cell % MAP_W) - 1, 1, 0);
  for (let k = 0; k < 6; k++) creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
  assert.equal(s.pl.cr_x[i], COVER_X, 'she ran for cover');
  assert.equal(s.pl.cr_wet[i], 1);
  s.g.weather.band_on = 0;
  return { ...s, i };
}

const still = () => step_of(0, GAIT_CREEP, { waiting: 1 });
function tick(s, times, step = still()) {
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, step);
  }
}
function begin(s) {
  for (let k = 0; k < 20 && s.pl.cr_hab[s.i] === HAB_NONE; k++) tick(s, 1);
  return s.pl.cr_hab[s.i];
}
function through(s, step = still()) {
  for (let k = 0; k < 40 && s.pl.cr_hab[s.i] !== HAB_NONE; k++) tick(s, 1, step);
}

test('the Tuliko airs: her moment is gone and her wet kind is the airing one', () => {
  assert.equal(SP_MOMENT[SP_TULIKO], 0);
  assert.equal(SP_WET[SP_TULIKO], WET_AIRS);
  assert.equal(habit_row(SP_TULIKO, HAB_AIR), ROW_AIR);
  assert.equal(AIR_FRAME.length, BEATS);
});

test('when the rain has stopped she steps out of the cover, tells, plays four beats and is dry; a whole watch bonds her', () => {
  const s = aired(2);
  assert.equal(begin(s), HAB_AIR);
  through(s);
  assert.equal(s.pl.cr_x[s.i], COVER_X - 1, 'she stepped to the nearest open tile');
  assert.equal(s.pl.cr_wet[s.i], 0, 'dry');
  assert.equal(s.g.night.fed[ID], 1, 'her pod comes of the airing');
  assert.equal(s.g.night.sleep[ID] & AIR_BROKEN_BIT, 0);
  tick(s, 30);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'dry she airs no more');
});

test('the editor\'s tell and beats are the row\'s', () => {
  assert.equal(WORD_TELL[ROW_AIR], 'the rain has stopped · she is wet');
  assert.equal(WORD_TELL_LEAD[ROW_AIR], 'the rain has stopped · ');
  assert.deepEqual(WORD_BEAT[ROW_AIR], ['her scales lift, one row', 'then the next', 'she stands, every scale up', 'they settle, dry']);
});

test('her tile under cover is held while she steps out: the tell does not run out under the trees', () => {
  const s = aired(2);
  begin(s);
  tick(s, 1);
  assert.equal(s.pl.cr_x[s.i] <= COVER_X - 1, true);
  assert.equal(s.pl.cr_hab[s.i], HAB_AIR);
});

test('a step of his, a stir or a far stand bonds nothing, and his step that reaches her loses the airing', () => {
  const stepped = aired(4);
  begin(stepped);
  tick(stepped, stepped.pl.cr_hab_tell[stepped.i] + 2);
  tick(stepped, 1, step_of(1, GAIT_CREEP));
  assert.equal(stepped.pl.cr_hab[stepped.i], HAB_AIR, 'a creeping step four tiles off does not reach her');
  through(stepped);
  assert.equal(stepped.g.night.fed[ID], 0, 'broken by one step: none');
  const far = aired(6);
  begin(far);
  through(far);
  assert.equal(far.g.night.fed[ID], 0, 'from 6 tiles: none');
  assert.equal(far.pl.cr_wet[far.i], 0, 'she airs all the same');
  const stirred = aired(2);
  begin(stirred);
  stirred.pl.cr_ease[stirred.i] = 1;
  through(stirred);
  assert.equal(stirred.g.night.fed[ID], 0, 'stirred: none');
  const lost = aired(2);
  begin(lost);
  tick(lost, lost.pl.cr_hab_tell[lost.i] + 2);
  tick(lost, 1, step_of(1, GAIT_WALK));
  assert.equal(lost.pl.cr_hab[lost.i], HAB_NONE, 'lost');
  assert.equal(lost.g.night.fed[ID], 0);
});

test('in a lull of the rain she steps out and airs as well; rain coming back loses it and she is out in it again', () => {
  const s = aired(2);
  weather_band_set(s.g.weather, (s.g.cell % MAP_W) - 1, 1, 0);
  s.g.weather.band_t = LULL_FROM + 5;
  assert.equal(begin(s), HAB_AIR, 'a lull is not rain');
  through(s);
  assert.equal(s.g.night.fed[ID], 1);
  const back = aired(2);
  weather_band_set(back.g.weather, (back.g.cell % MAP_W) - 1, 1, 0);
  back.g.weather.band_t = LULL_FROM + 5;
  begin(back);
  tick(back, 1);
  back.g.weather.band_t = 0;
  tick(back, 1);
  assert.equal(back.pl.cr_hab[back.i], HAB_NONE, 'the rain is back: lost');
  tick(back, 2);
  assert.equal(back.pl.cr_wet[back.i], 1, 'wet again, and she is out in it');
  assert.equal(back.g.night.fed[ID], 0);
});

test('on a dry day, or in the rain itself, or one not named, she airs none', () => {
  const dry = aired(2);
  dry.pl.cr_wet[dry.i] = 0;
  tick(dry, 40);
  assert.equal(dry.g.night.sleep[ID], 0);
  assert.equal(game_here(dry.g).cr_hab[dry.i], HAB_NONE, 'a dry day: no airing');
  const raining = aired(2);
  weather_band_set(raining.g.weather, (raining.g.cell % MAP_W) - 1, 1, 0);
  tick(raining, 20);
  assert.equal(raining.pl.cr_hab[raining.i], HAB_NONE, 'in the rain: none');
  assert.equal(raining.pl.cr_wet[raining.i], 1);
  const unnamed = aired(2, false);
  tick(unnamed, 3);
  assert.equal(unnamed.pl.cr_hab[unnamed.i], HAB_NONE, 'one not named airs none');
});

test('her keepsake is a shed scale, from the claw code', () => {
  assert.equal(habit_sample(SP_TULIKO, HAB_AIR), ITEM_CLAW);
  assert.equal(item_noun(SP_TULIKO, ITEM_CLAW), ITEM_SCALE);
});

test('that night the bonded Tuliko closes into her pod where she stands, and one whose watch was broken stays as she is', () => {
  const bonded = aired(2);
  begin(bonded);
  through(bonded);
  const [x, y] = [bonded.pl.cr_x[bonded.i], bonded.pl.cr_y[bonded.i]];
  night_fall(bonded.g, bonded.lv, 0);
  assert.equal(bonded.pl.pod.count, 1, 'her pod');
  assert.deepEqual([bonded.pl.pod.x[0], bonded.pl.pod.y[0]], [x, y]);
  const broken = aired(6);
  begin(broken);
  through(broken);
  night_fall(broken.g, broken.lv, 0);
  assert.equal(broken.pl.pod.count, 0, 'a watch broken: none');
});

// ---------- tuliko-air-2: one airing for one end of the rain in a place, before his eyes, by day ----------
function with_herd(s) {   // a second named wet Tuliko of the place, by the cover
  const id = 41;
  s.g.night.named[id] = 1;
  s.g.night.name_no[id] = (SP_TULIKO << 8) | 2;
  const j = wild(s, { id, sp: SP_TULIKO, x: COVER_X, y: ROW + 3 });
  s.g.roster.count = 2;
  s.g.roster.id[1] = id;
  s.pl.cr_wet[j] = 1;
  return j;
}

test('one airing dries every wet Tuliko of the place; a lost airing dries nobody', () => {
  const s = aired(2);
  const j = with_herd(s);
  begin(s);
  const lost = s.pl.cr_hab.findIndex((h) => h !== HAB_NONE);
  assert.notEqual(lost, -1);
  tick(s, s.pl.cr_hab_tell[lost] + 1);
  tick(s, 1, step_of(1, GAIT_WALK));   // his step reaches her: lost
  assert.equal(s.pl.cr_wet[s.i], 1, 'lost: not dry');
  assert.equal(s.pl.cr_wet[j], 1, 'lost: the other is not dry either');
  const t = aired(2);
  const k = with_herd(t);
  begin(t);
  through(t);
  assert.equal(t.pl.cr_wet[t.i], 0);
  assert.equal(t.pl.cr_wet[k], 0, 'played to its last beat: the other is dry with no scene');
  assert.equal(t.pl.cr_hab[k], HAB_NONE);
  tick(t, 30);
  assert.equal(t.pl.cr_hab[k], HAB_NONE, 'and no second airing');
});

test('it begins only before his eyes: out of the picture she stays wet until he walks in and meets her wet', () => {
  const off = aired(2);
  game_set_pos(off.g, 0, ROW);   // 18 tiles off: past the picture
  tick(off, 20);
  assert.equal(off.pl.cr_hab[off.i], HAB_NONE);
  assert.equal(off.pl.cr_wet[off.i], 1, 'still wet');
  game_set_pos(off.g, COVER_X - 3, ROW);
  assert.equal(begin(off), HAB_AIR, 'he walks in and meets her wet');
});

test('by day only: at night a wet Tuliko out of the rain is dry at once; one that plays when night falls plays on', () => {
  const night = aired(2);
  night.g.spent = 1e6;   // far past dusk: night
  tick(night, 3);
  assert.equal(night.pl.cr_hab[night.i], HAB_NONE, 'no airing at night');
  assert.equal(night.pl.cr_wet[night.i], 0, 'dry at once');
  const falls = aired(2);
  begin(falls);
  falls.g.spent = 1e6;
  tick(falls, 2);
  assert.equal(falls.pl.cr_hab[falls.i], HAB_AIR, 'it plays on');
  assert.equal(falls.pl.cr_wet[falls.i], 1);
  through(falls);
  assert.equal(falls.pl.cr_wet[falls.i], 0);
});
