// The stones: what the check button is and does for a stone in front, what a stone has left to take, the nearest one to face, fruit pressed on a stone or a tree, and what the world turn and a set-out do to
// them (the reference's stormCharge :1389, stoneWarm :1392, stoneCharge :1415, the label :2915, takeCharge :3060, pressFruit :3012, nearStone :894, the left to take :1555, index.html f901589). A stone is a
// place `slot` of the level's list (lv.feat_kind[slot] === FEAT_STONE); what the place keeps of it is g.place[...].piece (state/pieces.mjs: ch, wt, ws, wseen, and the warm list), what it was made as is
// lv.feat_ch[slot]. Writers: state/pieces.mjs only. The warm choice of a set-out is rules/stones-warm.mjs.
import {
  CHECK_NONE, CHECK_TAKE_CHARGE, CHECK_PRESS_STONE, CHECK_PRESS_TREE, EV_TOOK_CHARGE, EV_PRESSED,
  MSG_TOOK_CHARGE, MSG_REFUSE_CHARGE, MSG_STONE_KEEPS, MSG_PRESS_NO_ROOM, MSG_PRESS_LOST, MSG_TOOK_ESSENCE,
} from '../data/codes.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { LEFT_CHARGE, LEFT_WARM, MAT_E, MAT_S, CAP, GROUND_CAVE } from '../data/hold.mjs';
import { T_TRUNK } from '../data/walk.mjs';
import { T_FACE, T_CWALL } from '../data/stones.mjs';
import { game_events_clear, game_msg_clear, game_count_press, game_set_msg, game_emit, game_here, game_set_carry } from '../state/game.mjs';
import { level_walks, level_kind, level_piece_at, level_feat_at } from '../state/level.mjs';
import { piece_set_ch, piece_set_wt, piece_set_wseen } from '../state/pieces.mjs';
import { stone_charge, stone_warm, stone_pull } from '../state/read-pieces.mjs';
import { seen_is_seen } from './seen.mjs';
import { hold_mat_add } from './hold.mjs';
import { warm_choose, warm_ensure } from './stones-warm.mjs';

// What the stone at place `slot` gives now: its storm charge, else 1 when it is warm, else 0 (the reference's stoneCharge).
function stones_pull(g, lv, slot) {
  return stone_pull(lv, game_here(g).piece, slot, lv.feat_id[slot], g.trip.turn, lv.ground === GROUND_CAVE ? 1 : 0);
}

// What the check button is with a stone at place `slot` in front (the tile is lifted: rules/pieces.mjs asks after the veil): CHECK_TAKE_CHARGE when a charge or warmth can be taken, the press of fruit
// (CHECK_PRESS_STONE) with fruit in the hand and nothing to take (the reference's label falls through to the fruit's), else CHECK_NONE (the button then says what it says for plain ground).
export function stones_check(g, lv, slot) {
  if (stones_pull(g, lv, slot) > 0) return CHECK_TAKE_CHARGE;
  return g.carry ? CHECK_PRESS_STONE : CHECK_NONE;
}

// What a blocked tile offers fruit to be pressed on (place-rules.mjs pressOn): a cliff face or a cave wall is a stone, a trunk is a tree, any other by the place's press mask (1 stone, 2 tree).
function press_of_tile(lv, i) {
  const kind = level_kind(lv, i);
  const mask = lv.grid.press[i];
  if (kind === T_FACE || kind === T_CWALL) return CHECK_PRESS_STONE;
  if (kind === T_TRUNK || mask === 2) return CHECK_PRESS_TREE;
  return mask === 1 ? CHECK_PRESS_STONE : CHECK_NONE;
}

// With fruit in the hand and a thing in front that is no plain ground (rules/idle.mjs asks for tile (x, y) in front, a stone's or a blocked one): CHECK_PRESS_STONE on a stone or a rock, CHECK_PRESS_TREE on a
// tree or a trunk (the reference's pressOn), else CHECK_NONE (the button then keeps the dim "Press on a stone or tree" it has now).
export function stones_press_check(g, lv, x, y) {
  const slot = level_piece_at(lv, x, y, 0);
  if (slot >= 0) return lv.feat_kind[slot] === FEAT_STONE ? CHECK_PRESS_STONE : CHECK_NONE;
  const i = y * lv.grid.w + x;
  if (level_feat_at(lv, x, y) >= 0) return lv.grid.press[i] === 2 ? CHECK_PRESS_TREE : CHECK_NONE;
  return level_walks(lv, i) ? CHECK_NONE : press_of_tile(lv, i);
}

// The check button pressed on CHECK_PRESS_STONE or CHECK_PRESS_TREE at tile (x, y): the fruit is pressed into Essence (EV_PRESSED, MSG_PRESS_NO_ROOM, MSG_PRESS_LOST). Refused only at the hold's most; with
// room for 1 the extra is lost and the line says so. The hand is empty after. Returns 1 when a turn was spent, else 0.
export function stones_press_confirm(g, lv, x, y) {
  game_events_clear(g);
  game_msg_clear(g);
  if (g.hold.mat[MAT_S] >= CAP) {
    game_set_msg(g, MSG_PRESS_NO_ROOM, g.hold.mat[MAT_S], 0);
    return 0;
  }
  const part = CAP - g.hold.mat[MAT_S] < 2 ? 1 : 0;
  game_count_press(g);
  game_set_carry(g, 0);
  const got = hold_mat_add(g, MAT_S, 2);
  game_emit(g, EV_PRESSED, MAT_S, got);
  if (part !== 0) game_set_msg(g, MSG_PRESS_LOST, 0, 0);
  else game_set_msg(g, MSG_TOOK_ESSENCE, got, 0);
  return 1;
}

