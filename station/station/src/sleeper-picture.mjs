import { resample } from "./layered-stand.mjs";
import { blur } from "./relight.mjs";
// A sleeper on her page: her curled picture (graded to the light now on, as the room's sleepers are) at her awake figure's size and place (the body box: the 304 x 312 cut scaled to its width, its foot on the same ground line),
// solid (straight alpha over the scene), with a soft contact shade under the foot, so that she lies on the ground and none hovers.
export function paintSleeper(out, r, [LX, LY, LW, LH], curl) {
  const k = r.body.w / 304, cw = Math.round(curl.w * k), ch = Math.round(curl.h * k), src = resample(curl.rgba(), curl.w, curl.h, cw, ch);
  const x0 = r.body.x - Math.round(((curl.w - 304) / 2) * k), y0 = r.body.y;
  let l = cw, rr = -1, bot = -1; for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (src[(y * cw + x) * 4 + 3] >= 128) { if (x < l) l = x; if (x > rr) rr = x; if (y > bot) bot = y; }
  if (rr < 0) return;
  const hw = (rr - l + 1) / 2, cx = x0 + (l + rr) / 2, foot = y0 + bot, sh = new Float32Array(out.w * out.h);
  const w = out.w; for (let y = Math.max(0, Math.floor(foot - 0.07 * hw)); y < Math.min(out.h, Math.ceil(foot + 0.1 * hw)); y++) for (let x = Math.max(0, Math.floor(cx - hw)); x < Math.min(w, Math.ceil(cx + hw)); x++) {
    const u = (x + 0.5 - cx) / (hw * 0.92), v = (y + 0.5 - (foot + 0.015 * hw)) / (0.085 * hw); if (u * u + v * v <= 1) sh[y * w + x] = 1; }
  const soft = blur(sh, w, out.h, Math.max(1, 0.06 * hw));
  for (let i = 0; i < soft.length; i++) { const X = i % w, Y = (i / w) | 0; if (soft[i] > 0.004 && X >= LX && Y >= LY && X < LX + LW && Y < LY + LH) out.put(i, [18 / 255, 12 / 255, 6 / 255], 0.6 * soft[i]); }
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const X = x0 + x, Y = y0 + y, i = (y * cw + x) * 4; if (X < LX || Y < LY || X >= LX + LW || Y >= LY + LH || !src[i + 3]) continue; out.put(Y * w + X, [src[i] / 255, src[i + 1] / 255, src[i + 2] / 255], src[i + 3] / 255); }
}
