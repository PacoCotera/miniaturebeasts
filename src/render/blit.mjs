// The two sprite blitters of the world view, over a picture of palette numbers. Index 0 is "nothing" and leaves what lies under it. A
// sprite's top-left is at (x, y) in the destination's own pixels and the sprite is clipped to the picture; a caller with a camera
// subtracts its corner first. lut, when given, is a light table: a number is written as lut[number]; the picture's rim, when it has
// one, is a second table a number goes through after it.
import { lamp_hit } from './light.mjs';
import { VIEW_W, VIEW_H, CUT_RADIUS, CUT_THRESHOLD, BAYER4, TILE, PAWN_DX, PAWN_DY, PAWN_SIZE } from '../data/walk.mjs';
import { CLEAR_PAD, CLEAR_ROUND, CLEAR_STEP1, CLEAR_STEP2, CLEAR_THRESHOLD1, CLEAR_THRESHOLD2 } from '../data/walk.mjs';

const CUT_R2 = CUT_RADIUS * CUT_RADIUS;

// The dither disc: its centre (cx, cy) in world pixels, and the camera's corner (ox, oy) that turns the destination's pixels into world
// pixels. The Bayer matrix is read in world pixels, so the pattern stays put while the camera moves.
// More discs can be opened at once (count of them, centres more_x[k], more_y[k]): one over each one under a crown (cut-set.mjs).
export function cut_new(more = 0) {
  return {
    cx: 0, cy: 0, ox: 0, oy: 0, count: 0, more_x: new Int32Array(more), more_y: new Int32Array(more),
    live_main: false, live_n: 0, live_x: new Int32Array(more), live_y: new Int32Array(more)
  };
}

// The dither disc: a pixel within CUT_RADIUS of the centre is dropped where the Bayer matrix reads under CUT_THRESHOLD.
// Over a creature under a crown (centre = her tile's middle) the core is her whole picture and CLEAR_PAD px more with no crown pixel, and
// two dithered steps lie outside it.
const BOX_X0 = PAWN_DX - (TILE >> 1) - CLEAR_PAD, BOX_X1 = PAWN_DX + PAWN_SIZE - 1 - (TILE >> 1) + CLEAR_PAD;
const BOX_Y0 = PAWN_DY - (TILE >> 1) - CLEAR_PAD, BOX_Y1 = PAWN_DY + PAWN_SIZE - 1 - (TILE >> 1) + CLEAR_PAD;

const REACH_X0 = BOX_X0 - CLEAR_STEP2, REACH_X1 = BOX_X1 + CLEAR_STEP2, REACH_Y0 = BOX_Y0 - CLEAR_STEP2, REACH_Y1 = BOX_Y1 + CLEAR_STEP2;

// How far at lies outside [lo, hi]: 0 inside.
function outside(at, lo, hi) {
  return at < lo ? lo - at : at > hi ? at - hi : 0;
}

const R1_2 = (CLEAR_ROUND + CLEAR_STEP1) ** 2, R2_2 = (CLEAR_ROUND + CLEAR_STEP2) ** 2, R0_2 = CLEAR_ROUND * CLEAR_ROUND;
const CORE_X0 = BOX_X0 + CLEAR_ROUND, CORE_X1 = BOX_X1 - CLEAR_ROUND, CORE_Y0 = BOX_Y0 + CLEAR_ROUND, CORE_Y1 = BOX_Y1 - CLEAR_ROUND;

function clear_hit(dx, dy, bayer) {
  if (dx < REACH_X0 || dx > REACH_X1 || dy < REACH_Y0 || dy > REACH_Y1) return false;
  // the box is drawn in by CLEAR_ROUND on every side, so that the rings round it have rounded corners and its straight edges stay put
  const ex = outside(dx, CORE_X0, CORE_X1), ey = outside(dy, CORE_Y0, CORE_Y1);
  const d2 = ex * ex + ey * ey;
  if (d2 <= R0_2) return true;
  if (d2 <= R1_2) return bayer < CLEAR_THRESHOLD1;
  return d2 <= R2_2 && bayer < CLEAR_THRESHOLD2;
}

// Whether the span lo..hi meets the span centre + r0 .. centre + r1.
function near(lo, hi, centre, r0, r1) {
  return hi >= centre + r0 && lo <= centre + r1;
}

// Which of the cut's discs reach the box (x, y, width, height) of a sprite in the destination's pixels, found once for the sprite: the
// cut's live_main says whether the main disc does, live_x and live_y hold the centres of the more discs that do; true when any does.
function cut_live(cut, x, y, width, height) {
  const wx0 = x + cut.ox, wx1 = wx0 + width - 1, wy0 = y + cut.oy, wy1 = wy0 + height - 1;
  cut.live_main = near(wx0, wx1, cut.cx, -CUT_RADIUS, CUT_RADIUS) && near(wy0, wy1, cut.cy, -CUT_RADIUS, CUT_RADIUS);
  cut.live_n = 0;
  for (let k = 0; k < cut.count; k++) {
    const mx = cut.more_x[k], my = cut.more_y[k];
    if (!near(wx0, wx1, mx, REACH_X0, REACH_X1) || !near(wy0, wy1, my, REACH_Y0, REACH_Y1)) continue;
    cut.live_x[cut.live_n] = mx;
    cut.live_y[cut.live_n++] = my;
  }
  return cut.live_main || cut.live_n > 0;
}

