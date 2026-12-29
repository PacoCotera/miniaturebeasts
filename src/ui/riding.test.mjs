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
import { screens_fixture, said_since, hud_pieces, page_art, riding_pics } from './screens-fixture.mjs';
import { dock_mibi_add, dock_carry_add } from '../state/dock.mjs';
import { WORD_SPECIES } from '../data/species-words.mjs';
import { SP_LOIKA, SP_RUPAR, SP_UNTUVA, SP_WICKLE } from '../data/species.mjs';
import {
  WORD_RIDING_NOBODY, WORD_RIDING_TAKE, WORD_RIDING_HEEL, WORD_RIDING_HELP, WORD_RIDING_NO_HEEL, WORD_RIDING_YOUNG_ONE, WORD_RIDING_YOUNG_MANY, WORD_RIDING_YOUNG_SHORT,
} from '../data/riding-words.mjs';

const log = screens_fixture();
riding_build(hud_pieces, page_art, riding_pics);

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

// A game whose Station holds mibis of these kinds (all taken along), the first of them the partner when grown.
function game_with(kinds, grown) {
  const game = game_new();
  kinds.forEach((sp, i) => {
    dock_mibi_add(game.dock, 100 + i, sp, 1);
    game.dock.mibi_grow_at[i] = grown ? 1 : 0;
    dock_carry_add(game.dock, 100 + i);
  });
  game.partner = grown ? 0 : -1;
  return game;
}

function shown(game) {
  riding_open();
  const from = log.length;
  riding_show(new Uint8Array(450 * 600), game);
  return said_since(log, from);
}

test('a partner with two young along: her kind, where she is, her one help, the young ones by name', () => {
  const words = shown(game_with([SP_RUPAR, SP_LOIKA, SP_UNTUVA], true));
  assert.ok(words.includes('a Rupar'));
  assert.ok(words.includes(WORD_RIDING_HEEL));
  assert.ok(words.join(' ').includes(WORD_RIDING_HELP[SP_RUPAR]), 'the help wraps in the right column but says all of it');
  assert.ok(words.includes(WORD_SPECIES[SP_LOIKA]) && words.includes(WORD_SPECIES[SP_UNTUVA]), 'unnamed young: their kinds');
  assert.ok(!words.includes(WORD_RIDING_NOBODY));
});

test('a Wickle has her hiding line and none of another kind', () => {
  const words = shown(game_with([SP_WICKLE], true));
  assert.ok(words.includes('a Wickle'));
  assert.equal(WORD_RIDING_HELP[SP_WICKLE], 'hiding you in long grass');
  assert.ok(!words.join(' ').includes('digging'));
});

test('nobody along but the Station holds mibis: Nobody is with you; with none at the Station, the first days', () => {
  const game = game_with([SP_LOIKA], true);
  game.dock.carried_n = 0;
  game.partner = -1;
  const words = shown(game);
  assert.ok(words.includes(WORD_RIDING_NOBODY) && words.includes(WORD_RIDING_TAKE));
  assert.ok(!words.includes(WORD_RIDING_NONE));
});

test('young ones along and none grown: no one is at her heel, the young ones ride', () => {
  const words = shown(game_with([SP_LOIKA, SP_RUPAR], false));
  assert.ok(words.includes(WORD_RIDING_NO_HEEL));
  assert.ok(words.includes(WORD_SPECIES[SP_RUPAR]));
  assert.ok(words.includes(WORD_RIDING_YOUNG_MANY));
  assert.ok(shown(game_with([SP_LOIKA], false)).includes(WORD_SPECIES[SP_LOIKA] + WORD_RIDING_YOUNG_ONE));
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
