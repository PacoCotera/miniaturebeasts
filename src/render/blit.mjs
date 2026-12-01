// The two sprite blitters of the world view, over a picture of palette numbers (dst, dw x dh). Index 0 is "nothing" and leaves what lies
// under it. A sprite's top-left is at (x, y) in world-picture pixels; the destination's own origin is (ox, oy) in the same pixels (the
// camera), so a sprite is clipped to the picture. cut, when given, is the dither disc { cx, cy } (its centre in world-picture pixels) and
// drops the pixels the disc covers. lut, when given, is a light table: a number is written as lut[number].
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

// Whether the pixel (px, py) of the picture is kept: it is not nothing and the disc does not cover it.
function pixel_kept(cut, c, px, py) {
  if (c === 0) return false;
  return !(cut && cut_hit(cut, px, py));
}

// A picture stored plainly: w x h numbers from src at base. mirror turns it round its middle.
export function blit_raw(dst, dw, dh, ox, oy, x, y, src, base, w, h, mirror, cut, lut) {
  const j0 = Math.max(0, oy - y);
  const j1 = Math.min(h, dh + oy - y);
  const i0 = Math.max(0, ox - x);
  const i1 = Math.min(w, dw + ox - x);
  for (let j = j0; j < j1; j++) {
    for (let i = i0; i < i1; i++) {
      const c = src[base + j * w + (mirror ? w - 1 - i : i)];
      if (pixel_kept(cut, c, x + i, y + j)) dst[(y + j - oy) * dw + (x + i - ox)] = lut ? lut[c] : c;
    }
  }
}

// n numbers of an RLE record starting at rle[p], laid on row dy from picture pixel x0 on.
function rle_run(dst, dw, ox, dy, x0, y, rle, p, n, cut, lut) {
  const k0 = Math.max(0, ox - x0);
  const k1 = Math.min(n, dw + ox - x0);
  for (let k = k0; k < k1; k++) {
    if (cut && cut_hit(cut, x0 + k, y)) continue;
    dst[dy * dw + x0 + k - ox] = lut ? lut[rle[p + k]] : rle[p + k];
  }
}

// A picture stored as the tile set stores sprites: for each row, records [skip, n, n numbers] ended by [0, 0] (skip and n are 0..255;
// trailing nothing is not stored). The sprite's data starts at offset in rle.
export function blit_rle(dst, dw, dh, ox, oy, x, y, rle, offset, w, h, cut, lut) {
  let p = offset;
  for (let row = 0; row < h; row++) {
    const dy = y + row - oy;
    let cx = 0;
    for (;;) {
      const skip = rle[p++];
      const n = rle[p++];
      if (skip === 0 && n === 0) break;
      cx += skip;
      if (dy >= 0 && dy < dh) rle_run(dst, dw, ox, dy, x + cx, y + row, rle, p, n, cut, lut);
      p += n;
      cx += n;
    }
  }
}
