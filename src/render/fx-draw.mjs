// The effects painted into the world view's picture of palette numbers, after the world: the burst at a thing, the Call's pulse and the
// find glints (the reference's frame loop at f901589). The rings and ticks are UI marks drawn by code, as the owner allowed; the glint is
// the signed piece baked from the reference (baked/fx-art.json). Coordinates are place pixels; cam is the camera.
import { VIEW_W, VIEW_H, TILE, APRON } from '../data/walk.mjs';
import {
  BURST_MS, BURST_FRAME_MS, BURST_R0, BURST_R_STEP, BURST_TICK_N, GLINT_MS, PULSE_MS,
} from '../data/effects.mjs';
import { FX_NOTHING } from '../data/effects.mjs';

const ICE = 24;
const WHITE = 8;
const AMBER = 40;
const CREAM = 43;

// The eight points of a circle's octants, the reference's midpoint circle two pixels thick; dotted draws the dashes (every other
// pair of steps).
function dot(view, cam, x, y, c) {
  const vx = x - cam.x;
  const vy = y - cam.y;
  if (vx >= 0 && vx < VIEW_W && vy >= 0 && vy < VIEW_H) view[vy * VIEW_W + vx] = c;
}

function ring_part(view, cam, cx, cy, r, c, dotted) {
  let x = r;
  let y = 0;
  let e = 1 - r;
  let i = 0;
  while (x >= y) {
    if (dotted === 0 || (i & 2) !== 0) {
      dot(view, cam, cx + x, cy + y, c);
      dot(view, cam, cx + y, cy + x, c);
      dot(view, cam, cx - y, cy + x, c);
      dot(view, cam, cx - x, cy + y, c);
      dot(view, cam, cx - x, cy - y, c);
      dot(view, cam, cx - y, cy - x, c);
      dot(view, cam, cx + y, cy - x, c);
      dot(view, cam, cx + x, cy - y, c);
    }
    i += 1;
    y += 1;
    if (e < 0) e += 2 * y + 1;
    else { x -= 1; e += 2 * (y - x) + 1; }
  }
}

function circle_draw(view, cam, cx, cy, r, c, dotted) {
  ring_part(view, cam, cx, cy, r, c, dotted);
  ring_part(view, cam, cx, cy, r - 1, c, dotted);
}

function square_draw(view, cam, x, y, w, c) {
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) dot(view, cam, x + i, y + j, c);
}

// A picture of palette numbers at the world pixel (x, y); FX_NOTHING leaves what lies under it.
function pic_draw(view, cam, x, y, pic) {
  for (let j = 0; j < pic.h; j++) {
    for (let i = 0; i < pic.w; i++) {
      const c = pic.pixels[j * pic.w + i];
      if (c !== FX_NOTHING) dot(view, cam, x + i, y + j, c);
    }
  }
}

function tile_cx(x) {
  return (x + APRON) * TILE + (TILE >> 1);
}

// One burst: four frames of 80 ms: a cream ring then a dashed amber one, with eight ticks round it.
function burst_draw(view, cam, x, y, age) {
  const fr = Math.floor(age / BURST_FRAME_MS);
  const cx = tile_cx(x);
  const cy = tile_cx(y);
  const r = BURST_R0 + fr * BURST_R_STEP;
  circle_draw(view, cam, cx, cy, r, fr < 2 ? CREAM : AMBER, fr >= 2 ? 1 : 0);
  for (let i = 0; i < BURST_TICK_N; i++) {
    const a = (i * Math.PI) / 4;
    square_draw(
      view, cam, Math.round(cx + Math.cos(a) * (r + 4)) - 1, Math.round(cy + Math.sin(a) * (r + 4)) - 1, 2, fr < 2 ? WHITE : AMBER
    );
  }
}

// All the effects of the record that are painted into the view. art: baked/fx-art.json read by store/fxart.mjs. reach: the Call's
// range in tiles.
export function fx_draw(view, cam, fx, art, now) {
  for (let i = 0; i < fx.burst_n; i++) {
    const age = now - fx.burst_at[i];
    if (age >= 0 && age < BURST_MS) burst_draw(view, cam, fx.burst_x[i], fx.burst_y[i], age);
  }
  for (let i = 0; i < fx.glint_n; i++) {
    const age = now - fx.glint_at[i];
    if (age < 0 || age > GLINT_MS) continue;
    pic_draw(view, cam, tile_cx(fx.glint_x[i]) - (art.glint.w >> 1), tile_cx(fx.glint_y[i]) - 4 - (art.glint.h >> 1), art.glint);
  }
  if (fx.pulse_at >= 0 && now - fx.pulse_at < PULSE_MS) {
    const max_r = ((2 * fx.pulse_r + 1) * TILE) >> 1;
    const r = 8 + Math.floor(((max_r - 8) * (now - fx.pulse_at)) / PULSE_MS);
    circle_draw(view, cam, tile_cx(fx.pulse_x), tile_cx(fx.pulse_y), r, ICE, 0);
  }
}
