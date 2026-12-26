// The check button held while it is a rest (owner idea 232): the rest repeats, each one the very press he would have made, and the hold
// stops by itself the moment anything is new. This file is only the rule of the stop; the platform repeats (platform/browser.mjs, the
// arrows' own path) and main-rest.mjs presses. Whole numbers.
import { CHECK_STILL, CHECK_KEEP, CHECK_KEEP_TO, MSG_NONE, MSG_NOTHING_MOVING, MSG_WAIT_WORDS } from '../data/codes.mjs';
import { REST_GAPS_MS } from '../data/walk.mjs';

// The gap before repeat `count` (1 is the second rest, after the delay's own): quicker each time down to the last of the list.
export function rest_gap(count) {
  return REST_GAPS_MS[Math.min(count, REST_GAPS_MS.length - 1)];
}

// What the hold watches, as one number: the button, the part of day, the weather's level, the Shield and the
// Energy; -1 when the button is not a rest
// ("Keep still" in any of its forms). `after` is 1 for the look after a press: then the message must also be a rest's own quiet
// line (the plain rest line, what the wait changed in sight, or none) and no rest at camp may be running, else -1.
export function rest_sig(status, game, after) {
  const rest = status.check === CHECK_STILL || status.check === CHECK_KEEP || status.check === CHECK_KEEP_TO;
  const plain = status.msg_kind === MSG_NOTHING_MOVING || status.msg_kind === MSG_WAIT_WORDS || status.msg_kind === MSG_NONE;
  if (!rest || (after === 1 && (!plain || game.rest.on === 1))) return -1;
  return (((status.check * 16 + status.part) * 4 + status.wx.lvl) * 256 + game.dock.exp_shield) * 65536 + game.hold.mat[0];
}
