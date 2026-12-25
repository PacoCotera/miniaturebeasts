// A tap on the screen, kept out of main.mjs: on a tab of the Log, the Case or Riding it turns to that page (tab_press, main-keys.mjs),
// as a key does, once the keys are not waiting. play is main's record of the game in play (main-scene.mjs); on_changed is called when
// the game changed (write it and draw it).
import { platform_element, platform_now, platform_taps } from './platform/browser.mjs';
import { fx_keys_wait } from './main-fx.mjs';
import { dock_frozen } from './rules/dock.mjs';
import { tab_press } from './main-keys.mjs';

export function tap_open(play, on_changed) {
  platform_taps(platform_element('screen'), (x, y) => {
    if (!play.ready || dock_frozen(play.game) === 1 || fx_keys_wait(play.game, platform_now()) === 1) return;
    if (tab_press(play.game, x, y) === 1) on_changed();
  });
}
