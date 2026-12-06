// The rain in the storm's band on the map, drawn before the band's edges as the reference does (:5445-5446). Streaks fall inside the part
// of the band that lies on the land in view: the map's own 1 x 3 streak of ice at the whole land, the place's 4 x 11 rain piece at the
// reach sizes (a whole-land place is lower than the piece). Each streak's place is the reference's hash of its number; the fall is on
// the page's clock and stands still with less motion asked for. Our own blitter, no LVGL call.
import { VIEW_W } from '../data/walk.mjs';
import {
  MAPRAIN_ICE, MAPRAIN_STREAK_H, MAPRAIN_STREAK_AREA, MAPRAIN_STREAK_SPEED, MAPRAIN_STREAK_SEED, MAPRAIN_PIECE_AREA, MAPRAIN_PIECE_SPEED,
  MAPRAIN_PIECE_SPREAD, MAPRAIN_PIECE_SEED, MAPWEATHER_REACH_SCALE,
} from '../data/map.mjs';
import { hash2 } from './weather.mjs';

const STREAK = { width: 1, height: MAPRAIN_STREAK_H, pixels: new Uint8Array(MAPRAIN_STREAK_H).fill(MAPRAIN_ICE) };

// The picture `pic` (palette numbers, 0 nothing) at (x, y), cut to the rectangle `box`.
function pic_in_box(view, box, pic, x, y) {
  for (let j = 0; j < pic.height; j++) {
    if (y + j < box.y || y + j >= box.y + box.h) continue;
    for (let i = 0; i < pic.width; i++) {
      const colour = pic.pixels[j * pic.width + i];
      if (colour !== 0 && x + i >= box.x && x + i < box.x + box.w) view[(y + j) * VIEW_W + x + i] = colour;
    }
  }
}

// The rain in `box` ({ x, y, w, h }: the band's part of the land in view), the pieces of `layer.rain` when the window `win` is at a reach
// size, else the map's streaks. layer.now and layer.motion are the page's clock.
export function maprain_draw(view, layer, win, box) {
  if (box.w <= 0 || box.h <= 0) return;
  const piece = win.scale >= MAPWEATHER_REACH_SCALE;
  const pic = piece ? layer.rain : STREAK;
  const seed = piece ? MAPRAIN_PIECE_SEED : MAPRAIN_STREAK_SEED;
  const count = Math.round((box.w * box.h) / (piece ? MAPRAIN_PIECE_AREA : MAPRAIN_STREAK_AREA));
  const across = Math.max(1, box.w - pic.width + 1);
  for (let i = 0; i < count; i++) {
    const hash = hash2(seed, i);
    const speed = piece ? MAPRAIN_PIECE_SPEED + (hash >>> 22) % MAPRAIN_PIECE_SPREAD : MAPRAIN_STREAK_SPEED;
    const fall = layer.motion !== 0 ? Math.floor((layer.now * speed) / 1000) : 0;
    pic_in_box(view, box, pic, box.x + (hash % across), box.y + ((((hash >>> 9) % box.h) + fall) % box.h));
  }
}
