// The Log: it opens on the latest day with the last entries in view, ▲▼ move the mark from entry to entry and over to the next page, ✓ opens
// the one met, ← and ▶ leave. Run: node --test src/ui/log.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_UP, ACT_DOWN, ACT_RIGHT, ACT_BACK, ACT_CONFIRM, ACT_LEFT } from '../data/codes.mjs';
import { BOOK_MET, BOOK_FED, FROM_FLAG } from '../data/log.mjs';
import { WORD_LOG_DAY, WORD_LOG_EMPTY } from '../data/log-words.mjs';
import { WORD_LOG_NOBODY } from '../data/her-kind-words.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { game_new, game_set_phase } from '../state/game.mjs';
import { book_add } from '../state/book.mjs';
import { night_met_add } from '../state/night.mjs';
import { TUIKIS_NAMES } from '../data/loika-names.mjs';
import { log_build, row_text, row_wrap,
  log_open, log_close, log_key, log_show, log_is_open, log_her, LOG_BACK, LOG_CASE, LOG_HER } from './log.mjs';
import { screens_fixture, said_since, hud_pieces, page_art } from './screens-fixture.mjs';

const log = screens_fixture();
log_build(hud_pieces, page_art);
const view = new Uint8Array(450 * 600);

// A game whose book holds `days` pages of `per_day` entries each; the first entry of every page is about a Loika met (who 4).
function game_with_book(days, per_day) {
  const game = game_new();
  night_met_add(game.night, 4, 1);   // a Loika
  for (let day = 1; day <= days; day++) {
    for (let k = 0; k < per_day; k++) book_add(game.book, {
      kind: k === 0 ? BOOK_MET : BOOK_FED, day, turn: day, part: 1, land: 0, atlas: game.trip.atlas, from: FROM_FLAG, who: 4,
    });
  }
  return game;
}

test('the Log opens on the latest day with nothing marked, and ← and ▶ leave it', () => {
  const game = game_with_book(2, 2);
  log_open(game);
  assert.equal(log_is_open(), 1);
  assert.equal(log_key(game, ACT_BACK), LOG_BACK);
  assert.equal(log_key(game, ACT_RIGHT), LOG_CASE);
  log_close();
  assert.equal(log_is_open(), 0);
});

test('✓ opens the wild one a marked entry is about, and does nothing on an entry that is not about one', () => {
  const game = game_with_book(1, 2);
  log_open(game);
  log_key(game, ACT_UP);
  assert.equal(log_key(game, ACT_CONFIRM), LOG_HER, 'the first entry is a met one');
  assert.equal(log_her(), 4);
  log_open(game);
  log_key(game, ACT_UP);
  log_key(game, ACT_DOWN);
  assert.equal(log_key(game, ACT_CONFIRM), 0, 'the second is a feeding, about no one in the page');
});

test('✓ opens no page for a row written in another land: the Log is the realm\'s, her page is the land\'s he is in', () => {
  const game = game_with_book(1, 2);
  game.trip.atlas = 11;   // he walked on into the Cliffs
  log_open(game);
  log_key(game, ACT_UP);
  assert.equal(log_key(game, ACT_CONFIRM), 0, 'the Meadows\' met row stays in the Log, with no page');
});

test('a row reads the name and kind it kept, whatever the land in play holds for that id', () => {
  const game = game_with_book(1, 2);   // who 4 is a Loika in the tables in play
  game.book.name[0] = 256 + 1;         // the row kept a Tuikis' name
  assert.equal(row_text(game, 0), 'A Tuikis keeps to her stones. You call this one ' + TUIKIS_NAMES[0] + '.');
  game.book.name[0] = 0;               // an old row kept none: it reads from the tables in play, as before
  assert.equal(row_text(game, 0).includes(TUIKIS_NAMES[0]), false);
});

