// The numbers and the reading of a patch that dress.mjs and its paint files share: a hash of four whole numbers to [0, 1), a smooth
// field of it, and what the ground under a tile is.
import { TILE } from '../../src/data/walk.mjs';
import { ground_letter } from './classes.mjs';

export const PATCH_COLS = 48, PATCH_ROWS = 28, PW = PATCH_COLS * TILE, EMPTY = 0xffff;

export function hash(first, second, third, fourth) {
  let mixed = (Math.imul(first, 374761393) + Math.imul(second, 668265263) + Math.imul(third, 2147483629)
    + Math.imul(fourth, 1274126177)) | 0;
  mixed = Math.imul(mixed ^ (mixed >>> 13), 1274126177);
  mixed = Math.imul(mixed ^ (mixed >>> 16), 2246822519);
  return ((mixed ^ (mixed >>> 15)) >>> 0) / 4294967296;
}

export function field(salt, x, y, scale) {
  const fx = x / scale, fy = y / scale, ix = Math.floor(fx), iy = Math.floor(fy), dx = fx - ix, dy = fy - iy;
  const ease_x = dx * dx * (3 - 2 * dx), ease_y = dy * dy * (3 - 2 * dy);
  const north = hash(salt, ix, iy, 1) * (1 - ease_x) + hash(salt, ix + 1, iy, 1) * ease_x;
  const south = hash(salt, ix, iy + 1, 1) * (1 - ease_x) + hash(salt, ix + 1, iy + 1, 1) * ease_x;
  return north * (1 - ease_y) + south * ease_y;
}

export const rgb_of = (pal, index) => [pal[index * 3], pal[index * 3 + 1], pal[index * 3 + 2]];
export const is_rock_rgb = ([red, green, blue]) => ground_letter(red, green, blue) === 'r';
const is_floor_rgb = ([red, green, blue]) => red < 100 && green < 110 && green >= red && blue < 80;

// what the ground under a tile is, by what most of nine sample points show: 'rock', 'floor' or ''
export function tile_ground(plane, pal, tx, ty) {
  let rock = 0, floor = 0;
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 3; i++) {
      const colour = rgb_of(pal, plane[(ty * TILE + 8 + j * 16) * PW + tx * TILE + 8 + i * 16]);
      if (is_rock_rgb(colour)) rock++; else if (is_floor_rgb(colour)) floor++;
    }
  }
  return rock >= 5 ? 'rock' : floor >= 5 ? 'floor' : '';
}
