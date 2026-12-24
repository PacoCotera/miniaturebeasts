// A pushed slab's glide from its old tile to the new one, straight, no bounce (as the pawn's, render/pawnslide.mjs). The rule moves the slab
// at once; only the drawing glides, one slab at a time. The positions are the tile's corner in place pixels, the apron counted (as the pawn's).

const SLAB_SLIDE_MS = 150;   // a pushed slab glides to its new tile in this time (as a held arrow's step, PAWN_WALK_TWEEN_MS)

export function slab_slide_new() {
  return { slot: -1, from_x: 0, from_y: 0, to_x: 0, to_y: 0, at: 0, x: 0, y: 0 };
}

// A push of slab `slot` that lands on the tile corner (to_x, to_y), one tile (step_x, step_y) away from where it lay.
export function slab_slide_start(slide, slot, to_x, to_y, step_x, step_y, now) {
  slide.slot = slot;
  slide.to_x = to_x; slide.to_y = to_y;
  slide.from_x = to_x - step_x; slide.from_y = to_y - step_y;
  slide.at = now;
}

// Is slab `slot` still gliding at `now`?
export function slab_sliding(slide, slot, now) {
  return slide.slot === slot && now - slide.at < SLAB_SLIDE_MS ? 1 : 0;
}

// Where the gliding slab is drawn at `now`, in slide.x and slide.y.
export function slab_slide_pos(slide, now) {
  const elapsed = now - slide.at;
  slide.x = slide.from_x + Math.round(((slide.to_x - slide.from_x) * elapsed) / SLAB_SLIDE_MS);
  slide.y = slide.from_y + Math.round(((slide.to_y - slide.from_y) * elapsed) / SLAB_SLIDE_MS);
}
