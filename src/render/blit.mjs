// The two sprite blitters of the world view, over a picture of palette numbers (dst, dw x dh). Index 0 is "nothing" and leaves what lies under it.
// A sprite's top-left is at (x, y) in world-picture pixels; the destination's own origin is (ox, oy) in the same pixels (the camera), so a sprite is clipped to the picture.
// cut, when given, is the dither disc { cx, cy } (its centre in world-picture pixels) and drops the pixels the disc covers. lut, when given, is a light table: a number is written as lut[number].
import { CUT_RADIUS, CUT_THRESHOLD, BAYER4 } from '../data/walk.mjs';

const CUT_R2 = CUT_RADIUS * CUT_RADIUS;

export function cut_new() {
  return { cx: 0, cy: 0 };
}

// The dither disc: a pixel within CUT_RADIUS of the centre is dropped where the Bayer matrix reads under CUT_THRESHOLD.
function cut_hit(cut, px, py) {
  if (BAYER4[(py & 3) * 4 + (px & 3)] >= CUT_THRESHOLD) return false;
  return (px - cut.cx) * (px - cut.cx) + (py - cut.cy) * (py - cut.cy) < CUT_R2;
}

// A picture stored plainly: w x h numbers from src at base. mirror turns it round its middle.
export function blit_raw(dst, dw, dh, ox, oy, x, y, src, base, w, h, mirror, cut, lut) {
  for (let j = 0; j < h; j++) {
    const dy = y + j - oy;
    if (dy < 0 || dy >= dh) continue;
    for (let i = 0; i < w; i++) {
      const dx = x + i - ox;
      if (dx < 0 || dx >= dw) continue;
      const c = src[base + j * w + (mirror ? w - 1 - i : i)];
      if (c === 0) continue;
      if (cut && cut_hit(cut, x + i, y + j)) continue;
      dst[dy * dw + dx] = lut ? lut[c] : c;
    }
  }
}

// A picture stored as the tile set stores sprites: for each row, records [skip, n, n numbers] ended by [0, 0] (skip and n are 0..255; trailing nothing is not stored).
// The sprite's data starts at offset in rle.
export function blit_rle(dst, dw, dh, ox, oy, x, y, rle, offset, w, h, cut, lut) {
  let p = offset;
  for (let row = 0; row < h; row++) {
    const dy = y + row - oy;
    const live = dy >= 0 && dy < dh;
    let cx = 0;
    for (;;) {
      const skip = rle[p++];
      const n = rle[p++];
      if (skip === 0 && n === 0) break;
      cx += skip;
      if (live) {
        for (let k = 0; k < n; k++) {
          const dx = x + cx + k - ox;
          if (dx < 0 || dx >= dw) continue;
          if (cut && cut_hit(cut, x + cx + k, y + row)) continue;
          dst[dy * dw + dx] = lut ? lut[rle[p + k]] : rle[p + k];
        }
      }
      p += n;
      cx += n;
    }
  }
}
