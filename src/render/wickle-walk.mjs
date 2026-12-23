// How the Wickle walks (art's ruling 12-22, bus 0a9761): a tile is eight pictures of 55 ms = 440 ms: walk-left, idle-0, walk-right, idle-0,
// twice over. Each picture is 6 px on from the one before (8 x 6 = the tile's 48 px); she does not slide between them, each picture stands
// where it lands, so no foot drags. She ends on her tile, on idle-0 (then she stands in her own idle). Up and down the same, 6 px a
// picture. The game moves her a tile an action and a held arrow takes several a second, so she keeps up with her tile: a new move starts
// where she is drawn, but never more than one tile from the new tile (near_tile).
import { WILD_TWEEN_MS } from '../data/effects.mjs';
import { TILE } from '../data/walk.mjs';

// The numbers of her walk, together (art's eye changes them here):
export const WICKLE_PIC_PX = 6;    // each picture is this many px on from the one before
export const WICKLE_PIC_MS = 55;   // and shows this long
export const WICKLE_PICS = [4, 0, 5, 0];   // her pictures in turn, as places in her row (her four idle frames come first): walk-left, idle-0, walk-right, idle-0
export const WICKLE_PICS_A_TILE = TILE / WICKLE_PIC_PX;   // 8: a tile takes 8 x WICKLE_PIC_MS = 440 ms

// The pictures she takes to cross dx, dy (pixels): one for each WICKLE_PIC_PX of the longer way, at least one.
export const wickle_steps = (dx, dy) => Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy)) / WICKLE_PIC_PX));

// How long she takes to cross dx, dy.
export const wickle_ms = (dx, dy) => wickle_steps(dx, dy) * WICKLE_PIC_MS;

// How many pictures of a walk of `steps` have shown `elapsed` ms after it began (the first at once).
const shown = (elapsed, steps) => Math.min(steps, Math.max(0, Math.floor(elapsed / WICKLE_PIC_MS)) + 1);

// The walk of slot `slot` at `now` (ms) while it lasts: `out` is where the tile's corner she is drawn at is (out.x, out.y), and returned.
export function wickle_at(fx, slot, now, out) {
  const dx = fx.wild_to_x[slot] - fx.wild_from_x[slot], dy = fx.wild_to_y[slot] - fx.wild_from_y[slot], steps = wickle_steps(dx, dy);
  const done = shown(now - fx.wild_at[slot], steps);
  out.x = fx.wild_from_x[slot] + Math.round((dx * done) / steps);
  out.y = fx.wild_from_y[slot] + Math.round((dy * done) / steps);
  return out;
}

// Where a new walk of slot `slot` to (tx, ty) starts when she is drawn at `at`: where she is, but never more than one tile from the new
// tile (a held arrow moves her tile faster than she walks). The others start where they are.
const near_tile = (at, to) => Math.min(to + TILE, Math.max(to - TILE, at));
export function walk_from(fx, slot, at, tx, ty) {
  if (fx.wild_foot[slot] === 1) { at.x = near_tile(at.x, tx); at.y = near_tile(at.y, ty); }
  return at;
}

// How long the slide of slot `slot` lasts (fx.wild_foot says she walks by her pictures): hers by her pictures, the others' WILD_TWEEN_MS.
export const slide_ms = (fx, slot) => (fx.wild_foot[slot] === 1
  ? wickle_ms(fx.wild_to_x[slot] - fx.wild_from_x[slot], fx.wild_to_y[slot] - fx.wild_from_y[slot]) : WILD_TWEEN_MS);

// In tall grass she is drawn WICKLE_GRASS_DROP px lower, and WICKLE_HIDE_DROP px lower while she hides (ST_HIDDEN, set by a later build);
// the rows of her picture below the line her soles stand on out of the grass are not drawn (she sinks into it), and the grass's front
// tufts, drawn after her, stand over her (wild-motion.mjs wickle_drop, world.mjs creature_draw).
export const WICKLE_GRASS_DROP = 4;
export const WICKLE_HIDE_DROP = 12;

// The picture of her walk a creature in slot `slot` is in (the Wickle's: 0 to 3, a place in WICKLE_PICS; the others': the half of the
// slide, 0 or 1), -1 when she does not slide or, `walks` 0, does not walk.
export function slide_step(fx, slot, now, walks) {
  const elapsed = now - fx.wild_at[slot];
  const moves = fx.wild_from_x[slot] !== fx.wild_to_x[slot] || fx.wild_from_y[slot] !== fx.wild_to_y[slot];
  if (elapsed >= slide_ms(fx, slot) || !moves) return -1;
  if (fx.wild_foot[slot] === 1) {
    const steps = wickle_steps(fx.wild_to_x[slot] - fx.wild_from_x[slot], fx.wild_to_y[slot] - fx.wild_from_y[slot]);
    return (shown(elapsed, steps) - 1) % WICKLE_PICS.length;
  }
  return walks === 1 ? Number(elapsed * 2 >= WILD_TWEEN_MS) : -1;
}
