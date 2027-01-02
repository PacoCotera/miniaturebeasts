// The check button held (input/rest-hold.mjs), kept out of main.mjs: the press, or one of its repeats, is the press he would have made.
// Returns 1 when the hold may go on: the press was a rest and nothing in it was new (a message, a part of day, the Shield, the Energy,
// the button changing, a card). The first press of a hold that begins on "Face the pod" is the turn; the hold goes on when the button
// then reads a rest word. Any other press, and a tap, is as it was. A repeat while the keys wait is skipped, not made, and a
// repeat starts no Wait ripple (the first rest's, if still running, finishes).
import { platform_now } from './platform/browser.mjs';
import { fx_keys_wait } from './main-fx.mjs';
import { screen_hold, HOLD_PEEK } from './main-screen.mjs';
import { wipe_quiet } from './main-wipe.mjs';
import { rest_gap, hold_sig } from './input/rest-hold.mjs';
import { REST_QUIET, REST_KEPT_LOUD, REST_EASE_LOST } from './rules/wait.mjs';
import { MSG_KEPT, MSG_EASE_SAY, CHECK_FACE_POD } from './data/codes.mjs';
import { REST_DELAY_MS } from './data/walk.mjs';

// What the hold watches now (hold_sig), or -1: the field is not the screen (screen_hold: a boot screen, a card, the map, the Watching
// screen) or, in the look `after` a press (1), the line standing is not one of the sets in rules/wait.mjs: the lines that only tell
// what the creatures or the weather do.
function rest_look(play, status, after) {
  const kind = status.msg_kind;
  const kept = kind === MSG_KEPT && !REST_KEPT_LOUD.has(status.msg_a);
  const ease = kind === MSG_EASE_SAY && !REST_EASE_LOST.has(status.msg_b);
  const quiet = after === 0 || REST_QUIET.has(kind) || kept || ease;
  return screen_hold(play) === HOLD_PEEK && quiet ? hold_sig(status, play.game) : -1;
}

// A camp rest the hold's own press began runs on by frames while the repeats wait (fx_keys_wait). When it has ended (`hold.ends` moved),
// the hold looks at what it left before the next press, as after a press: the part of day, the weather, the Shield, the Energy, the button,
// or a line that is not a quiet one ends the hold there (no press), with that line up to read. A repeat never presses a button that is no
// rest (the menu open after ←, the map): that ends the hold too. Returns 1 to wait, 0 to end, -1 to press.
function hold_repeat(hold) {
  const { play, status } = hold;
  if (fx_keys_wait(play.game, platform_now()) === 1) return 1;
  if (play.game.rest.ends !== hold.ends && rest_look(play, status, 1) !== hold.sig) return 0;
  return rest_look(play, status, 0) < 0 ? 0 : -1;
}

function hold_step(hold, key, mode) {
  const { play, status } = hold;
  const repeat = mode === 1 ? hold_repeat(hold) : -1;
  if (repeat >= 0) return repeat;
  const sig = rest_look(play, status, 0);
  const turn = mode === 0 && status.check === CHECK_FACE_POD;   // a hold that begins on "Face the pod": its first press is the turn
  wipe_quiet(mode);
  hold.on_key(key);
  wipe_quiet(0);
  hold.ends = play.game.rest.ends;
  hold.sig = sig >= 0 || turn ? rest_look(play, status, 1) : -1;
  return hold.sig >= 0 && (turn || hold.sig === sig) ? 1 : 0;   // after the turn the hold is taken from what the button reads now
}

// What the platform's held check button repeats with (platform_keys' arrows.rest): the delay, the gap before each repeat, the step.
export function rest_hold(play, status, on_key) {
  const hold = { play, status, on_key, sig: -1, ends: 0 };
  return { delay: REST_DELAY_MS, every: rest_gap, on_step: (key, mode) => hold_step(hold, key, mode), on_up: () => {} };
}
