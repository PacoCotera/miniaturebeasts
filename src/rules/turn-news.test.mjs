// Unit tests of rules/turn-news.mjs: which lines the night's turn tells, in which order, and what the composer says of them.
// Run: node --test src/rules/turn-news.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { news_new, news_moved, news_notes, kinds_of } from './turn-news.mjs';
import { game_new, game_set_world } from '../state/game.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { status_new } from './status.mjs';
import { walk_turn_moved } from '../ui/walk-lines.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { ROAM_FIELDS, ROAM_F_KIND } from '../data/seed-file.mjs';
import { MSG_TURN_MOVED, MSG_TURN_FRUIT, MSG_TURN_QUIET } from '../data/codes.mjs';
import { WAY_E, WAY_CLOSE } from '../data/walk.mjs';

const ROW = 5 * MAP_W;

function game_with_kinds(kinds, known) {
  const g = game_new();
  const roam_cr = new Int32Array(kinds.length * ROAM_FIELDS);
  kinds.forEach((sp, at) => { roam_cr[at * ROAM_FIELDS + ROAM_F_KIND] = sp; });
  game_set_world(g, { realm: { roam_n: kinds.length, roam_cr } });
  known.forEach((sp) => dock_known_add(g.dock, sp));
  return g;
}

function notes_of(g) {
  return Array.from(g.note_kind.slice(0, g.note_n), (kind, at) => [kind, g.note_a[at], g.note_b[at]]);
}

// `count` steps of kind `sp`, each one cell east.
function steps_east(news, sp, count) {
  for (let step = 0; step < count; step++) news_moved(news, sp, ROW + step, ROW + step + 1);
}

test('the land\'s kinds come in the order the list first has them, each once', () => {
  const g = game_with_kinds([2, 0, 2, 1, 0], []);
  const out = new Uint8Array(20);
  assert.equal(kinds_of(g.world.realm, out), 3);
  assert.deepEqual(Array.from(out.slice(0, 3)), [2, 0, 1]);
});

test('a known kind that drifted one way is told with the way', () => {
  const g = game_with_kinds([0], [0]);
  const news = news_new();
  steps_east(news, 0, 3);
  news_notes(g, news, 0);
  assert.deepEqual(notes_of(g), [[MSG_TURN_MOVED, 0, WAY_E]]);
  assert.equal(walk_turn_moved({ ...status_new(), msg_a: 0, msg_b: WAY_E }), 'The Loikas moved east.');
});

test('a known kind that went every way spread out; an unknown one that did is not told', () => {
  const g = game_with_kinds([0, 2], [0]);
  const news = news_new();
  for (const sp of [0, 2]) {
    news_moved(news, sp, ROW, ROW + 1);
    news_moved(news, sp, ROW + 1, ROW);
  }
  news_notes(g, news, 0);
  assert.deepEqual(notes_of(g), [[MSG_TURN_MOVED, 0, WAY_CLOSE]]);
  assert.equal(walk_turn_moved({ ...status_new(), msg_a: 0, msg_b: WAY_CLOSE }), 'The Loikas spread out.');
});

test('an unknown kind that drifted a way is told as unfamiliar creatures; a kind that moved once is not told', () => {
  const g = game_with_kinds([2, 0], [0]);
  const news = news_new();
  steps_east(news, 2, 2);
  steps_east(news, 0, 1);
  news_notes(g, news, 0);
  assert.deepEqual(notes_of(g), [[MSG_TURN_MOVED, -1, WAY_E]]);
  assert.equal(walk_turn_moved({ ...status_new(), msg_a: -1, msg_b: WAY_E }), 'Unfamiliar creatures moved east.');
});

test('a known kind comes before one that moved more, and the herd line stands before the fruit', () => {
  const g = game_with_kinds([2, 1], [1]);
  const news = news_new();
  steps_east(news, 2, 4);
  steps_east(news, 1, 2);
  news_notes(g, news, 2);
  assert.deepEqual(notes_of(g), [[MSG_TURN_MOVED, 1, WAY_E], [MSG_TURN_FRUIT, 2, 0]]);
});

test('with nothing to tell the turn is quiet', () => {
  const g = game_with_kinds([0], [0]);
  news_notes(g, news_new(), 0);
  assert.deepEqual(notes_of(g), [[MSG_TURN_QUIET, 0, 0]]);
});
