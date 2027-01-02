// The check button held while it is a rest (owner idea 232): the rest repeats, each one the very press he would have made, and the hold
// stops by itself the moment anything is new. This file is only the rule of the stop; the platform repeats (platform/browser.mjs, the
// arrows' own path) and main-rest.mjs presses. Whole numbers.
import * as C from '../data/codes.mjs';
import { KEEP_WARN, KEEP_PLATE, EASE_SAY_HEARD, EASE_SAY_STAYED, EASE_SAY_GONE } from '../data/ease.mjs';
import { REST_GAPS_MS } from '../data/walk.mjs';

// The gap before repeat `count` (1 is the second rest, after the delay's own): quicker each time down to the last of the list.
export function rest_gap(count) {
  return REST_GAPS_MS[Math.min(count, REST_GAPS_MS.length - 1)];
}

// The lines that only tell what the creatures or the weather do. A line that gives him something (Data, a find, a keepsake, a settle,
// a pod or prints to act on) or warns (a strike, a lost plate, her ease lost, the habit lost) is not here: the hold stops on it.
const QUIET = new Set([C.MSG_NONE, C.MSG_NOTHING_MOVING, C.MSG_WAIT_WORDS, C.MSG_HAB_TELL, C.MSG_HAB_BEAT, C.MSG_HAB_NOTE, C.MSG_BEAT_SAY,
  C.MSG_MEAL_EATING, C.MSG_MEAL_ATE, C.MSG_MEAL_AWAY, C.MSG_DREW_EATING, C.MSG_DREW_AWAY, C.MSG_ROUND_EAT, C.MSG_TURN_MOVED,
  C.MSG_TURN_STORM, C.MSG_TURN_YOUNG, C.MSG_TURN_QUIET, C.MSG_TURN_FRUIT, C.MSG_RAIN_LULL, C.MSG_PT_SETTLES, C.MSG_PT_BOUNCES]);
const EASE_LOST = new Set([EASE_SAY_HEARD, EASE_SAY_STAYED, EASE_SAY_GONE]);

// Does the line standing only tell what the creatures or the weather do (1), or give or warn (0)? `Kept still` (msg_a = KEEP_*) is quiet
// but for a warning or a lost plate; an ease line is quiet but for her ease lost (msg_b = EASE_SAY_*).
export function rest_line_quiet(status) {
  const kind = status.msg_kind;
  if (kind === C.MSG_KEPT) return status.msg_a === KEEP_WARN || status.msg_a === KEEP_PLATE ? 0 : 1;
  if (kind === C.MSG_EASE_SAY) return EASE_LOST.has(status.msg_b) ? 0 : 1;
  return QUIET.has(kind) ? 1 : 0;
}

// What the hold watches, as one number: the button, the part of day, the weather's level, the Shield and the Energy; -1 when the button is
// not a rest ("Keep still" in any of its forms). `after` is 1 for the look after a press: then the line must also be a quiet one
// (rest_line_quiet) else -1. A camp rest the press began does not end the hold: the repeats wait while it runs (main-rest.mjs).
export function rest_sig(status, game, after) {
  const rest = status.check === C.CHECK_STILL || status.check === C.CHECK_KEEP || status.check === C.CHECK_KEEP_TO;
  if (!rest || (after === 1 && rest_line_quiet(status) === 0)) return -1;
  return (((status.check * 16 + status.part) * 4 + status.wx.lvl) * 256 + game.dock.exp_shield) * 65536 + game.hold.mat[0];
}
