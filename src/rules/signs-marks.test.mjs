// Unit test of the first-time lines of the map's marks (rules/signs-marks.mjs): a mark is named once ever, with its Probe tile.
// Run: node --test src/rules/signs-marks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { notes_begin, notes_end } from './notes.mjs';
import { signs_marks } from './signs-marks.mjs';
import { game_new, game_msg_clear, game_set_cell, game_set_pos, game_cell_lift, game_trod_put } from '../state/game.mjs';
import { LM_CELL, LM_TILE, land_make } from '../render/map-fixture.test.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { once_has } from '../state/once.mjs';
import { her_seen_put } from '../state/her.mjs';
import { MSG_SIGN_SEEN, MSG_SIGN_LANDMARK, MSG_SIGN_LANDMARK_Q, MSG_COUNT } from '../data/codes.mjs';
import { once_met } from '../data/once-met.mjs';
import { TILE_SEEN, TILE_LANDMARK } from '../data/probe-tiles.mjs';
import { MSG_TEXT } from '../ui/line-table.mjs';

const world = { map: land_make() };

// What the first-time lines say after an action: the kinds of the notes shown, in the order of the press.
function said_after(game) {
  game_msg_clear(game);
  notes_begin(game);
  signs_marks(game, world, game_note_say);
  notes_end(game);
  return game.msg_kind;
}

test('a mark of the map is named once, the first time it is in his own place: its line, its tile, and no note after', () => {
  const g = game_new();
  g.dock.mibi_n = 1;   // a pod is home: the first walk is over
  assert.equal(MSG_TEXT[MSG_SIGN_SEEN], 'Last seen · she stood here when you last saw her. Faded: an earlier day.');
  assert.equal(MSG_TEXT[MSG_SIGN_LANDMARK], 'A landmark · a named place. Hold Call to read its name.');
  game_set_cell(g, 20, -1);
  assert.equal(said_after(g), 0, 'nothing is drawn in his place');
  her_seen_put(g.her, 3, 20, g.days, 6 * 256 + 5);
  assert.equal(said_after(g), MSG_SIGN_SEEN);
  assert.equal(once_has(g.once, once_met(TILE_SEEN)), 1);
  assert.equal(said_after(g), 0, 'said once ever: a met mark makes no note');
});

test('a mark in another place is not said: only what is drawn in front of him', () => {
  const g = game_new();
  g.dock.mibi_n = 1;
  her_seen_put(g.her, 3, 21, g.days, 6 * 256 + 5);
  game_set_cell(g, 20, -1);
  assert.equal(said_after(g), 0, 'she was last seen in another place');
  game_set_cell(g, -1, -1);
  assert.equal(said_after(g), 0, 'no place');
});

test('a landmark is said where it is drawn: not found says the told line, found only where holding Call names it', () => {
  const g = game_new();
  g.dock.mibi_n = 1;
  game_set_cell(g, LM_CELL, -1);
  game_set_pos(g, LM_TILE[0], LM_TILE[1]);
  assert.equal(said_after(g), MSG_SIGN_LANDMARK_Q, 'told of, not found');
  game_cell_lift(g, LM_CELL, LM_TILE[0], LM_TILE[1]);
  game_set_pos(g, LM_TILE[0] + 3, LM_TILE[1]);
  assert.equal(said_after(g), 0, 'found, three tiles off: Call names nothing there');
  assert.equal(once_has(g.once, once_met(TILE_LANDMARK)), 0);
  game_set_pos(g, LM_TILE[0] + 2, LM_TILE[1]);
  assert.equal(said_after(g), MSG_SIGN_LANDMARK, 'two tiles off: Call reads its name');
  assert.equal(once_has(g.once, once_met(TILE_LANDMARK)), 1);
});

test('the other place has the landmark: nothing is said from here', () => {
  const g = game_new();
  g.dock.mibi_n = 1;
  game_set_cell(g, LM_CELL + 1, -1);
  game_cell_lift(g, LM_CELL, LM_TILE[0], LM_TILE[1]);
  assert.equal(said_after(g), 0);
});

test('the dots of his way have no line at all: walking the first steps says nothing', () => {
  const g = game_new();
  g.dock.mibi_n = 1;
  game_set_cell(g, 20, -1);
  game_trod_put(g, 20, 3, 3);
  assert.equal(said_after(g), 0);
  assert.equal(MSG_COUNT, 129);
});
