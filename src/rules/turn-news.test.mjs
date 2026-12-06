// Unit tests of rules/turn-news.mjs: which lines the night's turn tells, in which order, and what the composer says of them.
// Run: node --test src/rules/turn-news.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { news_new, news_moved, news_charged, news_young, news_notes, kinds_of } from './turn-news.mjs';
import { game_new, game_set_world } from '../state/game.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { status_new } from './status.mjs';
import { walk_turn_moved, walk_turn_young } from '../ui/walk-lines.mjs';
import { MAP_W, MAP_CELLS } from '../data/expedition.mjs';
import { ROAM_FIELDS, ROAM_F_KIND } from '../data/seed-file.mjs';
import { MSG_TURN_MOVED, MSG_TURN_STORM, MSG_TURN_YOUNG, MSG_TURN_FRUIT, MSG_TURN_QUIET } from '../data/codes.mjs';
import { WAY_E, WAY_CLOSE } from '../data/walk.mjs';

const ROW = 5 * MAP_W;
const TURN_PLACE_WOOD = 3;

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

// A game on a realm of meadow (and one wood cell at 40) with the storm's cells charged in `cells` and `marked` cells marked.
function storm_game(cells, marked) {
  const g = game_with_kinds([0], [0]);
  const size = MAP_CELLS;
  Object.assign(g.world.realm, { land: new Uint8Array(size), pass: new Uint8Array(size).fill(1), edge: new Uint8Array(2 * size) });
  g.world.realm.land[40] = TURN_PLACE_WOOD;
  const news = news_new();
  cells.forEach((cell) => news_charged(news, cell));
  news.marked_n = marked;
  return { g, news };
}

test('the storm charged stones: said once, said again when it moved, silent when it stayed', () => {
  const first = storm_game([40], 1);
  news_notes(first.g, first.news, 0);
  assert.deepEqual(notes_of(first.g), [[MSG_TURN_STORM, TURN_PLACE_WOOD, 0]]);
  assert.equal(first.g.weather.last_storm, TURN_PLACE_WOOD + 1);
  const again = storm_game([40], 1);
  again.g.weather.last_storm = TURN_PLACE_WOOD + 1;
  news_notes(again.g, again.news, 0);
  assert.deepEqual(notes_of(again.g), [[MSG_TURN_QUIET, 0, 0]]);
  const moved = storm_game([60], 1);
  moved.g.weather.last_storm = TURN_PLACE_WOOD + 1;
  news_notes(moved.g, moved.news, 0);
  assert.deepEqual(notes_of(moved.g), [[MSG_TURN_STORM, 0, 1]]);
  assert.equal(moved.g.weather.last_storm, 1);
});

test('a stormy turn that charged nothing keeps what was said; a turn with no storm forgets it', () => {
  const kept = storm_game([], 2);
  kept.g.weather.last_storm = TURN_PLACE_WOOD + 1;
  news_notes(kept.g, kept.news, 0);
  assert.equal(kept.g.weather.last_storm, TURN_PLACE_WOOD + 1);
  const none = storm_game([], 0);
  none.g.weather.last_storm = TURN_PLACE_WOOD + 1;
  news_notes(none.g, none.news, 0);
  assert.equal(none.g.weather.last_storm, 0);
  assert.deepEqual(notes_of(none.g), [[MSG_TURN_QUIET, 0, 0]]);
});

test('the lines stand herd, storm, fruit', () => {
  const g = storm_game([40], 1).g;
  const news = news_new();
  steps_east(news, 0, 2);
  news_charged(news, 40);
  news.marked_n = 1;
  news_notes(g, news, 3);
  assert.deepEqual(notes_of(g).map((note) => note[0]), [MSG_TURN_MOVED, MSG_TURN_STORM, MSG_TURN_FRUIT]);
});

test('a young one is told where it came, by its kind when known, and only while the turn has room', () => {
  const known = storm_game([], 0);
  news_young(known.news, 0, 40);
  news_young(known.news, 2, 60);   // only the first is told
  news_notes(known.g, known.news, 0);
  assert.deepEqual(notes_of(known.g), [[MSG_TURN_YOUNG, 0, TURN_PLACE_WOOD]]);
  assert.equal(walk_turn_young({ ...status_new(), msg_a: 0, msg_b: TURN_PLACE_WOOD }), 'Young Loikas appeared in the woods.');
  assert.equal(walk_turn_young({ ...status_new(), msg_a: -1, msg_b: 5 }), 'Young creatures appeared near the cliff.');
  const unknown = storm_game([], 0);
  news_young(unknown.news, 2, 60);
  news_notes(unknown.g, unknown.news, 0);
  assert.deepEqual(notes_of(unknown.g), [[MSG_TURN_YOUNG, -1, 0]]);
  const full = storm_game([40], 1);
  steps_east(full.news, 0, 2);
  news_young(full.news, 0, 40);
  news_notes(full.g, full.news, 4);
  assert.deepEqual(notes_of(full.g).map((note) => note[0]), [MSG_TURN_MOVED, MSG_TURN_STORM, MSG_TURN_FRUIT]);
});

test('with nothing to tell the turn is quiet', () => {
  const g = game_with_kinds([0], [0]);
  news_notes(g, news_new(), 0);
  assert.deepEqual(notes_of(g), [[MSG_TURN_QUIET, 0, 0]]);
});
