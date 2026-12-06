// The wipe and Wait's ripple as the page starts and paints them (main-wipe.mjs): a press that changes the screen wipes, opening or
// shutting the menu does not, a Wait ripples while an expedition is out, reduced motion has neither, and the cover carries the dither
// and goes off after.
// Run: node --test src/main-wipe.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { VIEW_W, VIEW_H, COVER_CLEAR } from './data/walk.mjs';
import { PHASE_PLACE, PHASE_START } from './data/expedition.mjs';
import { MENU_WAIT_NONE } from './data/end.mjs';
import { game_new, game_set_phase, game_count_wait } from './state/game.mjs';
import { riding_build, riding_open, riding_close } from './ui/riding.mjs';
import { menu_build, menu_open, menu_close, menu_show } from './ui/menu.mjs';
import { wipe_level, ripple_top } from './ui/wipe.mjs';
import { screens_fixture, hud_pieces, page_art } from './ui/screens-fixture.mjs';
import { wipe_build, wipe_before, wipe_after, wipe_paint } from './main-wipe.mjs';

const log = screens_fixture();
const pixels = new Uint8Array(VIEW_W * VIEW_H);
const cover = { pixels: () => pixels };
riding_build(hud_pieces, page_art);
menu_build(cover);
wipe_build(cover);
const icon = { width: 1, height: 1, pixels: new Uint8Array(1), flip: 0 };
const icons = new Proxy({}, { get: () => icon });
const painted = () => pixels.filter((n) => n !== COVER_CLEAR).length;
const covered = () => log.filter((call) => call.name === 'obj_set_pos').at(-1).args[2];   // the cover's last place: y

const place = () => {
  const game = game_new();
  game_set_phase(game, PHASE_PLACE);
  return game;
};

test('a press that opens another screen wipes; the one that shuts it wipes again', () => {
  const game = place();
  wipe_before(game);
  riding_open();
  wipe_after(game, 1000, 1);
  assert.equal(wipe_level(1000), 16);
  wipe_before(game);
  riding_close();
  wipe_after(game, 5000, 1);
  assert.equal(wipe_level(5000), 16);
});

test('opening the menu over the field, and shutting it, is no change of screen', () => {
  const game = place();
  wipe_before(game);
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  wipe_after(game, 20000, 1);
  assert.equal(wipe_level(20000), 0);
  wipe_before(game);
  menu_close();
  wipe_after(game, 30000, 1);
  assert.equal(wipe_level(30000), 0);
});

test('reduced motion has no wipe and no ripple', () => {
  const game = place();
  wipe_before(game);
  riding_open();
  game_count_wait(game);
  wipe_after(game, 40000, 0);
  assert.equal(wipe_level(40000), 0);
  assert.equal(ripple_top(40000), -1);
  riding_close();
});

test('a Wait ripples while an expedition is out and not on the start map', () => {
  const game = place();
  wipe_before(game);
  game_count_wait(game);
  wipe_after(game, 50000, 1);
  assert.ok(ripple_top(50000) >= 0);
  const start = game_new();
  game_set_phase(start, PHASE_START);
  wipe_before(start);
  game_count_wait(start);
  wipe_after(start, 60000, 1);
  assert.equal(ripple_top(60000), -1);
});

test('the cover carries the sweep while it runs and goes off the screen after', () => {
  const game = place();
  wipe_before(game);
  riding_open();
  wipe_after(game, 70000, 1);
  wipe_paint(70050);
  assert.ok(painted() > 0, 'the dither is on the cover');
  assert.ok(covered() < 600, 'and the cover is over the view');
  wipe_paint(70300);
  assert.equal(covered(), 600, 'a sweep over: the cover is off the screen');
  riding_close();
});

test('a sweep over an open menu leaves the menu\'s box on the cover', () => {
  const game = place();
  menu_open(game, 0, -1, MENU_WAIT_NONE);
  menu_show(true, icons);
  const box = painted();
  wipe_before(game);
  game_count_wait(game);
  wipe_after(game, 80000, 1);
  wipe_paint(80050);
  assert.ok(painted() >= box, 'the box is still there under the ripple');
  menu_close();
});
