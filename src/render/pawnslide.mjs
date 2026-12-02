// The pawn's slide from tile to tile, as the reference draws it (its tween(): the drawn position moves linearly from where it was drawn
// to the new tile, 110 ms for a tapped step and 150 ms for a step of a held arrow; a step taken mid-slide starts from where the pawn is
// drawn). The rules move him at once; only the drawing slides. A held arrow draws the stand frame and the step frame in turn every 75 ms
// of the slide (the reference's f2); a tap draws the one creep frame. Whole numbers only; time is handed in.
import { PAWN_TWEEN_MS, PAWN_WALK_TWEEN_MS, PAWN_FRAME_MS } from '../data/effects.mjs';
import { TILE, APRON } from '../data/walk.mjs';

export function pawn_slide_new() {
  return { cell: -1, from_x: 0, from_y: 0, to_x: 0, to_y: 0, at: 0, dur: PAWN_TWEEN_MS, x: 0, y: 0, settled: 1 };
}

function slide_pos(s, now, motion) {
  const e = now - s.at;
  if (motion === 0 || e >= s.dur) { s.x = s.to_x; s.y = s.to_y; return; }
  s.x = s.from_x + Math.round(((s.to_x - s.from_x) * e) / s.dur);
  s.y = s.from_y + Math.round(((s.to_y - s.from_y) * e) / s.dur);
}

// Called before each draw: the pawn's drawn position now, in place pixels (the tile's corner), in s.x and s.y.
// `walk` is 1 when the step was one of a held arrow.
export function pawn_sync(s, g, now, motion, walk) {
  const tx = (g.x + APRON) * TILE;
  const ty = (g.y + APRON) * TILE;
  if (s.cell !== g.cell) {
    s.cell = g.cell;
    s.from_x = tx; s.from_y = ty; s.to_x = tx; s.to_y = ty; s.at = now - s.dur;
  } else if (s.to_x !== tx || s.to_y !== ty) {
    slide_pos(s, now, motion);
    s.dur = walk === 1 ? PAWN_WALK_TWEEN_MS : PAWN_TWEEN_MS;
    s.from_x = s.x; s.from_y = s.y; s.to_x = tx; s.to_y = ty; s.at = motion === 0 ? now - s.dur : now;
    s.settled = 0;
  }
  slide_pos(s, now, motion);
  if (now - s.at >= s.dur || motion === 0) s.settled = 1;
}

// Is the pawn still sliding, or has the draw not yet shown him on his tile? (The frame loop draws again until it has.)
export function pawn_sliding(s, now) {
  return s.settled === 0 || now - s.at < s.dur ? 1 : 0;
}

// The step frame of a held arrow's slide: 0 or 1, the stand frame first, every PAWN_FRAME_MS.
export function pawn_step_frame(s, now, motion) {
  if (motion === 0 || now - s.at >= s.dur) return 0;
  return Math.floor((now - s.at) / PAWN_FRAME_MS) % 2;
}
