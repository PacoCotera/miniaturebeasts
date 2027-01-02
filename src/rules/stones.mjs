// The stones: what the check button is and does for a stone in front, what a stone has left to take, the nearest one to face, fruit pressed
// on a stone or a tree, and what the world turn and a set-out do to them (the reference's stormCharge :1389, stoneWarm :1392, stoneCharge
// :1415, the label :2915, takeCharge :3060, pressFruit :3012, nearStone :894, the left to take :1555, index.html f901589). A stone is a
// place `slot` of the level's list (lv.feat_kind[slot] === FEAT_STONE); what the place keeps of it is g.place[...].piece (state/pieces.mjs:
// ch, wt, ws, wseen, and the warm list), what it was made as is lv.feat_ch[slot]. Writers: state/pieces.mjs only. The warm
// choice of a set-out is rules/stones-warm.mjs.
import { cheb } from './cheb.mjs';
import { idle_way_vx, idle_way_vy } from './idle-way.mjs';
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
import { piece_set_ch, piece_set_wt, piece_set_wseen, stone_charge, stone_warm, stone_pull } from '../state/pieces.mjs';
import { seen_is_seen } from './seen.mjs';
import { sweep_stones_again } from './sweep.mjs';
import { marks_on_screen } from './marks.mjs';
import { hold_mat_add } from './hold.mjs';
import { warm_new, warm_choose, warm_ensure, warm_pick, warm_sun, warm_reach_new, stones_charged } from './stones-warm.mjs';
import { reach_of, REACH_CELLS } from '../state/reach.mjs';
import { ring_range } from '../state/ring.mjs';
import { world_slot } from '../state/world.mjs';
import { SIGN_BOLT, SIGN_WARM } from '../data/map.mjs';

// What the stone at place `slot` gives now: its storm charge, else WARM_PULL when it is warm, else 0 (the reference's stoneCharge).
function stones_pull(game, lv, slot) {
  return stone_pull(lv, game_here(game).piece, { slot, id: lv.feat_id[slot], cave: lv.ground === GROUND_CAVE ? 1 : 0 }, game.trip.turn);
}

// What the check button is with a stone at place `slot` in front (the tile is lifted: rules/pieces.mjs asks after the veil):
// CHECK_TAKE_CHARGE when a charge or warmth can be taken, the press of fruit (CHECK_PRESS_STONE) with fruit in the hand and nothing to take
// (the reference's label falls through to the fruit's), else CHECK_NONE (the button then says what it says for plain ground).
export function stones_check(game, lv, slot) {
  if (stones_pull(game, lv, slot) > 0) return CHECK_TAKE_CHARGE;
  return game.carry ? CHECK_PRESS_STONE : CHECK_NONE;
}

// 1 when the stone at `slot` is only warm (the label says "Take its Energy"), 0 when it holds a charge ("Take the charge").
export function stones_check_a(lv, game, slot) {
  return stone_charge(lv, game_here(game).piece, slot) > 0 ? 0 : 1;
}

// What a blocked tile offers fruit to be pressed on (place-rules.mjs pressOn): a cliff face or a cave wall is a stone, a trunk is a tree,
// any other by the place's press mask (1 stone, 2 tree).
function press_of_tile(lv, i) {
  const kind = level_kind(lv, i);
  const mask = lv.grid.press[i];
  if (kind === T_FACE || kind === T_CWALL) return CHECK_PRESS_STONE;
  if (kind === T_TRUNK || mask === 2) return CHECK_PRESS_TREE;
  return mask === 1 ? CHECK_PRESS_STONE : CHECK_NONE;
}

// With fruit in the hand and a thing in front that is no plain ground (rules/idle.mjs asks for tile (x, y) in front, a stone's or a blocked
// one): CHECK_PRESS_STONE on a stone or a rock, CHECK_PRESS_TREE on a tree or a trunk (the reference's pressOn), else CHECK_NONE (the
// button then keeps the dim "Press on a stone or tree" it has now).
export function stones_press_check(lv, x, y) {
  const slot = level_piece_at(lv, x, y, 0);
  if (slot >= 0) return lv.feat_kind[slot] === FEAT_STONE ? CHECK_PRESS_STONE : CHECK_NONE;
  const i = y * lv.grid.width + x;
  if (level_feat_at(lv, x, y) >= 0) return lv.grid.press[i] === 2 ? CHECK_PRESS_TREE : CHECK_NONE;
  return level_walks(lv, i) ? CHECK_NONE : press_of_tile(lv, i);
}

