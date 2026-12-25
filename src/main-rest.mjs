// The check button held (input/rest-hold.mjs), kept out of main.mjs: the press, or one of its repeats, is the press he would have made.
// Returns 1 when the hold may go on: the press was a rest and nothing in it was new (a message, a part of day, the Shield, the Energy,
// the button changing, a card). Any other press, and a tap, is as it was. A repeat while the keys wait is skipped, not made, and a
// repeat starts no Wait ripple (the first rest's, if still running, finishes).
import { platform_now } from './platform/browser.mjs';
import { fx_keys_wait } from './main-fx.mjs';
import { screen_hold, HOLD_PEEK } from './main-screen.mjs';
import { wipe_quiet } from './main-wipe.mjs';
import { rest_gap, rest_sig } from './input/rest-hold.mjs';
import { REST_DELAY_MS } from './data/walk.mjs';

// The field is the screen, no boot screen or card is up (screen_hold says so): then the press is looked at before and after.
function rest_press(play, status, key, mode, on_key) {
  if (mode === 1 && fx_keys_wait(play.game, platform_now()) === 1) return 1;
  const sig = screen_hold(play) === HOLD_PEEK ? rest_sig(status, play.game, 0) : -1;
  wipe_quiet(mode);
  on_key(key);
  wipe_quiet(0);
  return sig >= 0 && screen_hold(play) === HOLD_PEEK && rest_sig(status, play.game, 1) === sig ? 1 : 0;
}

// What the platform's held check button repeats with (platform_keys' arrows.rest): the delay, the gap before each repeat, the step.
export function rest_hold(play, status, on_key) {
  return { delay: REST_DELAY_MS, every: rest_gap, on_step: (key, mode) => rest_press(play, status, key, mode, on_key), on_up: () => {} };
}
