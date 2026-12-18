// The message plate waits under a box over the place (main-boxes.mjs boxes_show): the open menu and the haunt card hide it, the field leaves
// it. Run: node --test src/main-boxes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { MENU_WAIT_NONE } from './data/end.mjs';
import { game_new } from './state/game.mjs';
import { menu_build, menu_open, menu_close } from './ui/menu.mjs';
import { haunt_card_build } from './ui/haunt-card.mjs';
import { message_show, message_rect } from './ui/screen.mjs';
import { screens_fixture } from './ui/screens-fixture.mjs';
import { boxes_show } from './main-boxes.mjs';
import { SCREEN_FIELD, SCREEN_MENU } from './main-screen.mjs';

screens_fixture();
const pixels = new Uint8Array(450 * 600);
const cover = { pixels: () => pixels };
menu_build(cover);
haunt_card_build(cover);
const icon = { width: 1, height: 1, pixels: new Uint8Array(1), flip: 0 };
const icons = new Proxy({}, { get: () => icon });

function plate_h() {
  const rect = { x: 0, y: 0, w: 0, h: 0 };
  message_rect(rect);
  return rect.h;
}

test('a message plate is hidden while the menu is open and shows again on the field', () => {
  message_show('A storm passes', -1, 0);
  assert.ok(plate_h() > 0);
  menu_open(game_new(), 0, -1, MENU_WAIT_NONE);
  boxes_show(SCREEN_MENU, 0, icons);
  assert.equal(plate_h(), 0);
  menu_close();
  boxes_show(SCREEN_FIELD, 0, icons);
  message_show('A storm passes', -1, 0);   // the field's redraw says it again
  assert.ok(plate_h() > 0);
});
