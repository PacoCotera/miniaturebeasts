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
// The soft contact shade under the foot: a flat ellipse as wide as the body, blurred, as an alpha plane (the room's sleepers and the
// relit figure lie on a shade of this kind). The plane is only the ellipse's box and the blur's reach round it (the stage beyond is 0
// either way): { plane, x0, y0, across, down } in stage pixels, clipped to the stage.
function footShade(wide, high, cx, foot, half) {
  const sigma = Math.max(1, 0.06 * half), reach = Math.max(1, Math.ceil(sigma * 3));
  const ry = 0.085 * half, cy = foot + 0.015 * half;
  const rows = [Math.max(0, Math.floor(cy - ry)), Math.min(high, Math.ceil(cy + ry))];
  const cols = [Math.max(0, Math.floor(cx - half)), Math.min(wide, Math.ceil(cx + half))];
  const x0 = Math.max(0, cols[0] - reach), y0 = Math.max(0, rows[0] - reach);
  const x1 = Math.min(wide, cols[1] + reach), y1 = Math.min(high, rows[1] + reach);
  const across = x1 - x0, down = y1 - y0, plane = new Float32Array(across * down);
  for (let row = rows[0]; row < rows[1]; row++) {
    for (let col = cols[0]; col < cols[1]; col++) {
      const du = (col + 0.5 - cx) / (half * 0.92), dv = (row + 0.5 - cy) / ry;
      if (du * du + dv * dv <= 1) plane[(row - y0) * across + col - x0] = 1;
    }
  }
  return { plane: blur(plane, across, down, sigma), x0, y0, across, down };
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
  const shade = new Uint8ClampedArray(soft.plane.length * 4);
  for (let at4 = 0; at4 < soft.plane.length; at4++) {
    shade[at4 * 4] = 18; shade[at4 * 4 + 1] = 12; shade[at4 * 4 + 2] = 6; shade[at4 * 4 + 3] = Math.round(153 * soft.plane[at4]);
  }
  put(out, at, { src: shade, cw: soft.across, ch: soft.down }, [soft.x0, soft.y0]);
  put(out, at, { src, cw, ch }, [left, top]);
}
