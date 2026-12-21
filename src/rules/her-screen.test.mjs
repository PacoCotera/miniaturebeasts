// Unit tests of rules/her-screen.mjs on its own: which Loika the screen names in a place (the first named one in sight, else none). The Loikas' tiles and the explorer's are those of the replay
// parity/replays/loikas-s1-c196-walk.json (recorded on the reference f901589); the edges are the ones the module's code shows.
// Run: node --test src/rules/her-screen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { her_screen, her_page_screen, tag_screen } from './her-screen.mjs';
import { game_new, game_set_pos, game_set_phase, game_set_cell, game_here, game_set_facing } from '../state/game.mjs';
import { json } from '../../parity/start.mjs';
import { PHASE_PLACE, PHASE_MAP, PHASE_START } from '../data/expedition.mjs';
import { DIR_RIGHT, DIR_LEFT } from '../data/walk.mjs';
import { PART_FROM } from '../data/day.mjs';
import { WINDOW_X, WINDOW_Y } from '../data/night.mjs';
import { game_cr_token } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';

const REPLAY = new URL('../../parity/replays/loikas-s1-c196-walk.json', import.meta.url).pathname;

// The game in the place of the replay's cell, at the replay's press `i`: the explorer on his tile, the press's Loikas on theirs, by their ids. `named`: ids already named.
function at_press(doc, i, named) {
  const g = game_new();
  const s = doc.steps[i];
  game_set_phase(g, PHASE_PLACE);
  game_set_cell(g, doc.cell, doc.cell);
  game_set_pos(g, s.x, s.y);
  g.spent = PART_FROM[1] + 1;                       // the morning: the whole window is seen
  for (const c of s.cr) game_cr_token(g, doc.cell, cr_spec({ id: c.id, x: c.x, y: c.y, face: 0 }));
  for (const id of named) g.night.named[id] = 1;
  return g;
}

function in_window(s, c) {
  return Math.abs(c.x - s.x) <= WINDOW_X && Math.abs(c.y - s.y) <= WINDOW_Y;
}

test('replay: a press with Loikas in the place and none named names no one', () => {
  const doc = json(REPLAY);
  const g = at_press(doc, 0, []);
  assert.ok(doc.steps[0].cr.length > 0);
  assert.equal(her_screen(g), -1);
});

test('replay: the first named Loika in the window of the press is the one the screen names', () => {
  const doc = json(REPLAY);
  let checked = 0;
  for (let i = 0; i < doc.steps.length && checked < 5; i++) {
    const s = doc.steps[i];
    const seen = s.cr.filter((c) => in_window(s, c));
    if (seen.length === 0) continue;
    const g = at_press(doc, i, seen.map((c) => c.id));
    assert.equal(her_screen(g), seen[0].id, 'press ' + (i + 1));
    checked += 1;
  }
  assert.ok(checked > 0, 'the replay has a press with a Loika in the window');
});

test('a named Loika out of the walk view\'s window is still the screen\'s within ten tiles (the reference\'s indInSight has no window), not beyond', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_cell(g, 196, 196);
  game_set_pos(g, 10, 10);
  g.spent = PART_FROM[1] + 1;
  game_cr_token(g, 196, cr_spec({ id: 7, x: 10, y: 10 + 11, face: 0 }));   // eleven tiles down: too far
  g.night.named[7] = 1;
  assert.equal(her_screen(g), -1);
  game_cr_token(g, 196, cr_spec({ id: 8, x: 10, y: 10 + WINDOW_Y + 1, face: 0 }));   // eight tiles down: out of the window, within ten
  g.night.named[8] = 1;
  assert.equal(her_screen(g), 8);
});

test('a hiding Loika is not named, and an id past the table of the Loikas\' ids is never named', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_cell(g, 196, 196);
  game_set_pos(g, 10, 10);
  g.spent = PART_FROM[1] + 1;
  game_cr_token(g, 196, cr_spec({ id: 9, x: 12, y: 10, hide: 1, face: 0 }));
  g.night.named[9] = 1;
  assert.equal(her_screen(g), -1);
  game_cr_token(g, 196, cr_spec({ id: 500, sp: 2, x: 11, y: 10, face: 0 }));   // a creature of another kind: its id is past the table
  assert.equal(her_screen(g), -1);
});