test('a met Tuikis reads "You call this one <name>." and ✓ opens her page', () => {
  const game = game_with_book(1, 2);
  night_met_add(game.night, 200, 256 + 1);   // the first of the Tuikis names
  game.book.who[0] = 200;
  assert.equal(row_text(game, 0), 'A Tuikis keeps to her stones. You call this one ' + TUIKIS_NAMES[0] + '.');
  const lines = ['A Tuikis keeps to her stones.', 'You call this one ' + TUIKIS_NAMES[0] + '.'];
  assert.deepEqual(row_wrap(game, 0, 362, 3), lines, 'the name line starts its own line');
  log_open(game);
  log_key(game, ACT_UP);
  assert.equal(log_key(game, ACT_CONFIRM), LOG_HER);   // a Tuikis keeps a round, so she has a page
});

test('▲ and ▼ walk the marks and then the days: down past the last entry turns to the next page, up past the first to the page before', () => {
  const game = game_with_book(2, 2);
  log_open(game);
  log_key(game, ACT_UP);   // the page of day 2: marks its first entry
  log_key(game, ACT_UP);   // above the first entry: the page of day 1, nothing marked
  const earlier = log.length;
  log_show(view, game);
  assert.ok(said_since(log, earlier).includes(WORD_LOG_DAY + 1), 'the page of day 1 is on the screen');
  log_key(game, ACT_DOWN);
  log_key(game, ACT_DOWN);
  log_key(game, ACT_DOWN);   // past the last entry of day 1: day 2
  const later = log.length;
  log_show(view, game);
  assert.ok(said_since(log, later).includes(WORD_LOG_DAY + 2));
});

test('a page whose entries do not all fit shows the last ones and scrolls the first back in view as the mark goes up', () => {
  const game = game_with_book(1, 12);
  log_open(game);
  const from = log.length;
  log_show(view, game);
  const bottom = said_since(log, from).length;
  for (let k = 0; k < 11; k++) log_key(game, ACT_UP);
  const top_from = log.length;
  log_show(view, game);
  assert.ok(said_since(log, top_from).length > 0 && bottom > 0, 'both ends of the page draw');
  assert.equal(log_key(game, ACT_LEFT), 0, 'a key the Log does not use changes nothing');
});

test('the Log in a place shows today’s page, even before anything is written on it', () => {
  const game = game_with_book(1, 1);
  game_set_phase(game, PHASE_PLACE);
  game.exp_n = 3;
  log_open(game);
  const from = log.length;
  log_show(view, game);
  assert.ok(said_since(log, from).includes(WORD_LOG_DAY + 3), 'a page for day 3');
});

test('a book with no entry shows the empty page', () => {
  const game = game_new();
  log_open(game);
  const from = log.length;
  log_show(view, game);
  assert.ok(said_since(log, from).includes(WORD_LOG_NOBODY), 'a new game: nobody listed');
  assert.equal(log_key(game, ACT_DOWN), 0);
});

test('a book with no entry still says "Nothing written yet" when someone is listed', () => {
  const game = game_new();
  night_met_add(game.night, 4, 1);
  game.night.earned[4] = 1;   // she ate from his hand
  log_open(game);
  const from = log.length;
  log_show(view, game);
  assert.ok(said_since(log, from).includes(WORD_LOG_EMPTY));
});

test('the head line counts the record the mark is on among all the Log’s records, and nothing when the Log is empty', () => {
  const game = game_with_book(2, 3);
  log_open(game);
  const said_now = (g = game) => { const from = log.length; log_show(view, g); return said_since(log, from); };
  assert.ok(said_now().includes(' · 4 of 6'), 'the page of day 2 opens on its first entry: 4 of 6');
  log_key(game, ACT_DOWN);
  assert.ok(said_now().includes(' · 5 of 6'), 'the count follows the mark');
  log_key(game, ACT_UP);
  log_key(game, ACT_UP);
  log_key(game, ACT_UP);   // above the first entry of day 2: the page of day 1, first entry
  assert.ok(said_now().includes(' · 1 of 6'), 'the total is the whole Log’s, not the page’s');
  const empty = game_new();
  log_open(empty);
  const words = said_now(empty); assert.ok(!words.some((w) => String(w).includes(' of ')), JSON.stringify(words));
});
