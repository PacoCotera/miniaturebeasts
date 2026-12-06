// Unit tests of rules/turn.mjs: the world turn at the day's end. turn_pass makes the new day (light back to 0, a day more, nobody fed, every picked bush bears again) and its notes in the reference's
// order; turn_place turns the place he stands in; turn_arrive turns a place that was left behind, once, without a line. The cases of day.test.mjs and night.test.mjs are copied here.
// Run: node --test src/rules/turn.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { turn_pass, turn_place, turn_arrive, turn_world_pass } from './turn.mjs';
import { trip_set_seed } from '../state/bay.mjs';
import { day_spend } from './day.mjs';
import { game_set_world, game_new, game_set_cell, game_set_bare, game_place, game_light_spend, game_here } from '../state/game.mjs';
import { night_fed_add } from '../state/night.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { DAY_LIGHT, PART_DAWN, NOTE_PRI_DAY, NOTE_PRI_NEW_DAY } from '../data/day.mjs';
import { EV_DAY_TURNED, MSG_NEW_DAY, MSG_TURN_FRUIT, MSG_TURN_QUIET } from '../data/codes.mjs';
import { PLACE_RECS, MAP_CELLS } from '../data/expedition.mjs';

import { day_play } from '../../parity/day-play.mjs';

const blocked = Uint8Array.from([0, 1]);
function field(feats) {
  const p = place_hand(9, 9);
  for (const f of feats || []) place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
  return level_make(p, blocked);
}
const bushes = [{ kind: FEAT_BUSH, id: 0, x: 2, y: 2 }, { kind: FEAT_BUSH, id: 1, x: 4, y: 2 }, { kind: FEAT_BUSH, id: 2, x: 6, y: 2 }];
function world() {
  const lv = field(bushes);
  const g = game_new();
  game_set_cell(g, 3, 3);
  return { g, lv };
}
const notes = (g) => Array.from({ length: g.note_n }, (_, i) => [g.note_kind[i], g.note_a[i], g.note_pri[i]]);

test('turn_place: every bare bush of the place bears again and the number that were bare is returned', () => {
  const { g, lv } = world();
  game_set_bare(g, 3, 0, 1);
  game_set_bare(g, 3, 2, 1);
  assert.equal(turn_place(g, lv, 3, 0), 2);
  assert.equal(game_place(g, 3).bare[0], 0);
  assert.equal(game_place(g, 3).bare[2], 0);
});

test('turn_place: a place with nothing bare returns 0 and is stamped with the day it was turned to', () => {
  const { g, lv } = world();
  g.days = 4;
  assert.equal(turn_place(g, lv, 3, 1), 0);
  assert.equal(game_place(g, 3).turned, 4);
});

test('turn_place: only the bushes the level lists are turned (a feat past feat_n stays as it was)', () => {
  const { g, lv } = world();
  game_set_bare(g, 3, 5, 1);   // no such bush in this level
  assert.equal(turn_place(g, lv, 3, 0), 0);
  assert.equal(game_place(g, 3).bare[5], 1);
});

test('turn_arrive: a place not yet behind the days is left as it was', () => {
  const { g, lv } = world();
  game_set_bare(g, 3, 0, 1);
  turn_arrive(g, lv, 3);   // turned 0, days 0
  assert.equal(game_place(g, 3).bare[0], 1);
  assert.equal(g.note_n, 0);
});

test('turn_arrive: a place left behind through a night is turned when he comes back, with no line; coming back again turns nothing', () => {
  const { g, lv } = world();
  game_set_bare(g, 3, 1, 1);
  g.days = 2;
  turn_arrive(g, lv, 3);
  assert.equal(game_place(g, 3).bare[1], 0);
  assert.equal(game_place(g, 3).turned, 2);
  assert.equal(g.note_n, 0);
  game_set_bare(g, 3, 1, 1);
  turn_arrive(g, lv, 3);   // up to date now: the bush picked since stays bare
  assert.equal(game_place(g, 3).bare[1], 1);
});

test('turn_pass: a new day at dawn, the light is back, the day is counted, and the event says which day', () => {
  const { g, lv } = world();
  game_light_spend(g, 599);
  turn_pass(g, lv);
  assert.equal(g.days, 1);
  assert.equal(g.spent, 0);
  assert.equal(g.ev_count, 1);
  assert.deepEqual([g.ev_kind[0], g.ev_a[0]], [EV_DAY_TURNED, 1]);
});

test('turn_pass: the places entered so far are the last expedition\'s for the turn\'s draws (the reference\'s S.lastEntered, nightPasses :1848)', () => {
  const { g, lv } = world();
  g.place[3].exp_in = 1;
  g.place[4].last_in = 1;   // an earlier expedition's place that this one has not entered
  turn_pass(g, lv);
  assert.deepEqual([g.place[3].last_in, g.place[4].last_in], [1, 0]);
  assert.equal(g.place[3].exp_in, 1, 'the expedition goes on: its places stay');
});

test('turn_pass: nobody is fed in the new day', () => {
  const { g, lv } = world();
  night_fed_add(g.night, 8);
  night_fed_add(g.night, 9);
  assert.equal(g.night.fed_n, 2);
  turn_pass(g, lv);
  assert.equal(g.night.fed_n, 0);
});

