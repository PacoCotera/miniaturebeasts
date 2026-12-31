// The strike marks: what the check button is and does for a mark in front, whether one can be read, the nearest to face, and what the world
// turn does to them (the reference's strikeWorth, strikeGain, readStrike :1368-1378, nearStrike :894, the label :2916, index.html f901589).
// A mark is a place `slot` of the level's list (lv.feat_kind[slot] === FEAT_MARK: a baked one has lv.feat_age[slot], a fresh one has
// lv.feat_fresh[slot] > 0 and its turn in g.place[...].piece.fresh_born); what the place keeps is state/pieces.mjs (took, read); this
// file writes only through its writers.
import { CHECK_NONE, CHECK_READ_MARK, CHECK_MARK_FULL, EV_READ_MARK, MSG_READ_MARK, MSG_MARK_FULL } from '../data/codes.mjs';
import { FEAT_MARK } from '../data/pieces.mjs';
import { STRIKE_DATA } from '../data/marks.mjs';
import { GROUND_TIER } from '../data/end.mjs';
import { MAT_D, CAP } from '../data/hold.mjs';
import { TILE, APRON, VIEW_W, VIEW_H } from '../data/walk.mjs';
import { game_events_clear, game_msg_clear, game_count_press, game_set_msg, game_emit, game_here } from '../state/game.mjs';
import { piece_set_took, piece_set_read, mark_read, mark_faded } from '../state/pieces.mjs';
import { seen_is_seen } from './seen.mjs';
import { hold_mat_add } from './hold.mjs';

// What a mark pays in the place the level is: the Data of the place's tier (strikeWorth).
function marks_worth(lv) {
  return STRIKE_DATA[GROUND_TIER[lv.ground]];
}

// Is the mark at place `slot` one to act on: not faded and not read (the reference's `!strikeFaded(f) && !strikeIsRead`).
function marks_live(game, lv, slot) {
  const piece = game_here(game).piece;
  return mark_faded(lv, piece, slot, game.trip.turn) === 0 && !mark_read(piece, slot);
}

// What a press on the mark would add (strikeGain): its worth less what was already taken, no more than the hold has room for;
// never below 0.
function marks_gain(game, lv, slot) {
  const left = marks_worth(lv) - game_here(game).piece.took[slot];
  const room = CAP - game.hold.mat[MAT_D];
  const gain = left < room ? left : room;
  return gain > 0 ? gain : 0;
}

// The Data a read of the mark would add, 0 when it would add nothing. rules/peek.mjs reads it for the look word, rules/status.mjs for the
// label's context "strike mark · +N Data".
export function marks_check_a(game, lv, slot) {
  return marks_live(game, lv, slot) ? marks_gain(game, lv, slot) : 0;
}

// What the check button is with a mark at place `slot` in front: CHECK_READ_MARK when it is unfaded, unread and its gain fits the hold,
// CHECK_MARK_FULL when the hold has no room, else CHECK_NONE.
export function marks_check(game, lv, slot) {
  if (!marks_live(game, lv, slot)) return CHECK_NONE;
  return marks_gain(game, lv, slot) > 0 ? CHECK_READ_MARK : CHECK_MARK_FULL;
}

// The check button pressed on that mark: reads it into the hold (readStrike). With no room the line says so and nothing is spent
// and the mark stays. The mark keeps what was taken and is read, with the turn, only once its whole worth is taken. Returns 1 when
// a turn was spent, else 0.
export function marks_confirm(game, lv, slot) {
  const piece = game_here(game).piece;
  game_events_clear(game);
  game_msg_clear(game);
  if (!marks_live(game, lv, slot)) return 0;
  const put = marks_gain(game, lv, slot);
  if (put === 0) {
    game_set_msg(game, MSG_MARK_FULL, 0, 0);
    return 0;
  }
  game_count_press(game);
  const got = hold_mat_add(game, MAT_D, put);
  const took = piece.took[slot] + got;
  piece_set_took(piece, slot, took);
  if (took >= marks_worth(lv)) piece_set_read(piece, slot, game.trip.turn);
  game_emit(game, EV_READ_MARK, MAT_D, got);
  game_set_msg(game, MSG_READ_MARK, got, 0);
  return 1;
}

// Whether the mark at place `slot` can be read now: 1 or 0 (a press can read it: unfaded, unread, a gain above 0). The caller has checked
// that the tile is lifted and ground to reach it lies beside it.
export function marks_left(game, lv, slot) {
  return marks_live(game, lv, slot) && marks_gain(game, lv, slot) > 0 ? 1 : 0;
}

// Is tile (x, y) on the walk view's screen (the reference's onScreen: the whole tile inside the view)? The view follows him to where it
// keeps him in sight; the rewrite's camera rests live in main.mjs (render), which the rules cannot read, so this is the view centred on his
// tile and kept inside the picture: it can differ from the camera's rest.
export function marks_on_screen(game, lv, x, y) {
  const pic_w = (lv.grid.width + 2 * APRON) * TILE;
  const pic_h = (lv.grid.height + 2 * APRON) * TILE;
  let cx = (game.x + APRON) * TILE + (TILE >> 1) - (VIEW_W >> 1);
  let cy = (game.y + APRON) * TILE + (TILE >> 1) - (VIEW_H >> 1);
  cx = cx > pic_w - VIEW_W ? pic_w - VIEW_W : cx;
  cy = cy > pic_h - VIEW_H ? pic_h - VIEW_H : cy;
  cx = cx < 0 ? 0 : cx;
  cy = cy < 0 ? 0 : cy;
  const px = (x + APRON) * TILE;
  const py = (y + APRON) * TILE;
  return px >= cx && px + TILE <= cx + VIEW_W && py >= cy && py + TILE <= cy + VIEW_H ? 1 : 0;
}

// The nearest mark to face for "Face the strike mark" (nearStrike): the unread, unfaded mark he has seen, on the screen, with a gain above
// 0; 1 and out.x, out.y, out.distance (Manhattan distance from him) filled, or 0 for none. The first of the nearest in the list wins a tie.
// The mark on his own tile is none: there is no way to face it (it is read by stepping off and facing it); "N to take" still counts it.
export function marks_near(game, lv, out) {
  let best = -1;
  let best_d = 0;
  for (let feature = 0; feature < lv.feat_n; feature++) {
    const distance = mark_to_face(game, lv, feature);
    if (distance > 0 && (best < 0 || distance < best_d)) { best = feature; best_d = distance; }
  }
  if (best < 0) return 0;
  out.x = lv.feat_x[best];
  out.y = lv.feat_y[best];
  out.distance = best_d;
  return 1;
}

// The distance to the mark at `feature` when it is one to face (live, with a gain, seen, on screen); 0 for none and for his own tile.
function mark_to_face(game, lv, feature) {
  if (lv.feat_kind[feature] !== FEAT_MARK || !marks_live(game, lv, feature) || marks_gain(game, lv, feature) === 0) return 0;
  const x = lv.feat_x[feature];
  const y = lv.feat_y[feature];
  if (!seen_is_seen(game, lv, x, y) || marks_on_screen(game, lv, x, y) === 0) return 0;
  return Math.abs(x - game.x) + Math.abs(y - game.y);
}

// The world turn needs no call here: a mark fades by the turn it is read at (mark_faded). The storm's fresh marks draw from the turn's own
// stream (rules/turn-storm.mjs: the pick is drawn, the tile is not placed yet).