test('the nearest decides between two named Loikas in sight (the reference screenLoika; the first of the list on a tie)', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_cell(g, 196, 196);
  game_set_pos(g, 10, 10);
  g.spent = PART_FROM[1] + 1;
  game_cr_token(g, 196, cr_spec({ id: 40, x: 12, y: 10, face: 0 }));
  game_cr_token(g, 196, cr_spec({ id: 41, x: 10, y: 11, face: 0 }));
  g.night.named[41] = 1;
  assert.equal(her_screen(g), 41);
  g.night.named[40] = 1;
  assert.equal(her_screen(g), 41);                    // both named: the nearest, not the first of the list
});

test('at night only a Loika within the lamp (three tiles and a half) is in sight', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_cell(g, 196, 196);
  game_set_pos(g, 10, 10);
  g.spent = PART_FROM[5] + 1;
  game_cr_token(g, 196, cr_spec({ id: 50, x: 14, y: 10, face: 0 }));   // four tiles away: dark
  g.night.named[50] = 1;
  assert.equal(her_screen(g), -1);
  game_cr_token(g, 196, cr_spec({ id: 51, x: 13, y: 10, face: 0 }));   // three tiles: lit
  g.night.named[51] = 1;
  assert.equal(her_screen(g), 51);
  assert.equal(game_here(g).cr_n, 2);
});

test('off the place view (the start map, the reach view) or with no place held the screen names no one', () => {
  const g = game_new();
  game_set_cell(g, 196, 196);
  game_set_pos(g, 10, 10);
  g.spent = PART_FROM[1] + 1;
  game_cr_token(g, 196, cr_spec({ id: 60, x: 10, y: 10, face: 0 }));
  g.night.named[60] = 1;
  game_set_phase(g, PHASE_PLACE);
  assert.equal(her_screen(g), 60);
  game_set_phase(g, PHASE_MAP);
  assert.equal(her_screen(g), -1);
  game_set_phase(g, PHASE_START);
  assert.equal(her_screen(g), -1);
  game_set_phase(g, PHASE_PLACE);
  game_set_cell(g, 196, -1);                          // in a place the game does not hold
  assert.equal(her_screen(g), -1);
});

test('a place with no Loikas names no one', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_cell(g, 196, 196);
  assert.equal(her_screen(g), -1);
});

test('the label is the faced named Untuva\'s, not the Loika\'s the screen names; nobody faced: the Loika\'s', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_cell(g, 196, 196);
  game_set_pos(g, 10, 10);
  g.spent = PART_FROM[1] + 1;
  game_cr_token(g, 196, cr_spec({ id: 60, x: 5, y: 10, face: 0 }));
  game_cr_token(g, 196, cr_spec({ id: 61, sp: 2, x: 11, y: 10, face: 0 }));
  g.night.named[60] = 1;
  g.night.named[61] = 1;
  game_set_facing(g, DIR_RIGHT);
  assert.equal(her_screen(g), 60);
  assert.equal(tag_screen(g, null, 60), 61, 'faced: her label');
  game_set_facing(g, DIR_LEFT);
  assert.equal(tag_screen(g, null, 60), 60, 'nobody faced: the Loika\'s label');
});

test('an Untuva named and in sight has a page for the menu, not the Loika\'s bottom line', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_cell(g, 196, 196);
  game_set_pos(g, 10, 10);
  g.spent = PART_FROM[1] + 1;
  game_cr_token(g, 196, cr_spec({ id: 12, sp: 2, x: 12, y: 10, face: 0 }));
  assert.equal(her_page_screen(g), -1);   // not named yet
  g.night.named[12] = 1;
  assert.equal(her_page_screen(g), 12);
  assert.equal(her_screen(g), -1);
});
