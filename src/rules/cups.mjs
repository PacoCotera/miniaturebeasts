// The dew cups and the tufts: what the check button is and does for them in front, and what they have left to take. THIS FILE IS THE CUPS-AND-TUFTS JOB'S (rewrite-cups-tufts-1): every call into it is already made
// (rules/pieces.mjs, rules/left.mjs, rules/turn.mjs), and each function answers "nothing" until it is filled, which is what the game did before there were cups. A cup is a place `slot` of the level's list
// (lv.feat_kind[slot] === FEAT_CUP; what it was made as is lv.feat_full[slot], lv.feat_hollow[slot]); a tuft is a place `i` of the place's tuft list (g.place[...].piece.tuft_x, tuft_y, tuft_id). What the place
// keeps is state/pieces.mjs (full, at; the tufts); its writers only write.
import { CHECK_NONE } from '../data/codes.mjs';

// What the check button is with a cup at place `slot` in front: CHECK_TAKE_DEW when it is full, else CHECK_NONE.
export function cups_check(g, lv, slot) {
  return CHECK_NONE;
}

// The check button pressed on that cup: takes the dew into the hold (EV_TOOK_DEW, MSG_TOOK_ESSENCE, MSG_REFUSE_DEW). Returns 1 when a turn was spent, else 0.
export function cups_confirm(g, lv, slot) {
  return 0;
}

// Whether the cup at place `slot` is full and can be taken: 1 or 0. The caller has checked that the tile is lifted and ground to reach it lies beside it.
export function cups_left(g, lv, slot) {
  return 0;
}

// The world turns (rules/turn.mjs turn_pass): the cups refill as the reference's turn does.
export function cups_turn(g, lv) {
}

// What the check button is with the tuft at place `i` of the place's list in front: CHECK_TAKE_TUFT, else CHECK_NONE.
export function tufts_check(g, lv, i) {
  return CHECK_NONE;
}

// The check button pressed on that tuft: takes it into the hold (EV_TOOK_TUFT, MSG_TOOK_ESSENCE, MSG_REFUSE_TUFT). Returns 1 when a turn was spent, else 0.
export function tufts_confirm(g, lv, i) {
  return 0;
}

// Whether the tuft at place `i` can be taken: 1 or 0. The caller has checked that its tile is lifted and ground to reach it lies beside it.
export function tufts_left(g, lv, i) {
  return 0;
}
