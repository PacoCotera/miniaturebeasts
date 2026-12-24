// The check button held (input/rest-hold.mjs), kept out of main.mjs: the press, or one of its repeats, is the press he would have made.
// Returns 1 when the hold may go on: the press was a rest and nothing in it was new (a message, a part of day, the Shield, the Energy,
// the button changing, a card). Any other press, and a tap, is as it was. A repeat while the keys wait is skipped, not made, and a
// repeat starts no Wait ripple (the first rest's, if still running, finishes).
import { platform_now } from './platform/browser.mjs';
import { fx_keys_wait } from './main-fx.mjs';
import { card_is_up } from './ui/card.mjs';
import { boot_active } from './main-boot.mjs';
import { wipe_quiet } from './main-wipe.mjs';
import { rest_gap, rest_is, rest_snap, rest_goes } from './input/rest-hold.mjs';
import { REST_DELAY_MS } from './data/walk.mjs';

const was = { check: 0, part: 0, shield: 0, energy: 0 };

function rest_press(play, status, key, mode, on_key) {
  if (mode === 1 && fx_keys_wait(play.game, platform_now()) === 1) return 1;
  const rest = play.ready && !play.peeking && boot_active() === 0 && card_is_up() === 0 && rest_is(status) === 1;
  if (rest) rest_snap(status, play.game, was);
  wipe_quiet(mode);
  on_key(key);
  wipe_quiet(0);
  return rest && rest_goes(status, play.game, was, card_is_up()) ? 1 : 0;
}

// What the platform's held check button repeats with (platform_keys' arrows.rest): the delay, the gap before each repeat, the step.
export function rest_hold(play, status, on_key) {
  return { delay: REST_DELAY_MS, every: rest_gap, on_step: (key, mode) => rest_press(play, status, key, mode, on_key), on_up: () => {} };
}
