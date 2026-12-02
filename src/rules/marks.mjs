// The strike marks: what the check button is and does for a mark in front, whether one can be read, the nearest to face, and what the world turn does to them. THIS FILE IS THE MARKS JOB'S (rewrite-marks-1): every
// call into it is already made (rules/pieces.mjs, rules/left.mjs, rules/idle.mjs, rules/turn.mjs), and each function answers "nothing" until it is filled, which is what the game did before there were marks. A mark is
// a place `slot` of the level's list (lv.feat_kind[slot] === FEAT_MARK: a baked one has lv.feat_age[slot] and lv.feat_glass[slot], a fresh one has lv.feat_fresh[slot] > 0 and its turn in
// g.place[...].piece.fresh_born); what the place keeps is state/pieces.mjs (took, read; the fresh marks); its writers only write.
import { CHECK_NONE } from '../data/codes.mjs';

// What the check button is with a mark at place `slot` in front: CHECK_READ_MARK (status check_a the Data it would add) when it is unfaded, unread and its gain fits the hold, CHECK_MARK_FULL when the hold has no
// room, else CHECK_NONE.
export function marks_check(g, lv, slot) {
  return CHECK_NONE;
}

// The check button pressed on that mark: reads it into the hold (EV_READ_MARK, MSG_READ_MARK, MSG_MARK_FULL). Returns 1 when a turn was spent, else 0.
export function marks_confirm(g, lv, slot) {
  return 0;
}

// Whether the mark at place `slot` can be read now: 1 or 0. The caller has checked that the tile is lifted and ground to reach it lies beside it.
export function marks_left(g, lv, slot) {
  return 0;
}

// The nearest mark to face for "Face the strike mark" (the reference's nearStrike(P, lay)): 1 and out.x, out.y, out.d (Manhattan distance from him) filled, or 0 for none.
export function marks_near(g, lv, out) {
  return 0;
}

// The world turns (rules/turn.mjs turn_pass), before the turn's marks are cleared: the storm's fresh marks are made in the places it struck and the old ones fade.
export function marks_turn(g, lv) {
}
