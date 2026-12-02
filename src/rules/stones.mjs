// The stones: what the check button is and does for a stone in front, what a stone has left to take, the nearest one to face, and what the world turn and a set-out do to them. THIS FILE IS THE STONES JOB'S
// (rewrite-stones-1): every call into it is already made (rules/pieces.mjs, rules/left.mjs, rules/idle.mjs, rules/turn.mjs, rules/expedition.mjs), and each function answers "nothing" until it is filled, which is
// what the game did before there were stones. What a function must answer is written beside it. A stone is a place `slot` of the level's list (lv.feat_kind[slot] === FEAT_STONE); what the place keeps of it is
// g.place[...].piece (state/pieces.mjs: ch, wt, ws, wseen, and the warm list), what it was made as is lv.feat_ch[slot]. Writers: state/pieces.mjs only.
import { CHECK_NONE } from '../data/codes.mjs';

// What the check button is with a stone at place `slot` in front (the tile is lifted: rules/pieces.mjs asks after the veil): CHECK_TAKE_CHARGE when a charge or warmth can be taken, the press of fruit
// (CHECK_PRESS_STONE) with fruit in the hand, else CHECK_NONE (the button then says what it says for plain ground, as before).
export function stones_check(g, lv, slot) {
  return CHECK_NONE;
}

// With fruit in the hand and a thing in front that is no plain ground (rules/idle.mjs asks for tile (x, y) in front, a stone's or a blocked one): CHECK_PRESS_STONE on a stone or a rock, CHECK_PRESS_TREE on a
// tree or a trunk (the reference's pressOn), else CHECK_NONE (the button then keeps the dim "Press on a stone or tree" it has now).
export function stones_press_check(g, lv, x, y) {
  return CHECK_NONE;
}

// The check button pressed on CHECK_PRESS_STONE or CHECK_PRESS_TREE at tile (x, y): the fruit is pressed into Essence (EV_PRESSED, MSG_PRESS_NO_ROOM, MSG_PRESS_LOST). Returns 1 when a turn was spent, else 0.
export function stones_press_confirm(g, lv, x, y) {
  return 0;
}

// The check button pressed on that stone: does the take or the press, writes through state/ and the events of data/codes.mjs (EV_TOOK_CHARGE, EV_PRESSED, MSG_TOOK_CHARGE, MSG_REFUSE_CHARGE,
// MSG_STONE_KEEPS, MSG_PRESS_NO_ROOM, MSG_PRESS_LOST). Returns 1 when a turn was spent (the caller pays the day's light), else 0.
export function stones_confirm(g, lv, slot) {
  return 0;
}

// What the stone at place `slot` has to take, for the Call's list and the bottom line: LEFT_CHARGE (a storm charge left), LEFT_WARM (warm this turn), or 0 for nothing. The caller has checked that the tile is
// lifted and ground to reach it lies beside it.
export function stones_left(g, lv, slot) {
  return 0;
}

// The nearest stone to face for "Face the stone" (the reference's nearStone(P, lay, 1)): 1 and out.x, out.y, out.d (Manhattan distance from him) filled, or 0 for none. It answers 0 itself while the hold has
// Energy (the reference's `!ex.cargo.e`); the first of the nearest in the list wins a tie.
export function stones_near(g, lv, out) {
  return 0;
}

// The world turns (rules/turn.mjs turn_pass), before the turn's marks are cleared: stones the storm charged take their charge, the warmth is chosen again.
export function stones_turn(g, lv) {
}

// An expedition sets out (rules/expedition.mjs): the warm stones of the places in reach are chosen (the reference's chooseWarm) into each place's warm list.
export function stones_set_out(g, w) {
}
