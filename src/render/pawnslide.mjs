// The pawn's slide from tile to tile, as the reference draws it (its tween(): the drawn position moves linearly from where it was drawn
// to the new tile, 110 ms for a tapped step and 150 ms for a step of a held arrow; a step taken mid-slide starts from where the pawn is
// drawn). The rules move him at once; only the drawing slides. A held arrow draws the stand frame and the step frame in turn every 75 ms
// of the slide (the reference's f2); a tap draws the one creep frame. Whole numbers only; time is handed in.
import { PAWN_TWEEN_MS, PAWN_WALK_TWEEN_MS, PAWN_FRAME_MS } from '../data/effects.mjs';
import {
  TILE, APRON, PAWN_FRAME_CREEP_DOWN, PAWN_FRAME_CREEP_LEFT, PAWN_FRAME_CREEP_UP,
  PAWN_FRAME_STAND_DOWN, PAWN_FRAME_STAND_LEFT, PAWN_FRAME_STAND_UP, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT,
} from '../data/walk.mjs';

export function pawn_slide_new() {
  return { cell: -1, from_x: 0, from_y: 0, to_x: 0, to_y: 0, at: 0, dur: PAWN_TWEEN_MS, x: 0, y: 0, settled: 1 };
}

function slide_pos(slide, now, motion) {
  const elapsed = now - slide.at;
  if (motion === 0 || elapsed >= slide.dur) { slide.x = slide.to_x; slide.y = slide.to_y; return; }
  slide.x = slide.from_x + Math.round(((slide.to_x - slide.from_x) * elapsed) / slide.dur);
  slide.y = slide.from_y + Math.round(((slide.to_y - slide.from_y) * elapsed) / slide.dur);
}

// Called before each draw: the pawn's drawn position now, in place pixels (the tile's corner), in slide.x and slide.y.
// `walk` is 1 when the step was one of a held arrow.
export function pawn_sync(slide, game, now, motion, walk) {
  const tx = (game.x + APRON) * TILE;
  const ty = (game.y + APRON) * TILE;
  if (slide.cell !== game.cell) {
    slide.cell = game.cell;
    slide.from_x = tx; slide.from_y = ty; slide.to_x = tx; slide.to_y = ty; slide.at = now - slide.dur;
  } else if (slide.to_x !== tx || slide.to_y !== ty) {
    slide_pos(slide, now, motion);
    slide.dur = walk === 1 ? PAWN_WALK_TWEEN_MS : PAWN_TWEEN_MS;
    slide.from_x = slide.x; slide.from_y = slide.y; slide.to_x = tx; slide.to_y = ty; slide.at = motion === 0 ? now - slide.dur : now;
    slide.settled = 0;
  }
  slide_pos(slide, now, motion);
  if (now - slide.at >= slide.dur || motion === 0) slide.settled = 1;
}

// Is the pawn still sliding, or has the draw not yet shown him on his tile? (The frame loop draws again until it has.)
export function pawn_sliding(slide, now) {
  return slide.settled === 0 || now - slide.at < slide.dur ? 1 : 0;
}

// The step frame of a held arrow's slide: 0 or 1, the stand frame first, every PAWN_FRAME_MS.
export function pawn_step_frame(slide, now, motion) {
  if (motion === 0 || now - slide.at >= slide.dur) return 0;
  return Math.floor((now - slide.at) / PAWN_FRAME_MS) % 2;
}

// The pawn's frame: down, left and up are baked, right is left turned round (pawn_mirror).
// A tap (walk = 0) is answered with the creep frames, as in the reference; a step of a held arrow (walk = 1) is drawn standing, and
// stepping every 75 ms of its slide (foot 0 or 1), as the reference draws it.
export function pawn_frame(facing, walk, step) {
  if (walk === 1) {
    return step + (facing === DIR_UP ? PAWN_FRAME_STAND_UP : facing === DIR_DOWN ? PAWN_FRAME_STAND_DOWN : PAWN_FRAME_STAND_LEFT);
  }
  if (facing === DIR_UP) return PAWN_FRAME_CREEP_UP;
  if (facing === DIR_LEFT || facing === DIR_RIGHT) return PAWN_FRAME_CREEP_LEFT;
  return PAWN_FRAME_CREEP_DOWN;
}

// A sprite of the tile set, its anchor on `at`, through `ink` = { lut, cut, light } (blit.mjs canvas_new; each may be null).
