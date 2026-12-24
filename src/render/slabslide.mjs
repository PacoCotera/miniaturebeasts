// A pushed slab's glide from its old tile to the new one, straight, no bounce (as the pawn's, render/pawnslide.mjs). The rule moves the
// slab at once; only the drawing glides, one slab at a time. The positions are the tile's corner in place pixels, the apron counted.
import { DIR_DX, DIR_DY, TILE, APRON } from '../data/walk.mjs';
import { UNDER_NONE } from '../data/hold.mjs';

const SLAB_SLIDE_MS = 150;   // a pushed slab glides to its new tile in this time (as a held arrow's step, PAWN_WALK_TWEEN_MS)

export function slab_slide_new() {
  return { slot: -1, from_x: 0, from_y: 0, to_x: 0, to_y: 0, at: 0 };
}

// A push of slab `slot` that lies now on tile `at` ({ x, y }), pushed the way `facing` says.
export function slab_slide_start(glide, slot, at, facing, now) {
  glide.slot = slot;
  glide.to_x = (at.x + APRON) * TILE; glide.to_y = (at.y + APRON) * TILE;
  glide.from_x = glide.to_x - DIR_DX[facing] * TILE; glide.from_y = glide.to_y - DIR_DY[facing] * TILE;
  glide.at = now;
}

// The EV_PUSHED `event`, its slab now on tile `at` ({ x, y }): it slides from the tile it left (when motion is on); `at` becomes that tile,
// where the star of what lay under it shows. 0 comes back when nothing lay under it (the slide starts all the same).
export function slab_pushed(glide, game, event, at, clock) {
  if (clock.motion === 1) slab_slide_start(glide, game.ev_a[event], at, game.facing, clock.now);
  at.x -= DIR_DX[game.facing]; at.y -= DIR_DY[game.facing];
  return game.ev_b[event] === UNDER_NONE ? 0 : 1;
}

// Is slab `slot` still gliding at `now`?
export function slab_sliding(glide, slot, now) {
  return slot >= 0 && glide.slot === slot && now - glide.at < SLAB_SLIDE_MS ? 1 : 0;
}

// Does the gliding slab lie, at `now`, on the tile it has just left, the one a pod at (tx, ty) lies on?
export function slab_left_at(glide, tx, ty, now) {
  const here = (tx + APRON) * TILE === glide.from_x && (ty + APRON) * TILE === glide.from_y;
  return slab_sliding(glide, glide.slot, now) === 1 && here ? 1 : 0;
}

// While slab `slot` glides: where it is drawn at `now` goes into `at` ({ x, y }, its tile's corner) and 1 comes back; else 0.
export function slab_slide_at(glide, slot, now, at) {
  if (slab_sliding(glide, slot, now) === 0) return 0;
  const elapsed = now - glide.at;
  at.x = glide.from_x + Math.round(((glide.to_x - glide.from_x) * elapsed) / SLAB_SLIDE_MS);
  at.y = glide.from_y + Math.round(((glide.to_y - glide.from_y) * elapsed) / SLAB_SLIDE_MS);
  return 1;
}
