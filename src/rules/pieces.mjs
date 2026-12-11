// What the check button is and does for a stone, a dew cup, a strike mark or a tuft in front, by kind: the one place that knows which
// module answers for which (rules/stones.mjs, rules/cups.mjs, rules/marks.mjs). rules/finds.mjs calls this in one line each way; the
// modules say everything else, and a module that answers CHECK_NONE leaves the button to say what it says for plain ground.
import {
  CHECK_NONE, CHECK_TAKE_CHARGE, CHECK_TAKE_DEW, CHECK_READ_MARK, CHECK_MARK_FULL, CHECK_TAKE_TUFT, CHECK_PRESS_STONE, CHECK_PRESS_TREE,
  CHECK_LOOK_CASSETTE, CHECK_TAKE_CASSETTE,
} from '../data/codes.mjs';
import { FRONT_STONE, FRONT_CUP, FRONT_MARK, FRONT_TUFT, FRONT_CASSETTE } from './front.mjs';
import { stones_check, stones_confirm, stones_press_confirm } from './stones.mjs';
import { cups_check, cups_confirm, tufts_check, tufts_confirm } from './cups.mjs';
import { marks_check, marks_confirm } from './marks.mjs';
import { cassettes_check, cassettes_confirm } from './cassette.mjs';

// Is the thing in front one of these?
export function pieces_front(front) {
  return front.kind >= FRONT_STONE && front.kind <= FRONT_CASSETTE ? 1 : 0;
}

// The check button with that thing in front: its module's answer, CHECK_NONE for nothing to say.
export function pieces_check(game, lv, front) {
  if (front.kind === FRONT_STONE) return stones_check(game, lv, front.slot);
  if (front.kind === FRONT_CUP) return cups_check(game, lv, front.slot);
  if (front.kind === FRONT_MARK) return marks_check(game, lv, front.slot);
  if (front.kind === FRONT_CASSETTE) return cassettes_check(game, front.slot);
  return front.kind === FRONT_TUFT ? tufts_check(game, front.slot) : CHECK_NONE;
}

// Is the check `action` one of the acts of these modules?
export function pieces_acts(action) {
  const cassette = action === CHECK_LOOK_CASSETTE || action === CHECK_TAKE_CASSETTE;
  return (action >= CHECK_TAKE_CHARGE && action <= CHECK_PRESS_TREE) || cassette ? 1 : 0;
}

// The check button pressed with `action` (one of pieces_acts): the module's act. Returns 1 when a turn was spent (the caller
// pays the day's light), else 0.
export function pieces_confirm(game, lv, action, front) {
  if (action === CHECK_TAKE_CHARGE) return stones_confirm(game, lv, front.slot);
  if (action === CHECK_TAKE_DEW) return cups_confirm(game, lv, front.slot);
  if (action === CHECK_READ_MARK || action === CHECK_MARK_FULL) return marks_confirm(game, lv, front.slot);
  if (action === CHECK_TAKE_TUFT) return tufts_confirm(game, front.slot);
  if (action === CHECK_LOOK_CASSETTE || action === CHECK_TAKE_CASSETTE) return cassettes_confirm(game, front.slot);
  return action === CHECK_PRESS_STONE || action === CHECK_PRESS_TREE ? stones_press_confirm(game) : 0;
}
