// How the kinds that walk by their pictures walk (the Wickle, the Tuliko): one row a kind in FOOT_WALKS, its pictures in turn, how many px
// each picture is on from the one before and how long it shows. A tile is the pictures of the row (or its row repeated) that bring her
// 48 px on: each picture stands where it lands, no slide between, so no foot drags. She ends on her tile, on idle-0 (then she stands in
// her own idle). Up and down the same. The game moves her a tile an action and a held arrow takes several a second, so she keeps up with
// her tile: a new move starts where she is drawn, but never more than one tile from the new tile (near_tile).
// The Wickle (art's ruling 12-22, bus 0a9761): eight pictures of 55 ms, 6 px each: walk-left, idle-0, walk-right, idle-0, twice over.
// The Tuliko (design 12-22 17:18): six pictures of 75 ms, 8 px each (48 px in 450 ms): walk-0 to walk-5, drawn for 1 px of ground a
// picture; if her planted foot slides at 8 px, art is shown 4 px at 12 pictures of 40 ms (pics twice over) and says which reads better.
import { WILD_TWEEN_MS } from '../data/effects.mjs';
import { TILE } from '../data/walk.mjs';
import { FACE_ROWS } from '../data/round.mjs';

// The numbers of the walks, together (art's eye changes them here), one row a kind in the order of FOOT_KINDS (wild-motion.mjs: the Wickle,
// the Tuliko): how many px each picture is on from the one before, how long it shows, and its pictures in turn as places in the kind's
// row (its four idle frames come first). A kind's number in fx.wild_foot is 1 + its row, 0 for a kind that does not walk by its pictures.
export const FOOT_WALKS = [
  { px: 6, ms: 55, pics: [4, 0, 5, 0] },
  { px: 8, ms: 75, pics: [4, 5, 6, 7, 8, 9] },
];
const walk_of = (fx, slot) => FOOT_WALKS[fx.wild_foot[slot] - 1];

// The pictures slot `slot` takes to cross dx, dy (pixels): one for each px of the longer way, at least one.
const foot_steps = (walk, dx, dy) => Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy)) / walk.px));

// How many pictures of a walk of `steps` have shown `elapsed` ms after it began (the first at once).
const shown = (walk, elapsed, steps) => Math.min(steps, Math.max(0, Math.floor(elapsed / walk.ms)) + 1);

// A Tuliko's drop (rules/drop.mjs): her tile moves down a face, FACE_ROWS + 1 rows or more at once. She is drawn the whole way from the
// lip to the foot in DROP_MS, on her hop picture. No other walk of hers is a tile and a half long, so the walk's own start says it is one.
export const DROP_PX = (FACE_ROWS + 1) * TILE;
export const DROP_MS = 300;
export const dropping = (fx, slot) => (fx.wild_foot[slot] > 0 && fx.wild_to_y[slot] - fx.wild_from_y[slot] >= DROP_PX ? 1 : 0);

// The walk of slot `slot` at `now` (ms) while it lasts: `out` is where the tile's corner she is drawn at is (out.x, out.y), and returned.
export function foot_at(fx, slot, now, out) {
  const walk = walk_of(fx, slot);
  const dx = fx.wild_to_x[slot] - fx.wild_from_x[slot], dy = fx.wild_to_y[slot] - fx.wild_from_y[slot], steps = foot_steps(walk, dx, dy);
  if (dropping(fx, slot) === 1) {
    const part = Math.min(1, (now - fx.wild_at[slot]) / DROP_MS);
    out.x = fx.wild_from_x[slot] + Math.round(dx * part);
    out.y = fx.wild_from_y[slot] + Math.round(dy * part);
    return out;
  }
  const done = shown(walk, now - fx.wild_at[slot], steps);
  out.x = fx.wild_from_x[slot] + Math.round((dx * done) / steps);
  out.y = fx.wild_from_y[slot] + Math.round((dy * done) / steps);
  return out;
}

// Where a new walk of slot `slot` to (tx, ty) starts when she is drawn at `at`: where she is, but never more than one tile from the new
// tile (a held arrow moves her tile faster than she walks). The others start where they are.
const near_tile = (at, to) => Math.min(to + TILE, Math.max(to - TILE, at));
export function walk_from(fx, slot, at, tx, ty) {
  if (fx.wild_foot[slot] === 0) return at;
  const drop = ty - fx.wild_to_y[slot] >= DROP_PX;   // a drop starts at the lip, where her last tile was
  at.x = drop ? fx.wild_to_x[slot] : near_tile(at.x, tx);
  at.y = drop ? fx.wild_to_y[slot] : near_tile(at.y, ty);
  return at;
}

// How long the slide of slot `slot` lasts (fx.wild_foot says she walks by her pictures): hers by her pictures, the others' WILD_TWEEN_MS.
export const slide_ms = (fx, slot) => {
  if (fx.wild_foot[slot] === 0) return WILD_TWEEN_MS;
  if (dropping(fx, slot) === 1) return DROP_MS;
  const walk = walk_of(fx, slot);
  return foot_steps(walk, fx.wild_to_x[slot] - fx.wild_from_x[slot], fx.wild_to_y[slot] - fx.wild_from_y[slot]) * walk.ms;
};

// In tall grass the Wickle is drawn WICKLE_GRASS_DROP px lower while she moves; the rows of her picture below the line her soles stand on
// are not drawn (she sinks into it). Keeping still or asleep there she is not lowered: the grass clump (pieces art) is drawn after her,
// over her feet (wild-motion.mjs wickle_drop, render/pieces.mjs wickle_clump_draw).
export const WICKLE_GRASS_DROP = 4;

// The picture of her walk a creature in slot `slot` is in (a place in her row's pics; the others': the half of the slide, 0 or 1), -1 when
// she does not slide or, `walks` 0, does not walk.
export function slide_step(fx, slot, now, walks) {
  const elapsed = now - fx.wild_at[slot];
  const moves = fx.wild_from_x[slot] !== fx.wild_to_x[slot] || fx.wild_from_y[slot] !== fx.wild_to_y[slot];
  if (elapsed >= slide_ms(fx, slot) || !moves) return -1;
  if (fx.wild_foot[slot] > 0) {
    if (dropping(fx, slot) === 1) return 0;
    const walk = walk_of(fx, slot);
    const steps = foot_steps(walk, fx.wild_to_x[slot] - fx.wild_from_x[slot], fx.wild_to_y[slot] - fx.wild_from_y[slot]);
    return (shown(walk, elapsed, steps) - 1) % walk.pics.length;
  }
  return walks === 1 ? Number(elapsed * 2 >= WILD_TWEEN_MS) : -1;
}