function cut_hit(cut, px, py) {
  const wx = px + cut.ox;
  const wy = py + cut.oy;
  const bayer = BAYER4[(wy & 3) * 4 + (wx & 3)];
  if (cut.live_main && bayer < CUT_THRESHOLD && (wx - cut.cx) * (wx - cut.cx) + (wy - cut.cy) * (wy - cut.cy) < CUT_R2) return true;
  for (let k = 0; k < cut.live_n; k++) {
    if (clear_hit(wx - cut.live_x[k], wy - cut.live_y[k], bayer)) return true;
  }
  return false;
}

// A box: its top left corner and its size, in whatever coordinates the drawing function that takes it works in.
export function rect(x, y, width, height) {
  return { x, y, w: width, h: height };
}

// What a frame of the world is painted into: the view's picture of palette numbers and the place's pixel at its top left corner (the
// camera's). A thing is placed by its place pixel; the port takes the camera off.
export function port_of(pixels, cam) {
  return { pixels, x: cam.x, y: cam.y };
}

// A picture stored plainly: width x height numbers. flip turns it round its middle. rim is a second light table the picture goes through
// after its own (the Tuikis's pool of light, render/pool.mjs) or null.
export function pic_of(pixels, width, height, flip) {
  return { pixels, width: width, height: height, flip, rim: null };
}

// A picture stored plainly, laid on the world view (VIEW_W wide), through the light table lut or null.
export function blit_raw(view, x, y, pic, lut) {
  const { pixels, width, height, flip } = pic;
  const j0 = Math.max(0, -y);
  const j1 = Math.min(height, VIEW_H - y);
  const i0 = Math.max(0, -x);
  const i1 = Math.min(width, VIEW_W - x);
  for (let j = j0; j < j1; j++) {
    for (let i = i0; i < i1; i++) {
      const colour = pixels[j * width + (flip ? width - 1 - i : i)];
      if (colour === 0) continue;
      const shown = lut ? lut[colour] : colour;
      view[(y + j) * VIEW_W + x + i] = pic.rim ? pic.rim[shown] : shown;
    }
  }
}

// A picture stored plainly, laid on the port at the place pixel (x, y), through the light table lut or null.
export function port_blit(port, x, y, pic, lut) {
  blit_raw(port.pixels, x - port.x, y - port.y, pic, lut);
}

// The destination of an RLE sprite: the picture dst, dw wide, the light table lut (or null) and the dither disc cut (or null),
// which drops the pixels it covers; light (or null) says each pixel's colour from its place in dst and its own, in the table's stead.
// The canvas's `lamp` (light.mjs lamp_for, or null) turns a pixel past the night's lamp dark, as the ground there is.
export function canvas_new(dst, dw, lut, cut, light = null) {
  return { dst, dw, lut, cut, light, lamp: null };
}

// Sprite `kind` of a tile set as the blitter reads it: its RLE bytes, where its record starts, its size and its anchor. Made
// once for each set and kind.
const sprites = new WeakMap();
export function spr_of(set, kind) {
  let known = sprites.get(set);
  if (known === undefined) {
    known = [];
    sprites.set(set, known);
  }
  if (known[kind] === undefined) {
    known[kind] = {
      rle: set.sprite_atlas, at: set.sprite_at[kind], width: set.sprite_w[kind], height: set.sprite_h[kind],
      ax: set.sprite_ax[kind], ay: set.sprite_ay[kind]
    };
  }
  return known[kind];
}

function pixel_put(canvas, x, y, colour, cut) {
  if (cut && cut_hit(cut, x, y)) return;
  if (canvas.lamp && lamp_hit(x + canvas.lamp.ox, y + canvas.lamp.oy, canvas.lamp.light)) {
    canvas.dst[y * canvas.dw + x] = 0;
    return;
  }
  canvas.dst[y * canvas.dw + x] = canvas.light ? canvas.light(x, y, colour) : canvas.lut ? canvas.lut[colour] : colour;
}

// The cut a sprite is drawn through: null when no disc touches it, and it is drawn by the plain path.
function cut_of(canvas, x, y, spr) {
  return canvas.cut && cut_live(canvas.cut, x, y, spr.width, spr.height) ? canvas.cut : null;
}

// A picture stored as the tile set stores sprites: for each row, records [skip, run, run numbers] ended by [0, 0] (skip and run are 0..255;
// trailing nothing is not stored).
export function blit_rle(canvas, x, y, spr) {
  const { rle } = spr;
  const cut = cut_of(canvas, x, y, spr);
  const dh = canvas.dst.length / canvas.dw;
  let cursor = spr.at;
  for (let row = 0; row < spr.height; row++) {
    let cx = x;
    for (;;) {
      const skip = rle[cursor++];
      const run = rle[cursor++];
      if (skip === 0 && run === 0) break;
      cx += skip;
      const k1 = Math.min(run, canvas.dw - cx);
      if (y + row >= 0 && y + row < dh) {
        for (let k = Math.max(0, -cx); k < k1; k++) pixel_put(canvas, cx + k, y + row, rle[cursor + k], cut);
      }
      cursor += run;
      cx += run;
    }
  }
}
