// Unit tests of rules/follow.mjs where the follow is made: whoever he faces after an action is the one the goal follows, if she is named
// (the reference's followFront). The rest of the follow is in status-last.test.mjs. Run: node --test src/rules/follow.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { follow_front, follow_best, follow_keep, follow_told_tile, follow_set, follow_heard_tile, follow_tell_away } from './follow.mjs';
import { game_here, game_set_phase } from '../state/game.mjs';
import { game_told_put } from '../state/creature-routine.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { night_fed_add, night_rec_set } from '../state/night.mjs';
import { REC_NOTED, GOT_COAT, GOT_FACE, GOT_PLACE } from '../data/habit.mjs';
import { MSG_HAB_TELL } from '../data/codes.mjs';
import { game_new, game_set_pos, game_set_facing, game_seen_lift } from '../state/game.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { night_met_add } from '../state/night.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';

const lv = level_make(place_hand(20, 20), Uint8Array.from([0, 1]));

function facing(id, named) {
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_RIGHT);
  game_cr_add(g, cr_spec({ id, x: 5, y: 4, drive: 100 }));
  if (named) night_met_add(g.night, id, 1);
  return g;
}

test('facing a named Loika makes her the one the goal follows', () => {
  const g = facing(41, true);
  night_met_add(g.night, 40, 2);
  follow_front(g, lv);
  assert.equal(g.her.follow, 41);
});

test('facing a Loika not named, or nobody, changes nothing', () => {
  const g = facing(41, false);
  follow_front(g, lv);
  assert.equal(g.her.follow, -1);
  game_set_facing(g, 0);
  follow_front(g, lv);
  assert.equal(g.her.follow, -1);
});

test('her habit playing, not noted: the line is hers off the screen; a fed Loika keeps hers', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_pos(g, 4, 4);
  game_cr_add(g, cr_spec({ id: 40, x: 6, y: 4, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 41, x: 12, y: 4, drive: 100 }));   // 8 tiles off: heard tell, off a 6-wide screen
  night_met_add(g.night, 40, 1);
  night_met_add(g.night, 41, 2);
  assert.equal(follow_best(g), 40);
  game_here(g).cr_hab[1] = 1;
  assert.equal(follow_best(g), 40);   // her habit plays but no tell line was shown for her (walked within range mid-habit)
  game_told_put(g, 41, 1);
  assert.equal(follow_best(g), 41);
  night_fed_add(g.night, 40);
  g.her.follow = 40;
  assert.equal(follow_best(g), 41);   // a fed one holds the line, and the told one's habit still takes it while it plays
  night_rec_set(g.night, 41, 1, REC_NOTED | GOT_COAT);
  assert.equal(follow_best(g), 41);   // noted before, with a square still to learn: still hers
  night_rec_set(g.night, 41, 1, GOT_FACE | GOT_PLACE);
  assert.equal(follow_best(g), 40);   // every square learned: the line is as it was
  night_rec_set(g.night, 41, 1, 0);
});

test('the tell line makes her tile the one the last-seen line reads; the line goes back to the one he followed when her habit ends', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_pos(g, 4, 4);
  game_cr_add(g, cr_spec({ id: 40, x: 6, y: 4, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 41, x: 12, y: 6, drive: 100 }));
  night_met_add(g.night, 40, 1);
  night_met_add(g.night, 41, 2);
  follow_keep(g);
  assert.equal(g.her.follow, 40);
  game_here(g).cr_hab[1] = 1;
  assert.equal(follow_told_tile(g, 41), -1);
  game_told_put(g, 41, 1);
  assert.equal(follow_told_tile(g, 41), 6 * 256 + 12);
  follow_keep(g);
  assert.equal(follow_best(g), 41);
  assert.equal(g.her.follow, 40);   // the told one is not written as the one he follows
  game_here(g).cr_hab[1] = 0;
  assert.equal(follow_best(g), 40);
  assert.equal(follow_told_tile(g, 41), -1);
});

test('a fed Loika keeps the line: facing or noting another, unfed one does not take it; feeding that one does', () => {
  const g = game_new();
  night_met_add(g.night, 40, 1);
  night_met_add(g.night, 41, 2);
  follow_set(g, 40);
  night_fed_add(g.night, 40);
  follow_set(g, 41);
  assert.equal(g.her.follow, 40);
  night_fed_add(g.night, 41);
  follow_set(g, 41);
  assert.equal(g.her.follow, 41);
});

test('heard: where she stands now while within the tell\'s reach (10 tiles), not beyond it', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_pos(g, 4, 4);
  game_cr_add(g, cr_spec({ id: 40, x: 14, y: 2, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 41, x: 15, y: 4, drive: 100 }));
  night_met_add(g.night, 40, 1);
  night_met_add(g.night, 41, 2);
  assert.equal(follow_heard_tile(g, 40), 2 * 256 + 14);
  assert.equal(follow_heard_tile(g, 41), -1);
});

test('tell_away: no "keep still" is dropped while a Loika whose habit plays is in the picture, noted before or fed included', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_pos(g, 4, 4);
  game_cr_add(g, cr_spec({ id: 40, x: 6, y: 4, drive: 100 }));
  night_met_add(g.night, 40, 1);
  game_here(g).cr_hab[0] = 1;
  game_told_put(g, 40, 1);
  night_rec_set(g.night, 40, 1, REC_NOTED);      // noted once before
  night_fed_add(g.night, 40);                     // and fed today
  game_seen_lift(g, 6, 4);                        // her tile is seen: she is in the picture
  assert.equal(follow_tell_away(g, MSG_HAB_TELL), 0, 'in the picture: the words stay');
  game_here(g).cr_x[0] = 4;
  game_here(g).cr_y[0] = 16;                      // off the picture
  assert.equal(follow_tell_away(g, MSG_HAB_TELL), 1);
});

test('a tell does not take the line from an unfed Loika in the picture; it does once she is fed or has left the picture', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_pos(g, 4, 4);
  game_cr_add(g, cr_spec({ id: 40, x: 6, y: 4, drive: 100 }));   // in the picture
  game_cr_add(g, cr_spec({ id: 41, x: 12, y: 4, drive: 100 }));  // her tell plays off the picture
  night_met_add(g.night, 40, 1);
  night_met_add(g.night, 41, 2);
  game_seen_lift(g, 6, 4);
  follow_set(g, 40);
  game_here(g).cr_hab[1] = 1;
  game_told_put(g, 41, 1);
  assert.equal(follow_best(g), 40, 'unfed and in the picture: the line stays hers');
  game_here(g).cr_x[0] = 4;
  game_here(g).cr_y[0] = 16;   // she leaves the picture: the tell takes the line
  assert.equal(follow_best(g), 41);
  game_here(g).cr_x[0] = 6;
  game_here(g).cr_y[0] = 4;
  assert.equal(follow_best(g), 40);
  night_fed_add(g.night, 40);   // fed: the tell takes it
  assert.equal(follow_best(g), 41);
});

test('by night a tell takes the line as before, an unfed Loika in the picture or not', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_pos(g, 4, 4);
  game_cr_add(g, cr_spec({ id: 40, x: 6, y: 4, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 41, x: 12, y: 4, drive: 100 }));
  night_met_add(g.night, 40, 1);
  night_met_add(g.night, 41, 2);
  game_seen_lift(g, 6, 4);
  follow_set(g, 40);
  game_here(g).cr_hab[1] = 1;
  game_told_put(g, 41, 1);
  g.spent = 599;   // night
  assert.equal(follow_best(g), 41);
});
