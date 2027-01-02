// The check button held while it is a rest (owner idea 232): the rest repeats, each one the very press he would have made, and the hold
// stops by itself the moment anything is new. This file is only the rule of the stop; the platform repeats (platform/browser.mjs, the
// arrows' own path) and main-rest.mjs presses. Whole numbers.
import { CHECK_STILL, CHECK_KEEP, CHECK_KEEP_TO } from '../data/codes.mjs';
import { REST_GAPS_MS } from '../data/walk.mjs';

// The gap before repeat `count` (1 is the second rest, after the delay's own): quicker each time down to the last of the list.
export function rest_gap(count) {
  return REST_GAPS_MS[Math.min(count, REST_GAPS_MS.length - 1)];
}

// What the hold watches, as one number: the button, the part of day, the weather's level, the Shield and the Energy; -1 when the button is
// not a rest ("Keep still" in any of its forms). A camp rest the press began does not end the hold: the repeats wait while it runs, and
// the line it left is looked at in main-rest.mjs.
export function hold_sig(status, game) {
  if (status.check !== CHECK_STILL && status.check !== CHECK_KEEP && status.check !== CHECK_KEEP_TO) return -1;
  return (((status.check * 16 + status.part) * 4 + status.wx.lvl) * 256 + game.dock.exp_shield) * 65536 + game.hold.mat[0];
}