test('turn_pass: picked bushes bear again; the notes are "Night passed. A new day" first, then the turn\'s line with the count', () => {
  const { g, lv } = world();
  game_set_bare(g, 3, 0, 1);
  game_set_bare(g, 3, 1, 1);
  turn_pass(g, lv);
  assert.equal(game_place(g, 3).bare[0], 0);
  assert.equal(game_place(g, 3).bare[1], 0);
  assert.deepEqual(notes(g), [[MSG_NEW_DAY, PART_DAWN, NOTE_PRI_NEW_DAY], [MSG_TURN_FRUIT, 2, NOTE_PRI_DAY]]);
});

test('turn_pass: with nothing picked the turn is quiet', () => {
  const { g, lv } = world();
  turn_pass(g, lv);
  assert.deepEqual(notes(g), [[MSG_NEW_DAY, PART_DAWN, NOTE_PRI_NEW_DAY], [MSG_TURN_QUIET, 0, NOTE_PRI_DAY]]);
});

test('turn_pass: the line counts the bushes of every place that was up to date at dusk, not one left behind on an earlier day', () => {
  const { g, lv } = world();
  game_set_bare(g, 3, 0, 1);       // the place he stands in, up to date
  game_set_bare(g, 5, 0, 1);       // another place, up to date today: counted
  game_set_bare(g, 5, 1, 1);
  game_set_bare(g, 6, 0, 1);       // a place left behind on an earlier day: its bushes bear again when he comes back to it
  game_place(g, 6).turned = 0;
  g.days = 1;
  game_place(g, 3).turned = 1;
  game_place(g, 5).turned = 1;
  turn_pass(g, lv);
  assert.equal(g.note_a[1], 3);
  assert.equal(game_place(g, 6).bare[0], 1);   // not turned by this night
  assert.equal(game_place(g, 5).bare[0], 1);   // nor any place but the one he stands in
  assert.equal(game_place(g, 3).turned, 2);
});

test('turn_borne reads every place record, the last ("no place") included', () => {
  const { g, lv } = world();
  game_set_bare(g, PLACE_RECS - 1, 0, 1);
  turn_pass(g, lv);
  assert.equal(g.note_kind[1], MSG_TURN_FRUIT);
  assert.equal(g.note_a[1], 1);
});

test('day_spend at the 600th light turns the day through turn_pass (the day.test.mjs case, from the light)', () => {
  const { g, lv } = world();
  game_set_bare(g, 3, 0, 1);
  game_light_spend(g, DAY_LIGHT - 1);
  day_spend(g, lv, 1);
  assert.equal(g.days, 1);
  assert.equal(g.spent, 0);
  assert.equal(game_place(g, 3).bare[0], 0);
  assert.equal(game_here(g).bare[0], 0);
});

// -- the recordings ---------------------------------------------------------------------------------------------------

test('day recordings: the days passed and the light spent after every press are the reference\'s, the turn included', () => {
  let n = 0;
  const files = [['g7-45-41.json', 'day-s1-c29-pick-dayend'], ['g7-45-41.json', 'day-s1-c29-loop'], ['g7-36-52.json', 'day-s1-c196-loop'], ['g7-36-52.json', 'day-s1-c196-random'], ['g7-45-41.json', 'day-s1-c29-random']];
  for (const [place, name] of files) {
    day_play(place, name, (s, g, lv, i) => {
      if (s.days === undefined) return;
      assert.equal(g.days, s.days, `${name} press ${i + 1}: days`);
      assert.equal(g.spent, s.spent, `${name} press ${i + 1}: spent`);
      n += 1;
    });
  }
  assert.ok(n > 100, 'presses ' + n);
});

test('the day-end recording: the press that spends the 600th light turns the day, and the box says it', () => {
  let turned = -1;
  day_play('g7-45-41.json', 'day-s1-c29-pick-dayend', (s, g, lv, i) => {
    if (turned < 0 && g.days === 1) {
      turned = i;
      assert.equal(g.spent, s.spent);
      let said = 0;
      for (let k = 0; k < g.note_n; k++) if (g.note_kind[k] === MSG_NEW_DAY) said = 1;
      assert.equal(said, 1, 'press ' + (i + 1) + ' says Night passed');
    }
  });
  assert.ok(turned > 0, 'the day turned at press ' + (turned + 1));
});

test('turn_world_pass: a set-out in the night\'s light roams creatures that move, and the day turns (the page threw reading dx of no tally)', () => {
  const g = game_new();
  g.roster.count = 60;
  for (let i = 0; i < 60; i++) { g.roster.id[i] = i + 1; g.roster.cell[i] = 20 + i; }
  const realm = { land: new Uint8Array(MAP_CELLS), pass: new Uint8Array(MAP_CELLS).fill(1), island: new Uint8Array(MAP_CELLS), edge: new Uint8Array(2 * MAP_CELLS), comp: new Uint8Array(MAP_CELLS), gate: -1 };
  game_set_world(g, { realm });
  trip_set_seed(g.trip, 20);
  const before = g.days;
  turn_world_pass(g);
  assert.ok(g.roster.cell.slice(0, 60).some((c, i) => c !== 20 + i));
  assert.equal(g.days, before + 1);
});
