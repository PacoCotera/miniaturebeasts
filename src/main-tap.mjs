// A tap on the screen, kept out of main.mjs: on a row of the open menu it chooses it (the ring moves there and ✓ is pressed, as one key
// press through on_key); on a tab of the Log, the Case or Riding it turns to that page (tab_press, main-keys.mjs),
// as a key does, once the keys are not waiting. play is main's record of the game in play (main-scene.mjs); on_changed is called when
// the game changed (write it and draw it).
import { platform_element, platform_now, platform_taps } from './platform/browser.mjs';
import { fx_keys_wait } from './main-fx.mjs';
import { tab_press } from './main-keys.mjs';
import { screen_up, SCREEN_MENU } from './main-screen.mjs';
import { menu_row_at, menu_sel_set } from './ui/menu.mjs';
import { KEY_CONFIRM } from './input/keys.mjs';

export function tap_open(play, on_key, on_changed, frozen) {
  platform_taps(platform_element('screen'), (x, y) => {
    if (!play.ready || frozen() === 1 || fx_keys_wait(play.game, platform_now()) === 1) return;
    if (screen_up() === SCREEN_MENU) {
      const row = menu_row_at(x, y);
      if (row >= 0) { menu_sel_set(row); on_key(KEY_CONFIRM); }
      return;
    }
    if (tab_press(play.game, x, y) === 1) on_changed();
  });
}
