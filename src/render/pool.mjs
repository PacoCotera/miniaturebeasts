// The Tuikis's pool of light (data/pool.mjs): while her glow habit plays its second and third beat at dusk and at night, the ground under
// her takes the gold of her tail, in an oval that ends where the beat ends (no fade). It is drawn into the view after the ground, the
// lamp and the ground decals and before every sprite, so she and the trees stand over it unlit; a low stone whose foot is inside is drawn
// through the rim table, whole (pool_rim). By day nothing: her glow in fog by day has no pool. Her partner and the glow of her settling
// have none. The pool is the oval of a size and a centre, found once for each frame (pools_find) and read by the stones. Whole numbers.
import { VIEW_W, VIEW_H, PAWN_DX, PAWN_DY, BAYER4 } from '../data/walk.mjs';
import { SP_TUIKIS } from '../data/species.mjs';
import { HAB_NONE, ROW_GLOW, habit_row } from '../data/habit.mjs';
import {
  POOL_MAX, POOL_BEAT_SMALL, POOL_BEAT_LARGE, POOL_W, POOL_H, POOL_AT_Y, POOL_AT_X_RIGHT, POOL_AT_X_LEFT,
  POOL_DEPTH_OUTER, POOL_DEPTH_INNER, POOL_INNER_TENTHS, POOL_OUTER, POOL_INNER,
} from '../data/pool.mjs';
import { game_here } from '../state/game.mjs';
import { wild_pose } from './fx.mjs';

// The pools of this frame: how many, their centres in place pixels and their sizes (1 small, 2 large).
const pool_n = new Uint8Array(1);
const pool_cx = new Int16Array(POOL_MAX);
const pool_cy = new Int16Array(POOL_MAX);
const pool_step = new Uint8Array(POOL_MAX);

// The size of the pool creature i of the place shows now: 0 for none, else 1 (her second beat) or 2 (her third). Only the glow habit of a
// Tuikis has one, and not while she hides; the beat counts from the end of her tell.
export function pool_size(pl, i) {
  if (pl.cr_sp[i] !== SP_TUIKIS || pl.cr_hab[i] === HAB_NONE || pl.cr_hide[i] !== 0) return 0;
  if (habit_row(SP_TUIKIS, pl.cr_hab[i]) !== ROW_GLOW) return 0;
  const beat = pl.cr_hab_n[i] - pl.cr_hab_tell[i];
  if (beat === POOL_BEAT_SMALL) return 1;
  return beat === POOL_BEAT_LARGE ? 2 : 0;
}

// Does the pixel at the doubled offsets (dx2, dy2) from the centre of a pool of the size `size`, shrunk to `tenths` tenths of it, lie in it
// where the dither matrix number `bayer` reads under what the pool's depth there allows? The signed depth,
// (1 - sqrt((dx/a)^2 + (dy/b)^2)) * b with a and b the half sizes at the pixel's centre, over its divisor, is more than
// (bayer + 0.5) / 16. It is squared and made whole, the offsets doubled and the half sizes in tenths of a pixel, so no root is taken.
function pool_hit(dx2, dy2, size, tenths, bayer) {
  const wide = (POOL_W[size] >> 1) * tenths, high = (POOL_H[size] >> 1) * tenths;
  const divisor = tenths === 10 ? POOL_DEPTH_OUTER : POOL_DEPTH_INNER;
  const left = 32 * high - 10 * divisor * (2 * bayer + 1);
  if (left <= 0) return 0;
  return (dx2 * dx2 * high * high + dy2 * dy2 * wide * wide) * 25600 < wide * wide * left * left ? 1 : 0;
}

// The table the pixel (px, py) of the place is lit through by a pool of `size` centred on (cx, cy): the heart's, the rim's, or null.
export function pool_table(size, cx, cy, px, py) {
  const bayer = BAYER4[(py & 3) * 4 + (px & 3)];
  const dx2 = 2 * px + 1 - 2 * cx, dy2 = 2 * py + 1 - 2 * cy;
  if (pool_hit(dx2, dy2, size, POOL_INNER_TENTHS, bayer) === 1) return POOL_INNER;
  return pool_hit(dx2, dy2, size, 10, bayer) === 1 ? POOL_OUTER : null;
}

// Finds the pools of this frame: for each creature in sight (`seen(sc, x, y)` is 1 for the tile she stands on) whose glow shows one, its
// oval where her picture stands now. By day the light has no grade and her glow in fog has no pool.
export function pools_find(sc, seen) {
  pool_n[0] = 0;
  if (sc.light.hero_lit === 0) return;   // the light's own flag for dusk and night
  const pl = game_here(sc.game);
  for (let i = 0; i < pl.cr_n && pool_n[0] < POOL_MAX; i++) {
    const size = pool_size(pl, i);
    if (size === 0 || seen(sc, pl.cr_x[i], pl.cr_y[i]) === 0) continue;
    const pose = wild_pose(sc.fx, sc.game, i, sc.now, sc.motion);
    pool_cx[pool_n[0]] = pose.x + PAWN_DX + pose.dx + (pose.face < 0 ? POOL_AT_X_LEFT : POOL_AT_X_RIGHT);
    pool_cy[pool_n[0]] = pose.y + PAWN_DY + pose.dy + POOL_AT_Y;
    pool_step[pool_n[0]] = size;
    pool_n[0] += 1;
  }
}

// Lights the view through pool k: each pixel that is not clear goes through the table its place in the pool gives.
function pool_light(port, k) {
  const cx = pool_cx[k], cy = pool_cy[k], size = pool_step[k];
  const half_w = POOL_W[size] >> 1, half_h = POOL_H[size] >> 1;
  for (let py = Math.max(port.y, cy - half_h); py < Math.min(port.y + VIEW_H, cy + half_h); py++) {
    for (let px = Math.max(port.x, cx - half_w); px < Math.min(port.x + VIEW_W, cx + half_w); px++) {
      const at = (py - port.y) * VIEW_W + px - port.x;
      const table = port.pixels[at] === 0 ? null : pool_table(size, cx, cy, px, py);
      if (table !== null) port.pixels[at] = table[port.pixels[at]];
    }
  }
}

// Lights the view through every pool found.
export function pool_draw(port) {
  for (let k = 0; k < pool_n[0]; k++) pool_light(port, k);
}

// The rim table when the foot (x, y) of a low stone, in place pixels, is inside a pool of this frame, else null.
export function pool_rim(x, y) {
  for (let k = 0; k < pool_n[0]; k++) {
    const half_w = POOL_W[pool_step[k]] >> 1, half_h = POOL_H[pool_step[k]] >> 1;
    const dx = x - pool_cx[k], dy = y - pool_cy[k];
    if (dx * dx * half_h * half_h + dy * dy * half_w * half_w < half_w * half_w * half_h * half_h) return POOL_OUTER;
  }
  return null;
}