// The check button pressed on that stone: a hold at its most of Energy refuses with its line and spends nothing (the stone is not drawn); else the Energy goes in (what fits), a storm charge keeps what did not
// fit, the stone is drawn for this turn, one action. Returns 1 when a turn was spent (the caller pays the day's light), else 0.
export function stones_confirm(g, lv, slot) {
  const p = game_here(g).piece;
  game_events_clear(g);
  game_msg_clear(g);
  const pull = stones_pull(g, lv, slot);
  if (pull <= 0) return 0;
  if (g.hold.mat[MAT_E] >= CAP) {
    game_set_msg(g, MSG_REFUSE_CHARGE, 0, 0);
    return 0;
  }
  const storm = stone_charge(lv, p, slot);
  game_count_press(g);
  const got = hold_mat_add(g, MAT_E, pull);
  if (storm > 0) piece_set_ch(p, slot, pull - got);
  piece_set_wt(p, slot, g.trip.turn);
  game_emit(g, EV_TOOK_CHARGE, MAT_E, got);
  if (got < pull) game_set_msg(g, MSG_STONE_KEEPS, MAT_E, 0);
  else game_set_msg(g, MSG_TOOK_CHARGE, got, 0);
  return 1;
}

// What the stone at place `slot` has to take, for the Call's list and the bottom line: LEFT_CHARGE (a storm charge left), LEFT_WARM (warm this turn), or 0 for nothing (:1555). The caller has checked that the
// tile is lifted and ground to reach it lies beside it.
export function stones_left(g, lv, slot) {
  const p = game_here(g).piece;
  if (stone_charge(lv, p, slot) > 0) return LEFT_CHARGE;
  return stone_warm(lv, p, slot, lv.feat_id[slot], g.trip.turn, lv.ground === GROUND_CAVE ? 1 : 0) ? LEFT_WARM : 0;
}

// The nearest stone to face for "Face the stone" (the reference's nearStone(P, lay, 1), :894): the nearest seen stone with something to take, anywhere in the place; 1 and out.x, out.y, out.d (Manhattan
// distance from him) filled, or 0 for none. It answers 0 itself while the hold has Energy (the reference's `!ex.cargo.e`); the first of the nearest in the list wins a tie.
export function stones_near(g, lv, out) {
  if (g.hold.mat[MAT_E] > 0) return 0;
  let best = -1;
  let best_d = 0;
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] !== FEAT_STONE || stones_pull(g, lv, s) <= 0) continue;
    const x = lv.feat_x[s];
    const y = lv.feat_y[s];
    if (!seen_is_seen(g, lv, x, y)) continue;
    const d = Math.abs(x - g.x) + Math.abs(y - g.y);
    if (best < 0 || d < best_d) { best = s; best_d = d; }
  }
  if (best < 0) return 0;
  out.x = lv.feat_x[best];
  out.y = lv.feat_y[best];
  out.d = best_d;
  return 1;
}

// The end of an action in a place (the reference's advance :3389): a warm stone within 3 tiles of him whose tile he has seen, with no storm charge, has had its ring seen this turn; the ring stops blinking
// (the look job reads wseen). Called once an action with the place's level; the call is not made yet (rules/day.mjs day_spend, after weather_act, is where the reference's advance has it, see the report).
export function stones_act(g, lv) {
  const p = game_here(g).piece;
  if (lv.ground === GROUND_CAVE) return;
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] !== FEAT_STONE || p.wseen[s] === g.trip.turn) continue;
    const x = lv.feat_x[s];
    const y = lv.feat_y[s];
    if (Math.max(Math.abs(x - g.x), Math.abs(y - g.y)) > 3 || !seen_is_seen(g, lv, x, y)) continue;
    if (stone_charge(lv, p, s) <= 0 && stone_warm(lv, p, s, lv.feat_id[s], g.trip.turn, 0)) piece_set_wseen(p, s, g.trip.turn);
  }
}

// The world turns (rules/turn.mjs turn_pass), before the turn's marks are cleared. The reference's turn charges the stones of the cells the storm marked (:4051-4058: 60 in 100 each, charge at least 2) from
// the turn's own stream, makeRng(hash(seed, 'turn', t)), after the roaming creatures' and the storm cells' draws, which the rewrite's turn does not make yet: a stone charged by another draw would differ from
// the reference's (docs/weather.md, rewrite-turn-stream-1). Nothing changes here until that job ports the stream. The warmth is not chosen again here: the reference chooses it at the set-out only.
export function stones_turn(g, lv) {
}

// An expedition sets out (rules/expedition.mjs, after the range and the reach are known): the warm stones of the places in reach are chosen (the reference's chooseWarm) into each place's warm list, and when no
// stone of the reach gives anything the sun warms one near a way in (ensureCharge).
export function stones_set_out(g, w) {
  warm_choose(g, w);
  warm_ensure(g, w);
}
