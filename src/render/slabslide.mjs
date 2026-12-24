// A pushed slab's glide from its old tile to the new one, straight, no bounce (as the pawn's, render/pawnslide.mjs). The rule moves the
// slab at once; only the drawing glides, one slab at a time. The positions are the tile's corner in place pixels, the apron counted.
import { DIR_DX, DIR_DY, TILE, APRON } from '../data/walk.mjs';

const SLAB_SLIDE_MS = 150;   // a pushed slab glides to its new tile in this time (as a held arrow's step, PAWN_WALK_TWEEN_MS)

export function slab_slide_new() {
  return { slot: -1, from_x: 0, from_y: 0, to_x: 0, to_y: 0, at: 0, x: 0, y: 0 };
}

// A push of slab `slot` that lies now on tile (tx, ty), pushed the way `facing` says.
export function slab_slide_start(glide, slot, tx, ty, facing, now) {
  glide.slot = slot;
  glide.to_x = (tx + APRON) * TILE; glide.to_y = (ty + APRON) * TILE;
  glide.from_x = glide.to_x - DIR_DX[facing] * TILE; glide.from_y = glide.to_y - DIR_DY[facing] * TILE;
  glide.at = now;
}

// Is slab `slot` still gliding at `now`?
export function slab_sliding(glide, slot, now) {
  return glide.slot === slot && now - glide.at < SLAB_SLIDE_MS ? 1 : 0;
}

// Does the gliding slab lie, at `now`, on the tile it has just left, the one a pod at (tx, ty) lies on?
export function slab_left_at(glide, tx, ty, now) {
  return slab_sliding(glide, glide.slot, now) === 1 && (tx + APRON) * TILE === glide.from_x && (ty + APRON) * TILE === glide.from_y;
}

// Where the gliding slab is drawn at `now`, in glide.x and glide.y.
export function slab_slide_pos(glide, now) {
  const elapsed = now - glide.at;
  glide.x = glide.from_x + Math.round(((glide.to_x - glide.from_x) * elapsed) / SLAB_SLIDE_MS);
  glide.y = glide.from_y + Math.round(((glide.to_y - glide.from_y) * elapsed) / SLAB_SLIDE_MS);
}
