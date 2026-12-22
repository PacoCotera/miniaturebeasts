// How the Wickle walks (art's ruling 12-22): she rocks from foot to foot, her two walk frames in turn (walk-left, walk-right), 220 ms each,
// no idle between, and is set down by her SOLE: each foot lands WICKLE_STEP_PX ahead of the last, so a tile (48 px) takes 12 frames, and an
// even slide, which drags the planted foot, is not used. Going east the frame's left edge moves -2 px from walk-left to walk-right and +10
// from walk-right to walk-left (the sole, 12 and 18 px in from the edge, then lands 4 px on each time); going west the same numbers
// mirrored, the frames turned; going up or down the frames alternate in place and the frame moves 4 px a step. The last step ends exactly
// on her tile, where she stands in her idle.
import { WILD_TWEEN_MS } from '../data/effects.mjs';

export const WICKLE_STEP_MS = 220;
export const WICKLE_STEP_PX = 4;
const STEP_LEFT_EDGE = 8;    // two frames carry the frame's left edge 8 px on: 4 px of sole a step
const STEP_BACK = 2;         // the right-foot frame sits this much behind the left-foot frame's edge

// The frames she takes to cross dx, dy (pixels): one for each WICKLE_STEP_PX of the longer way, at least one.
export const wickle_steps = (dx, dy) => Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy)) / WICKLE_STEP_PX));

// How long she takes to cross dx, dy.
export const wickle_ms = (dx, dy) => wickle_steps(dx, dy) * WICKLE_STEP_MS;

// Where the frame's left edge is after `done` frames of a walk of whole steps, east: 0, -2, 8, 6, 16 ... (north and south have none).
const edge_after = (done) => STEP_LEFT_EDGE * (done >> 1) - STEP_BACK * (done & 1);

// The foot she stands on: 0 walk-left, 1 walk-right, by the frames since her walk began.
const foot_at = (fx, slot, now) => Math.max(0, Math.floor((now - fx.wild_at[slot]) / WICKLE_STEP_MS)) & 1;

// The walk of slot `slot` at `now` (ms) while it lasts: `out` is where the tile's corner she is drawn at is (out.x, out.y), and returned.
export function wickle_at(fx, slot, now, out) {
  const dx = fx.wild_to_x[slot] - fx.wild_from_x[slot], dy = fx.wild_to_y[slot] - fx.wild_from_y[slot], steps = wickle_steps(dx, dy);
  const done = Math.max(0, Math.floor((now - fx.wild_at[slot]) / WICKLE_STEP_MS));
  out.x = fx.wild_from_x[slot] + Math.round((dx * edge_after(done)) / (WICKLE_STEP_PX * steps));
  out.y = fx.wild_from_y[slot] + Math.round((dy * done) / steps);
  return out;
}

// How long the slide of slot `slot` lasts (fx.wild_foot says she walks by her feet): hers by her steps, the others' WILD_TWEEN_MS.
export const slide_ms = (fx, slot) => (fx.wild_foot[slot] === 1
  ? wickle_ms(fx.wild_to_x[slot] - fx.wild_from_x[slot], fx.wild_to_y[slot] - fx.wild_from_y[slot]) : WILD_TWEEN_MS);

// In tall grass she is drawn WICKLE_GRASS_DROP px lower, and WICKLE_HIDE_DROP px lower while she hides (ST_HIDDEN, set by a later build):
// the grass's front tufts, drawn after her, stand over her (wild-motion.mjs wickle_drop).
export const WICKLE_GRASS_DROP = 4;
export const WICKLE_HIDE_DROP = 12;

// The half of her slide a creature in slot `slot` is in (0 or 1: the Wickle's is the foot she stands on, which her walk frame follows), -1
// when she does not slide or, `walks` 0, does not walk.
export function slide_step(fx, slot, now, walks) {
  const elapsed = now - fx.wild_at[slot];
  const moves = fx.wild_from_x[slot] !== fx.wild_to_x[slot] || fx.wild_from_y[slot] !== fx.wild_to_y[slot];
  if (elapsed >= slide_ms(fx, slot) || !moves) return -1;
  if (fx.wild_foot[slot] === 1) return foot_at(fx, slot, now);
  return walks === 1 ? Number(elapsed * 2 >= WILD_TWEEN_MS) : -1;
}
