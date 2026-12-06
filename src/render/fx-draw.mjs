// The effects painted into the world view's picture of palette numbers, after the world: the burst at a thing, the Call's pulse and
// the find glints (the reference's frame loop at f901589). The rings and ticks are UI marks drawn by code, as the owner allowed; the
// glint is the signed piece of the reference (assets/fx/glint.png). Coordinates are place pixels; `port` (render/blit.mjs port_of)
// is the view and the camera.
import { VIEW_W, VIEW_H, TILE, APRON } from '../data/walk.mjs';
import {
  BURST_MS, BURST_FRAME_MS, BURST_R0, BURST_R_STEP, BURST_TICK_N, GLINT_MS, PULSE_MS,
} from '../data/effects.mjs';
import { FX_NOTHING } from '../data/effects.mjs';
import { rect } from './blit.mjs';

const ICE = 24;
const WHITE = 8;
const AMBER = 40;
const CREAM = 43;

// The eight points of a circle's octants, the reference's midpoint circle two pixels thick; dotted draws the
// dashes (every other pair of steps).
function dot(port, x, y, colour) {
  const vx = x - port.x;
  const vy = y - port.y;
  if (vx >= 0 && vx < VIEW_W && vy >= 0 && vy < VIEW_H) port.pixels[vy * VIEW_W + vx] = colour;
}

// `circle` is { x, y, r }: its centre and radius in place pixels.
function ring_part(port, circle, colour, dotted) {
  const { x: cx, y: cy, r: radius } = circle;
  let x = radius;
  let y = 0;
  let decision = 1 - radius;
  let i = 0;
  while (x >= y) {
    if (dotted === 0 || (i & 2) !== 0) {
      dot(port, cx + x, cy + y, colour);
      dot(port, cx + y, cy + x, colour);
      dot(port, cx - y, cy + x, colour);
      dot(port, cx - x, cy + y, colour);
      dot(port, cx - x, cy - y, colour);
      dot(port, cx - y, cy - x, colour);
      dot(port, cx + y, cy - x, colour);
      dot(port, cx + x, cy - y, colour);
    }
    i += 1;
    y += 1;
    if (decision < 0) decision += 2 * y + 1;
    else { x -= 1; decision += 2 * (y - x) + 1; }
  }
}

function circle_draw(port, circle, colour, dotted) {
  ring_part(port, circle, colour, dotted);
  ring_part(port, { x: circle.x, y: circle.y, r: circle.r - 1 }, colour, dotted);
}

function box_draw(port, box, colour) {
  for (let j = 0; j < box.h; j++) for (let i = 0; i < box.w; i++) dot(port, box.x + i, box.y + j, colour);
}

// A picture of palette numbers at the world pixel (x, y); FX_NOTHING leaves what lies under it.
function pic_draw(port, x, y, pic) {
  for (let j = 0; j < pic.height; j++) {
    for (let i = 0; i < pic.width; i++) {
      const colour = pic.pixels[j * pic.width + i];
      if (colour !== FX_NOTHING) dot(port, x + i, y + j, colour);
    }
  }
}

function tile_cx(x) {
  return (x + APRON) * TILE + (TILE >> 1);
}

// One burst: four frames of 80 ms: a cream ring then a dashed amber one, with eight ticks round it.
function burst_draw(port, x, y, age) {
  const fr = Math.floor(age / BURST_FRAME_MS);
  const cx = tile_cx(x);
  const cy = tile_cx(y);
  const radius = BURST_R0 + fr * BURST_R_STEP;
  circle_draw(port, { x: cx, y: cy, r: radius }, fr < 2 ? CREAM : AMBER, fr >= 2 ? 1 : 0);
  for (let i = 0; i < BURST_TICK_N; i++) {
    const angle = (i * Math.PI) / 4;
    const tick = rect(Math.round(cx + Math.cos(angle) * (radius + 4)) - 1, Math.round(cy + Math.sin(angle) * (radius + 4)) - 1, 2, 2);
    box_draw(port, tick, fr < 2 ? WHITE : AMBER);
  }
}

// All the effects of the record that are painted into the view. art: baked/pack/fx.pack read by store/fxart.mjs.
export function fx_draw(port, fx, art, now) {
  for (let i = 0; i < fx.burst_n; i++) {
    const age = now - fx.burst_at[i];
    if (age >= 0 && age < BURST_MS) burst_draw(port, fx.burst_x[i], fx.burst_y[i], age);
  }
  for (let i = 0; i < fx.glint_n; i++) {
    const age = now - fx.glint_at[i];
    if (age < 0 || age > GLINT_MS) continue;
    pic_draw(port, tile_cx(fx.glint_x[i]) - (art.glint.width >> 1), tile_cx(fx.glint_y[i]) - 4 - (art.glint.height >> 1), art.glint);
  }
  if (fx.pulse_at >= 0 && now - fx.pulse_at < PULSE_MS) {
    const max_r = ((2 * fx.pulse_r + 1) * TILE) >> 1;
    const radius = 8 + Math.floor(((max_r - 8) * (now - fx.pulse_at)) / PULSE_MS);
    circle_draw(port, { x: tile_cx(fx.pulse_x), y: tile_cx(fx.pulse_y), r: radius }, ICE, 0);
  }
}