// The check button pressed on CHECK_PRESS_STONE or CHECK_PRESS_TREE at tile (x, y): the fruit is pressed into Essence (EV_PRESSED,
// MSG_PRESS_NO_ROOM, MSG_PRESS_LOST). Refused only at the hold's most; with room for 1 the extra is lost and the line says so. The hand is
// empty after. Returns 1 when a turn was spent, else 0.
export function stones_press_confirm(game) {
  game_events_clear(game);
  game_msg_clear(game);
  if (game.hold.mat[MAT_S] >= CAP) {
    game_set_msg(game, MSG_PRESS_NO_ROOM, game.hold.mat[MAT_S], 0);
    return 0;
  }
  const part = CAP - game.hold.mat[MAT_S] < 2 ? 1 : 0;
  game_count_press(game);
  game_set_carry(game, 0);
  const got = hold_mat_add(game, MAT_S, 2);
  game_emit(game, EV_PRESSED, MAT_S, got);
  if (part !== 0) game_set_msg(game, MSG_PRESS_LOST, 0, 0);
  else game_set_msg(game, MSG_TOOK_ESSENCE, got, 0);
  return 1;
}

// The check button pressed on that stone: a hold at its most of Energy refuses with its line and spends nothing (the stone is not drawn);
// else the Energy goes in (what fits), a storm charge keeps what did not fit, the stone is drawn for this turn, one action. Returns 1 when
// a turn was spent (the caller pays the day's light), else 0.
export function stones_confirm(game, lv, slot) {
  const piece = game_here(game).piece;
  game_events_clear(game);
  game_msg_clear(game);
  const pull = stones_pull(game, lv, slot);
  if (pull <= 0) return 0;
  if (game.hold.mat[MAT_E] >= CAP) {
    game_set_msg(game, MSG_REFUSE_CHARGE, 0, 0);
    return 0;
  }
  const storm = stone_charge(lv, piece, slot);
  game_count_press(game);
  const got = hold_mat_add(game, MAT_E, pull);
  if (storm > 0) piece_set_ch(piece, slot, pull - got);
  piece_set_wt(piece, slot, game.trip.turn);
  sweep_stones_again(game, game.cell);
  game_emit(game, EV_TOOK_CHARGE, MAT_E, got);
  if (got < pull) game_set_msg(game, MSG_STONE_KEEPS, MAT_E, 0);
  else game_set_msg(game, MSG_TOOK_CHARGE, got, 0);
  return 1;
}

// What the stone at place `slot` has to take, for the Call's list and the bottom line: LEFT_CHARGE (a storm charge left), LEFT_WARM (warm
// this turn), or 0 for nothing (:1555). The caller has checked that the tile is lifted and ground to reach it lies beside it.
export function stones_left(game, lv, slot) {
  const piece = game_here(game).piece;
  if (stone_charge(lv, piece, slot) > 0) return LEFT_CHARGE;
  return stone_warm(lv, piece, { slot, id: lv.feat_id[slot], cave: lv.ground === GROUND_CAVE ? 1 : 0 }, game.trip.turn) ? LEFT_WARM : 0;
}

// The nearest stone to face for "Face the stone" (the reference's nearStone(P, lay, 1), :894): the nearest seen stone with something to
// take, anywhere in the place; 1 and out.x, out.y, out.distance (Manhattan distance from him) filled, or 0 for none. It answers 0 itself
// while the hold has Energy (the reference's `!ex.cargo.e`); the first of the nearest in the list wins a tie.
export function stones_near(game, lv, out) {
  return stones_nearest(game, lv, out, 0);
}

