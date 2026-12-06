// The Riding page and the top bar's two forms: the page's keys, the words it puts, and a title bar that gives its words the room that is left.
// Run: node --test src/ui/riding.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_BACK, ACT_CASE, ACT_LEFT, ACT_UP } from '../data/codes.mjs';
import { WORD_RIDING_TITLE } from '../data/log-words.mjs';
import { WORD_RIDING_NONE } from '../data/riding-words.mjs';
import {
  riding_build, riding_open, riding_close, riding_is_open, riding_key, riding_show, RIDING_BACK, RIDING_CASE, RIDING_STAY,
} from './riding.mjs';
import { topbar_make, topbar_title, topbar_case } from './topbar.mjs';
import { game_new } from '../state/game.mjs';
import { screens_fixture, said_since, hud_pieces, page_art } from './screens-fixture.mjs';

const log = screens_fixture();
riding_build(hud_pieces, page_art);

test('← and the Case key leave the page, ◀ turns to the Case, the others change nothing', () => {
  assert.equal(riding_key(ACT_BACK), RIDING_BACK);
  assert.equal(riding_key(ACT_CASE), RIDING_BACK);
  assert.equal(riding_key(ACT_LEFT), RIDING_CASE);
  assert.equal(riding_key(ACT_UP), RIDING_STAY);
});

test('the page opens and closes', () => {
  riding_open();
  assert.equal(riding_is_open(), 1);
  riding_close();
  assert.equal(riding_is_open(), 0);
});

test('the page names its title and says nothing rides along', () => {
  riding_open();
  const from = log.length;
  riding_show(new Uint8Array(450 * 600), game_new());
  const words = said_since(log, from);
  assert.ok(words.includes(WORD_RIDING_TITLE));
  assert.ok(words.includes(WORD_RIDING_NONE));
});

test('a title bar keeps the long form of its words when there is room, else the shorter, else a clipped one', () => {
  const bar = topbar_make(0, hud_pieces);
  const forms = ['storm start', 'storm'];
  const said = (title) => {
    const from = log.length;
    topbar_title(bar, title, forms, 1);
    return said_since(log, from);
  };
  assert.deepEqual(said('Expedition 2'), ['Expedition 2', 'T1', 'storm start']);
  assert.equal(said('x'.repeat(28))[2], 'storm');
  assert.equal(said('x'.repeat(36))[2].endsWith('…'), true);
  const from = log.length;
  topbar_case(bar, 'The Case', 'dusk');
  assert.deepEqual(said_since(log, from), ['The Case', 'dusk', '']);
});
