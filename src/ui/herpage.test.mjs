// Her page: the pad turns to the other Loikas met, round, and the page says her name, her place in the order met, where she keeps and where her
// pod is. Run: node --test src/ui/herpage.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_LEFT, ACT_RIGHT, ACT_UP } from '../data/codes.mjs';
import { HER_POD_BED, HER_POD_NONE } from '../data/her.mjs';
import { WORD_HER_KEEPS, WORD_HER_COUNT } from '../data/her-words.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { game_new } from '../state/game.mjs';
import { night_met_add } from '../state/night.mjs';
import { her_record_new } from '../rules/her.mjs';
import { herpage_build, herpage_open, herpage_close, herpage_is_open, herpage_id, herpage_key, herpage_show } from './herpage.mjs';
import { screens_fixture, said_since, hud_pieces, page_art } from './screens-fixture.mjs';

const log = screens_fixture();
herpage_build(page_art, hud_pieces);

// A game that has met the Loikas with these realm ids, in this order, named by the numbers 1, 2, 3.
function game_met(ids) {
  const game = game_new();
  ids.forEach((id, k) => night_met_add(game.night, id, k + 1));
  return game;
}

test('her page opens on the Loika it is given and closes', () => {
  herpage_open(5);
  assert.equal(herpage_is_open(), 1);
  assert.equal(herpage_id(), 5);
  herpage_close();
  assert.equal(herpage_is_open(), 0);
});

test('◀ and ▶ turn to the Loika met before and after, round, and the other keys do not turn it', () => {
  const game = game_met([4, 7, 9]);
  herpage_open(7);
  assert.equal(herpage_key(game, ACT_RIGHT), 1);
  assert.equal(herpage_id(), 9);
  assert.equal(herpage_key(game, ACT_RIGHT), 1);
  assert.equal(herpage_id(), 4, 'after the last, the first');
  assert.equal(herpage_key(game, ACT_LEFT), 1);
  assert.equal(herpage_id(), 9, 'before the first, the last');
  assert.equal(herpage_key(game, ACT_UP), 0);
});

test('with only one Loika met there is nowhere to turn', () => {
  const game = game_met([4]);
  herpage_open(4);
  assert.equal(herpage_key(game, ACT_RIGHT), 0);
  assert.equal(herpage_key(game, ACT_LEFT), 0);
});

test('the page says her name, which of those met she is, and where she keeps', () => {
  const rec = her_record_new();
  rec.id = 4;
  rec.name_no = 2;
  rec.n = 3;
  rec.at = 2;
  rec.keep_n = 1;
  rec.keep_haunt[0] = 1;
  rec.keep_parts[0] = 0b11;   // the first two parts of the day
  rec.pod = HER_POD_BED;
  const from = log.length;
  herpage_show(rec, 1);
  const said = said_since(log, from);
  assert.ok(said.includes(loika_name_of(2)));
  assert.ok(said.includes(2 + WORD_HER_COUNT + 3));
  assert.ok(said.includes(WORD_HER_KEEPS));
  assert.ok(said.some((words) => words.includes('dawn, morning')), 'the parts she keeps there, in the day’s order');
});

test('a Loika with no pod and no haunt says nothing of where she keeps', () => {
  const rec = her_record_new();
  rec.name_no = 1;
  rec.pod = HER_POD_NONE;
  const from = log.length;
  herpage_show(rec, 0);
  const said = said_since(log, from);
  assert.equal(said.includes(WORD_HER_KEEPS), false);
  assert.equal(said.includes(WORD_HER_COUNT), false);
});
