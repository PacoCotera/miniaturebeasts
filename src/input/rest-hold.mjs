// The check button held while it is a rest (owner idea 232): the rest repeats, each one the very press he would have made, and the hold
// stops by itself the moment anything is new. This file is only the rule of the stop; the platform repeats (platform/browser.mjs, the
// arrows' own path) and main.mjs presses. Whole numbers.
import { CHECK_STILL, CHECK_KEEP, CHECK_KEEP_TO, MSG_NOTHING_MOVING } from '../data/codes.mjs';
import { REST_GAPS_MS } from '../data/walk.mjs';

// The gap before repeat `count` (1 is the second rest, after the delay's own): quicker each time down to the last of the list.
export function rest_gap(count) {
  return REST_GAPS_MS[Math.min(count, REST_GAPS_MS.length - 1)];
}

// Is the button, as drawn, a rest ("Keep still" in any of its forms)?
export function rest_is(status) {
  return status.check === CHECK_STILL || status.check === CHECK_KEEP || status.check === CHECK_KEEP_TO ? 1 : 0;
}

// What the hold watches: the button, the part of day, the Shield and the Energy.
export function rest_snap(status, game, out) {
  out.check = status.check;
  out.part = status.part;
  out.shield = game.dock.exp_shield;
  out.energy = game.hold.mat[0];
  return out;
}

// After a press that began from `was`: does the hold go on? Only while nothing is new: the button is the same rest, the message is the
// plain rest line (or none), no card or rest at camp is running, and the part, the Shield and the Energy stand.
export function rest_goes(status, game, was, card_up) {
  return card_up === 0 && game.rest.on === 0 && rest_is(status) === 1 &&
    (status.msg_kind === MSG_NOTHING_MOVING || status.msg_kind === 0) &&
    status.check === was.check && status.part === was.part &&
    game.dock.exp_shield === was.shield && game.hold.mat[0] === was.energy ? 1 : 0;
}
