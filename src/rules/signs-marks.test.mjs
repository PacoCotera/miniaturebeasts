// Unit test of the first-time lines of the map's marks (rules/signs-marks.mjs): a mark is named once ever, with its Probe tile.
// Run: node --test src/rules/signs-marks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { notes_begin, notes_end } from './notes.mjs';
import { signs_marks } from './signs-marks.mjs';
import { game_new, game_msg_clear } from '../state/game.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { once_has } from '../state/once.mjs';
import { her_seen_put } from '../state/her.mjs';
import { MSG_SIGN_SEEN, MSG_SIGN_LANDMARK } from '../data/codes.mjs';
import { once_met } from '../data/once-met.mjs';
import { TILE_SEEN } from '../data/probe-tiles.mjs';
import { MSG_TEXT } from '../ui/line-table.mjs';

test('a mark of the map is named once, the first time the game holds it: its line, its tile, and no note after', () => {
  const g = game_new();
  g.dock.mibi_n = 1;   // a pod is home: the first walk is over
  assert.equal(MSG_TEXT[MSG_SIGN_SEEN], 'Last seen · she stood here when you last saw her. Faded: an earlier day.');
  assert.equal(MSG_TEXT[MSG_SIGN_LANDMARK], 'A landmark · a named place. Hold Call to read its name.');
  game_msg_clear(g);
  notes_begin(g);
  signs_marks(g, null, game_note_say);
  assert.equal(g.note_n, 0, 'nothing is held that the map draws');
  her_seen_put(g.her, 3, 20, g.days, 6 * 256 + 5);
  signs_marks(g, null, game_note_say);
  notes_end(g);
  assert.equal(g.msg_kind, MSG_SIGN_SEEN);
  assert.equal(once_has(g.once, once_met(TILE_SEEN)), 1);
  game_msg_clear(g);
  notes_begin(g);
  signs_marks(g, null, game_note_say);
  assert.equal(g.note_n, 0, 'said once ever: a met mark makes no note');
});