// The same, kept to the stones on the walk view's screen (the reference's nearStone(P, lay) without `any`): what
// the first walk's teaching line follows.
export function stones_near_on_screen(game, lv, out) {
  return stones_nearest(game, lv, out, 1);
}

// A stone with something to take, whose tile he has seen (and that is on the screen when `on_screen` is 1).
function stone_listed(game, lv, feature, on_screen) {
  if (lv.feat_kind[feature] !== FEAT_STONE || stones_pull(game, lv, feature) <= 0) return 0;
  const x = lv.feat_x[feature];
  const y = lv.feat_y[feature];
  if (!seen_is_seen(game, lv, x, y)) return 0;
  return on_screen === 0 || marks_on_screen(game, lv, x, y) === 1 ? 1 : 0;
}

function stones_nearest(game, lv, out, on_screen) {
  if (game.hold.mat[MAT_E] > 0) return 0;
  let best = -1;
  let best_d = 0;
  for (let feature = 0; feature < lv.feat_n; feature++) {
    if (stone_listed(game, lv, feature, on_screen) === 0) continue;
    const x = lv.feat_x[feature];
    const y = lv.feat_y[feature];
    const distance = Math.abs(x - game.x) + Math.abs(y - game.y);
    if (best < 0 || distance < best_d) { best = feature; best_d = distance; }
  }
  if (best < 0) return 0;
  out.x = lv.feat_x[best];
  out.y = lv.feat_y[best];
  out.distance = best_d;
  out.charged = stone_charge(lv, game_here(game).piece, best) > 0 ? 1 : 0;
  return 1;
}

// The end of an action in a place (the reference's advance :3389): a warm stone within 3 tiles of him whose tile he has seen, with no storm
// charge, has had its ring seen this turn; the ring stops blinking (render/pieces.mjs reads wseen). Called once an action with the place's
// level, from rules/press.mjs after the creatures.
export function stones_act(game, lv) {
  const piece = game_here(game).piece;
  if (lv.ground === GROUND_CAVE) return;
  for (let feature = 0; feature < lv.feat_n; feature++) {
    if (lv.feat_kind[feature] !== FEAT_STONE || piece.wseen[feature] === game.trip.turn) continue;
    const x = lv.feat_x[feature];
    const y = lv.feat_y[feature];
    if (cheb(x, y, game.x, game.y) > 3 || !seen_is_seen(game, lv, x, y)) continue;
    const turn = game.trip.turn;
    if (stone_charge(lv, piece, feature) <= 0 && stone_warm(lv, piece, { slot: feature, id: lv.feat_id[feature], cave: 0 }, turn)) {
      piece_set_wseen(piece, feature, turn);
    }
  }
}

// The world turn charges the stones of the cells the storm marked (:4051-4058) in rules/turn-storm.mjs, on the turn's own stream. The
// warmth is not chosen again in the turn: the reference chooses it at the set-out only.

// An expedition sets out (rules/expedition.mjs, after the range and the reach are known): the warm stones of the places in reach
// are chosen (the reference's chooseWarm) into each place's warm list, and when no stone of the reach gives anything the sun warms
// one near a way in (ensureCharge).
export function stones_set_out(game, world) {
  const warm = warm_new();
  warm_choose(game, world, warm);
  warm_ensure(game, world, warm);
}

const START_WARM = warm_new();
const START_REACH = warm_reach_new();

// What the set-out from `cell` will light, ahead of it, for the start map: the SIGN_* bits by realm cell into `out` (a Uint8Array of
// MAP_CELLS), SIGN_BOLT in a place of the reach with a charged stone, else SIGN_WARM in one with a warm stone of the choice (or the sun's).
// The same choice as stones_set_out makes from the same state (warm_pick and warm_sun, the reach and range the set-out takes), written to
// no place: the set-out takes the stones it shows. `turn` is the world turn the set-out will be made in (the next one when a night passes
// first); the night's own storm charges are not known and not shown.
export function stones_start_signs(game, world, cell, turn, out) {
  out.fill(0);
  if (start_pick(game, world, cell, turn) === 0) return;
  const warm = START_WARM;
  for (let i = 0; i < warm.count; i++) out[warm.cell[i]] = SIGN_WARM;
  if (warm.sun_cell >= 0) out[warm.sun_cell] = SIGN_WARM;
  for (let k = 0; k < START_REACH.count; k++) {
    if (stones_charged(game, world, START_REACH.cells[k], cell, START_REACH.range) === 1) out[START_REACH.cells[k]] = SIGN_BOLT;
  }
}

