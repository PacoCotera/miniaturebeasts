// The strike marks: what the check button is and does for a mark in front, whether one can be read, the nearest to face, and what the world turn does to them (the reference's strikeWorth, strikeGain, readStrike
// :1368-1378, nearStrike :894, the label :2916, index.html f901589). A mark is a place `slot` of the level's list (lv.feat_kind[slot] === FEAT_MARK: a baked one has lv.feat_age[slot], a fresh one has
// lv.feat_fresh[slot] > 0 and its turn in g.place[...].piece.fresh_born); what the place keeps is state/pieces.mjs (took, read); this file writes only through its writers.
import { CHECK_NONE, CHECK_READ_MARK, CHECK_MARK_FULL, EV_READ_MARK, MSG_READ_MARK, MSG_MARK_FULL } from '../data/codes.mjs';
import { FEAT_MARK } from '../data/pieces.mjs';
import { STRIKE_DATA } from '../data/marks.mjs';
import { GROUND_TIER } from '../data/end.mjs';
import { MAT_D, CAP } from '../data/hold.mjs';
import { TILE, APRON, VIEW_W, VIEW_H } from '../data/walk.mjs';
import { game_events_clear, game_msg_clear, game_count_press, game_set_msg, game_emit, game_here } from '../state/game.mjs';
import { piece_set_took, piece_set_read } from '../state/pieces.mjs';
import { mark_read, mark_faded } from '../state/read-pieces.mjs';
import { seen_is_seen } from './seen.mjs';
import { hold_mat_add } from './hold.mjs';

// What a mark pays in the place the level is: the Data of the place's tier (strikeWorth).
function marks_worth(lv) {
  return STRIKE_DATA[GROUND_TIER[lv.ground]];
}

// Is the mark at place `slot` one to act on: not faded and not read (the reference's `!strikeFaded(f) && !strikeIsRead`).
function marks_live(g, lv, slot) {
  const p = game_here(g).piece;
  return mark_faded(lv, p, slot, g.trip.turn) === 0 && !mark_read(p, slot);
}

// What a press on the mark would add (strikeGain): its worth less what was already taken, no more than the hold has room for; never below 0.
function marks_gain(g, lv, slot) {
  const left = marks_worth(lv) - game_here(g).piece.took[slot];
  const room = CAP - g.hold.mat[MAT_D];
  const gain = left < room ? left : room;
  return gain > 0 ? gain : 0;
}

// What the read would add, for the label's context (status check_a): 0 for a mark that is nothing to act on. rules/status.mjs sets check_a from idle_way only, so the context is not yet fed (see the report).
export function marks_check_a(g, lv, slot) {
  return marks_live(g, lv, slot) ? marks_gain(g, lv, slot) : 0;
}

// What the check button is with a mark at place `slot` in front: CHECK_READ_MARK when it is unfaded, unread and its gain fits the hold, CHECK_MARK_FULL when the hold has no room, else CHECK_NONE.
export function marks_check(g, lv, slot) {
  if (!marks_live(g, lv, slot)) return CHECK_NONE;
  return marks_gain(g, lv, slot) > 0 ? CHECK_READ_MARK : CHECK_MARK_FULL;
}

// The check button pressed on that mark: reads it into the hold (readStrike). With no room the line says so and nothing is spent and the mark stays. The mark keeps what was taken and is read, with the turn,
// only once its whole worth is taken. Returns 1 when a turn was spent, else 0.
export function marks_confirm(g, lv, slot) {
  const p = game_here(g).piece;
  game_events_clear(g);
  game_msg_clear(g);
  if (!marks_live(g, lv, slot)) return 0;
  const put = marks_gain(g, lv, slot);
  if (put === 0) {
    game_set_msg(g, MSG_MARK_FULL, 0, 0);
    return 0;
  }
  game_count_press(g);
  const got = hold_mat_add(g, MAT_D, put);
  const took = p.took[slot] + got;
  piece_set_took(p, slot, took);
  if (took >= marks_worth(lv)) piece_set_read(p, slot, g.trip.turn);
  game_emit(g, EV_READ_MARK, MAT_D, got);
  game_set_msg(g, MSG_READ_MARK, got, 0);
  return 1;
}

// Whether the mark at place `slot` can be read now: 1 or 0 (a press can read it: unfaded, unread, a gain above 0). The caller has checked that the tile is lifted and ground to reach it lies beside it.
export function marks_left(g, lv, slot) {
  return marks_live(g, lv, slot) && marks_gain(g, lv, slot) > 0 ? 1 : 0;
}

// Is tile (x, y) on the walk view's screen (the reference's onScreen: the whole tile inside the view)? The view follows him to where it keeps him in sight; the rewrite's camera rests live in main.mjs (render),
// which the rules cannot read, so this is the view centred on his tile and kept inside the picture (see the report).
function marks_on_screen(g, lv, x, y) {
  const pic_w = (lv.grid.w + 2 * APRON) * TILE;
  const pic_h = (lv.grid.h + 2 * APRON) * TILE;
  let cx = (g.x + APRON) * TILE + (TILE >> 1) - (VIEW_W >> 1);
  let cy = (g.y + APRON) * TILE + (TILE >> 1) - (VIEW_H >> 1);
  cx = cx > pic_w - VIEW_W ? pic_w - VIEW_W : cx;
  cy = cy > pic_h - VIEW_H ? pic_h - VIEW_H : cy;
  cx = cx < 0 ? 0 : cx;
  cy = cy < 0 ? 0 : cy;
  const px = (x + APRON) * TILE;
  const py = (y + APRON) * TILE;
  return px >= cx && px + TILE <= cx + VIEW_W && py >= cy && py + TILE <= cy + VIEW_H ? 1 : 0;
}

// The nearest mark to face for "Face the strike mark" (nearStrike): the unread, unfaded mark he has seen, on the screen, with a gain above 0; 1 and out.x, out.y, out.d (Manhattan distance from him) filled,
// or 0 for none. The first of the nearest in the list wins a tie.
export function marks_near(g, lv, out) {
  let best = -1;
  let best_d = 0;
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] !== FEAT_MARK || !marks_live(g, lv, s) || marks_gain(g, lv, s) === 0) continue;
    const x = lv.feat_x[s];
    const y = lv.feat_y[s];
    if (!seen_is_seen(g, lv, x, y) || marks_on_screen(g, lv, x, y) === 0) continue;
    const d = Math.abs(x - g.x) + Math.abs(y - g.y);
    if (best < 0 || d < best_d) { best = s; best_d = d; }
  }
  if (best < 0) return 0;
  out.x = lv.feat_x[best];
  out.y = lv.feat_y[best];
  out.d = best_d;
  return 1;
}

// The world turns (rules/turn.mjs turn_pass): the fade needs no call (a mark is faded by the turn it is read at, mark_faded). The fresh marks of the storm wait: freshStrike draws from the turn's own stream
// (makeRng(hash(seed, 'turn', t)), :4036) after the roaming creatures' and the stones' draws, which the rewrite's turn does not make yet; a mark placed by another draw would differ from the reference's
// (docs/weather.md, rewrite-turn-stream-1). Nothing changes here until that job ports the stream.
export function marks_turn(g, lv) {
}
