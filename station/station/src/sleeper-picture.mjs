import { resample } from "./layered-stand.mjs";
import { blur } from "./relight.mjs";

// The solid body's box (alpha from 128) of a straight-alpha picture: { left, right, bottom } in its pixels, or null when it has none.
function bodyBox(src, cw, ch) {
  let left = cw, right = -1, bottom = -1;
  for (let row = 0; row < ch; row++) {
    for (let col = 0; col < cw; col++) {
      if (src[(row * cw + col) * 4 + 3] >= 128) { left = Math.min(left, col); right = Math.max(right, col); bottom = row; }
    }
  }
  return right < 0 ? null : { left, right, bottom };
}
// The soft contact shade under the foot: a flat ellipse as wide as the body, blurred, as an alpha plane of the stage's size
// (the room's sleepers and the relit figure lie on a shade of this kind).
function footShade(wide, high, cx, foot, half) {
  const plane = new Float32Array(wide * high), ry = 0.085 * half, cy = foot + 0.015 * half;
  const rows = [Math.max(0, Math.floor(cy - ry)), Math.min(high, Math.ceil(cy + ry))];
  const cols = [Math.max(0, Math.floor(cx - half)), Math.min(wide, Math.ceil(cx + half))];
  for (let row = rows[0]; row < rows[1]; row++) {
    for (let col = cols[0]; col < cols[1]; col++) {
      const du = (col + 0.5 - cx) / (half * 0.92), dv = (row + 0.5 - cy) / ry;
      if (du * du + dv * dv <= 1) plane[row * wide + col] = 1;
    }
  }
  return blur(plane, wide, high, Math.max(1, 0.06 * half));
}
// src (cw x ch, straight alpha) over the stage at (left, top), kept inside the scene's box `at`
function put(out, at, pic, [left, top]) {
  const { src, cw, ch } = pic, [sx, sy, sw, sh] = at;
  for (let row = Math.max(0, sy - top); row < Math.min(ch, sy + sh - top); row++) {
    for (let col = Math.max(0, sx - left); col < Math.min(cw, sx + sw - left); col++) {
      const px = (row * cw + col) * 4;
      if (src[px + 3]) out.put((top + row) * out.w + left + col, [src[px] / 255, src[px + 1] / 255, src[px + 2] / 255], src[px + 3] / 255);
    }
  }
}
// A sleeper on her page: her curled picture (graded to the light now on, as the room's sleepers are) at her awake figure's size
// and place (the body box: the 304 x 312 cut scaled to its width, so the foot sits on the same ground line), solid (straight
// alpha over the scene), with a soft contact shade under the foot, so that she lies on the ground and none hovers.
// `at`: the scene's box [x, y, w, h] the picture stays inside.
export function paintSleeper(out, stage, at, curl) {
  const scale = stage.body.w / 304, cw = Math.round(curl.w * scale), ch = Math.round(curl.h * scale);
  const src = resample(curl.rgba(), curl.w, curl.h, cw, ch), box = bodyBox(src, cw, ch);
  if (!box) return;
  const left = stage.body.x - Math.round(((curl.w - 304) / 2) * scale), top = stage.body.y;
  const soft = footShade(out.w, out.h, left + (box.left + box.right) / 2, top + box.bottom, (box.right - box.left + 1) / 2);
  const shade = new Uint8ClampedArray(soft.length * 4);
  for (let at4 = 0; at4 < soft.length; at4++) shade.set([18, 12, 6, Math.round(153 * soft[at4])], at4 * 4);
  put(out, at, { src: shade, cw: out.w, ch: out.h }, [0, 0]);
  put(out, at, { src, cw, ch }, [left, top]);
}
