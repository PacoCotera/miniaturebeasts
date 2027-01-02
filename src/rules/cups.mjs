// The dew cups and the tufts: what the check button is and does for them in front, and what they have left to take (the reference's takeDew
// :3057, takeTuft :3021, cupFull :1355, the labels :2896 and :2914, the refills :3366 and :4059, index.html f901589). Every call into it is
// made already (rules/pieces.mjs, rules/left.mjs, rules/turn.mjs). A cup is a place `slot` of the level's list (lv.feat_kind[slot] ===
// FEAT_CUP; what it was made as is lv.feat_full[slot]); a tuft is a place `i` of the place's tuft list (g.place[...].piece.tuft_x, tuft_y,
// tuft_id). What the place keeps is state/pieces.mjs; this file writes only through its writers.
import {
  CHECK_NONE, CHECK_TAKE_DEW, CHECK_TAKE_TUFT, EV_TOOK_DEW, EV_TOOK_TUFT, MSG_TOOK_ESSENCE, MSG_REFUSE_DEW, MSG_REFUSE_TUFT,
} from '../data/codes.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { cup_drinkable } from '../data/species.mjs';
import { MAT_S, CAP } from '../data/hold.mjs';
import { game_events_clear, game_msg_clear, game_count_press, game_set_msg, game_emit, game_here } from '../state/game.mjs';
import { piece_set_full, piece_set_at, piece_tuft_remove, cup_full } from '../state/pieces.mjs';
import { weather_in_bank } from '../state/weather.mjs';
import { hold_mat_add } from './hold.mjs';
import { cheb } from './cheb.mjs';

// Three actions after a cup was emptied it may fill again in the fog bank (:3366). The reference reads `at || -99`: an `at` of 0 counts as
// never emptied, so does a cup that was not.
const DEW_ESSENCE = 2;   // a full dew cup pays 2 Essence (price sheet, economy-tuning-1)
const REFILL_ACTIONS = 3;
const NEVER = -99;

// May creature i drink from the cup at `slot` where she stands (data/species.mjs cup_drinkable): seek.mjs's and cups_beside's test.
export function cups_drinkable(level, place, i, slot) {
  return cup_drinkable(place.cr_sp[i], level.feat_x[slot] - place.cr_x[i], level.feat_y[slot] - place.cr_y[i]);
}

// Is creature i at or beside a full cup she may drink from, within a tile of it (as seek.mjs's cup_act has her drink): a Peplos's dawn
// settle (rules/settle.mjs) asks it.
export function cups_beside(game, level, i) {
  const place = game_here(game);
  for (let slot = 0; slot < level.feat_n; slot++) {
    if (level.feat_kind[slot] !== FEAT_CUP || !cup_full(level, place.piece, slot)) continue;
    const near = cheb(place.cr_x[i], place.cr_y[i], level.feat_x[slot], level.feat_y[slot]) <= 1;
    if (near && cups_drinkable(level, place, i, slot) === 1) return 1;
  }
  return 0;
}

// What the check button is with a cup at place `slot` in front: CHECK_TAKE_DEW when it is full, else CHECK_NONE (an empty
// cup is nothing to act on).
export function cups_check(game, lv, slot) {
  return cup_full(lv, game_here(game).piece, slot) ? CHECK_TAKE_DEW : CHECK_NONE;
}

// The check button pressed on that cup: a hold at its most of Essence refuses with its line and spends nothing (the cup keeps its dew);
// else the cup is empty, the action it was emptied at is kept, +1 Essence, one action. Returns 1 when a turn was spent, else 0.
export function cups_confirm(game, lv, slot) {
  const piece = game_here(game).piece;
  game_events_clear(game);
  game_msg_clear(game);
  if (!cup_full(lv, piece, slot)) return 0;
  if (game.hold.mat[MAT_S] >= CAP) {
    game_set_msg(game, MSG_REFUSE_DEW, 0, 0);
    return 0;
  }
  game_count_press(game);
  piece_set_full(piece, slot, 0);
  piece_set_at(piece, slot, game.acts);
  const got = hold_mat_add(game, MAT_S, DEW_ESSENCE);
  game_emit(game, EV_TOOK_DEW, MAT_S, got);
  game_set_msg(game, MSG_TOOK_ESSENCE, got, 0);
  return 1;
}

// Whether the cup at place `slot` is full and can be taken: 1 or 0. The caller has checked that the tile is lifted and ground
// to reach it lies beside it.
export function cups_left(game, lv, slot) {
  return cup_full(lv, game_here(game).piece, slot) ? 1 : 0;
}

// Under the fog bank the cups of the place he stands in that were emptied three actions ago or more fill again (:3366). One call after each
// action of the place (rules/press.mjs, never in a cave).
export function cups_fog(game, lv) {
  if (game.slot < 0 || weather_in_bank(game.weather, game.acts, game.slot) === 0) return;
  const piece = game_here(game).piece;
  for (let feature = 0; feature < lv.feat_n; feature++) {
    if (lv.feat_kind[feature] !== FEAT_CUP || cup_full(lv, piece, feature)) continue;
    const at = piece.at[feature] > 0 ? piece.at[feature] : NEVER;
    if (game.acts - at >= REFILL_ACTIONS) piece_set_full(piece, feature, 1);
  }
}

// What the check button is with the tuft at place `i` of the place's list in front or under his feet: "Pick up the tuft". In
// the reference a named Loika within two tiles makes the button hers (her ✓); the rewrite's Loikas have no stay, so the tuft's
// label is always the one given.
export function tufts_check(game, i) {
  return i >= 0 && i < game_here(game).piece.tuft_n ? CHECK_TAKE_TUFT : CHECK_NONE;
}

// The check button pressed on that tuft: it leaves the ground, +1 Essence, one action; a full hold says why and takes no turn. Returns 1
// when a turn was spent, else 0.
export function tufts_confirm(game, i) {
  const piece = game_here(game).piece;
  game_events_clear(game);
  game_msg_clear(game);
  if (i < 0 || i >= piece.tuft_n) return 0;
  if (game.hold.mat[MAT_S] >= CAP) {
    game_set_msg(game, MSG_REFUSE_TUFT, 0, 0);
    return 0;
  }
  game_count_press(game);
  piece_tuft_remove(piece, i);
  const got = hold_mat_add(game, MAT_S, 1);
  game_emit(game, EV_TOOK_TUFT, MAT_S, got);
  game_set_msg(game, MSG_TOOK_ESSENCE, got, 0);
  return 1;
}

// Whether the tuft at place `i` can be taken: 1 or 0. The caller has checked that its tile is lifted and ground to reach it lies beside it.
export function tufts_left(game, i) {
  return i >= 0 && i < game_here(game).piece.tuft_n ? 1 : 0;
}