// 1 when that same choice marks any place at all (stones_start_signs would write a sign), without writing them.
export function stones_start_any(game, world, cell, turn) {
  if (start_pick(game, world, cell, turn) === 0) return 0;
  if (START_WARM.count > 0 || START_WARM.sun_cell >= 0) return 1;
  for (let k = 0; k < START_REACH.count; k++) {
    if (stones_charged(game, world, START_REACH.cells[k], cell, START_REACH.range) === 1) return 1;
  }
  return 0;
}

// The reach and the warm choice of a set-out from `cell` in START_REACH and START_WARM; 0 when the realm holds no place at `cell`.
function start_pick(game, world, cell, turn) {
  if (cell < 0 || world_slot(world, cell) < 0) return 0;
  const range = ring_range(game, game.dock.tier);
  START_REACH.start = cell;
  START_REACH.range = range;
  START_REACH.turn = turn;
  START_REACH.cells = REACH_CELLS;
  START_REACH.count = reach_of(world.realm, cell, range);
  START_WARM.land = -1;
  warm_pick(game, world, START_WARM, START_REACH);
  warm_sun(game, world, START_WARM, START_REACH, 0);
  return 1;
}

// He crosses into a land new to the expedition (rules/expedition.mjs, its reach named from where he came in): its warm stones are chosen
// the same way, once. The lands share a seed and the turn, so the land's slot keys the draws.
export function stones_cross_in(game, world) {
  const warm = warm_new();
  warm.land = world.slot;
  warm_choose(game, world, warm);
  warm_ensure(game, world, warm);
}

// ---- The line that names a stone (rules/left.mjs left_stone_line)

// The stone line's side flips where creatures hold a passage. When he is back on the tile he stood on two presses ago and the line gives
// the side it gave there, after a different one between, and he walked where the line pointed both times (a leg of the side it gave
// there out, a leg of the side it gave between back: it has sent him back and forth), the line is off for the rest of that day in
// that place and her bed's line stands. One press is one light spent; a new place, a new day or a lower light (a new game) starts again.
let cell = -1;
let day = -1;
let spent = -1;
let off = 0;
const sides = [-1, -1, -1];   // the side the line gave, newest first
const tiles = [-1, -1, -1];   // the tile he stood on then

// Records `side` for his tile now (`width` is the place's width); 1 when the line is off.
export function line_turned_back(game, side, width) {
  if (game.cell !== cell || game.days !== day || game.spent < spent) {
    sides.fill(-1);
    off = 0;
  } else if (game.spent > spent) {
    sides.copyWithin(1, 0, 2);
    tiles.copyWithin(1, 0, 2);
  }
  cell = game.cell;
  day = game.days;
  spent = game.spent;
  sides[0] = side;
  tiles[0] = game.y * width + game.x;
  if (line_went_back(width)) off = 1;
  return off;
}

// 1 when the press just recorded sent him back: he is on the tile he stood on two presses ago and the line gives the side it gave there,
// after a different one between, and he walked where the line pointed out and back.
function line_went_back(width) {
  if (sides[2] < 0 || sides[1] === sides[2] || sides[0] !== sides[2] || tiles[0] !== tiles[2]) return 0;
  return line_walked(2, 1, width) && line_walked(1, 0, width) ? 1 : 0;
}

// True when the step from the tile `from` presses ago to the tile `to` presses ago was one leg of the way the line gave at `from`
// (walking where the line pointed); a press that did not move him is not a leg.
function line_walked(from, to, width) {
  const step = tiles[to] - tiles[from];
  return step !== 0 && (step === idle_way_vx(sides[from]) || step === idle_way_vy(sides[from]) * width);
}
