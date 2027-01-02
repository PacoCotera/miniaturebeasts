// The check button held while it is a rest (owner idea 232): the rest repeats, each one the very press he would have made, and the hold
// stops by itself the moment anything is new. This file is only the rule of the stop; the platform repeats (platform/browser.mjs, the
// arrows' own path) and main-rest.mjs presses. Whole numbers.
import { CHECK_STILL, CHECK_KEEP, CHECK_KEEP_TO, MSG_NONE, MSG_NOTHING_MOVING, MSG_WAIT_WORDS, MSG_KEPT, MSG_EASE_SAY, MSG_HAB_TELL, MSG_HAB_BEAT,
  MSG_HAB_NOTE, MSG_BEAT_SAY, MSG_MEAL_EATING, MSG_MEAL_ATE, MSG_MEAL_AWAY, MSG_DREW_EATING, MSG_DREW_AWAY, MSG_ROUND_EAT, MSG_TURN_MOVED,
  MSG_TURN_STORM, MSG_TURN_YOUNG, MSG_TURN_QUIET, MSG_TURN_FRUIT, MSG_RAIN_LULL, MSG_PT_SETTLES, MSG_PT_BOUNCES } from '../data/codes.mjs';
import { KEEP_WARN, KEEP_PLATE, EASE_SAY_HEARD, EASE_SAY_STAYED, EASE_SAY_GONE } from '../data/ease.mjs';
import { REST_GAPS_MS } from '../data/walk.mjs';

// The gap before repeat `count` (1 is the second rest, after the delay's own): quicker each time down to the last of the list.
export function rest_gap(count) {
  return REST_GAPS_MS[Math.min(count, REST_GAPS_MS.length - 1)];
}

// Does the line standing only tell what the creatures or the weather do? Then the hold goes on. A line that gives him something (Data,
// a find, a keepsake, a settle, a pod or a prints to act on) and a warning (a strike, a lost plate, her ease lost, the habit lost) are not
// in the list: the hold stops with that line up to read. `Kept still` says why the rest ended (a = KEEP_*): a warning or a lost plate stops it.
export function rest_line_quiet(status) {
  switch (status.msg_kind) {
    case MSG_NONE: case MSG_NOTHING_MOVING: case MSG_WAIT_WORDS:
    case MSG_HAB_TELL: case MSG_HAB_BEAT: case MSG_HAB_NOTE: case MSG_BEAT_SAY:
    case MSG_MEAL_EATING: case MSG_MEAL_ATE: case MSG_MEAL_AWAY: case MSG_DREW_EATING: case MSG_DREW_AWAY: case MSG_ROUND_EAT:
    case MSG_TURN_MOVED: case MSG_TURN_STORM: case MSG_TURN_YOUNG: case MSG_TURN_QUIET: case MSG_TURN_FRUIT: case MSG_RAIN_LULL:
    case MSG_PT_SETTLES: case MSG_PT_BOUNCES:
      return 1;
    case MSG_KEPT: return status.msg_a === KEEP_WARN || status.msg_a === KEEP_PLATE ? 0 : 1;
    case MSG_EASE_SAY: return status.msg_b === EASE_SAY_HEARD || status.msg_b === EASE_SAY_STAYED || status.msg_b === EASE_SAY_GONE ? 0 : 1;
    default: return 0;
  }
}

// What the hold watches, as one number: the button, the part of day, the weather's level, the Shield and the Energy; -1 when the button is
// not a rest ("Keep still" in any of its forms). `after` is 1 for the look after a press: then the line must also be a quiet one
// (rest_line_quiet) else -1. A camp rest the press began does not end the hold: the repeats wait while it runs (main-rest.mjs).
export function rest_sig(status, game, after) {
  const rest = status.check === CHECK_STILL || status.check === CHECK_KEEP || status.check === CHECK_KEEP_TO;
  if (!rest || (after === 1 && rest_line_quiet(status) === 0)) return -1;
  return (((status.check * 16 + status.part) * 4 + status.wx.lvl) * 256 + game.dock.exp_shield) * 65536 + game.hold.mat[0];
}
