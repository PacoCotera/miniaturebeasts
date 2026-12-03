// The veil's dither of one eighth of a tile, for every far/near state of the eighth and its eight neighbours: the table the page reads as
// baked/veil-cover.bin (tools/bake-veil-cover.mjs writes it, render/veil.test.mjs checks the file against this). Only the baker and the
// test import this file: the page and the device read the table from the file and hold no way to make it.
import { TILE, BAYER4 } from '../data/walk.mjs';

export const EIGHTH = TILE >> 2;                 // 12 px
export const COVER_STATES = 512;                 // the eighth's own far bit (bit 8) and its 8 neighbours' (bits 0 to 7)
export const COVER_BYTES = COVER_STATES * EIGHTH * EIGHTH;
export const NB_X = [0, 1, 1, 1, 0, -1, -1, -1];   // the eight neighbours: N, NE, E, SE, S, SW, W, NW
export const NB_Y = [-1, -1, 0, 1, 1, 1, 0, -1];

// Whether the eighth at offset (dx, dy) from this one (each -1, 0 or 1) is far in state m9e.
function far_of(m9e, dx, dy) {
  if (dx === 0 && dy === 0) return (m9e >> 8) & 1;
  for (let side = 0; side < 8; side++) if (NB_X[side] === dx && NB_Y[side] === dy) return (m9e >> side) & 1;
  return 0;
}

// Writes the EIGHTH x EIGHTH numbers (1 far) of state m9e into out at base. A pixel samples a 5 x 5 grid (6 px either way, 3 apart) and is
// far when 32 * c > (2 * bayer + 1) * 25 (far_samples = samples on far eighths).
export function cover_make(m9e, out, base) {
  for (let y = 0; y < EIGHTH; y++) {
    for (let x = 0; x < EIGHTH; x++) {
      let far_samples = 0;
      for (let oy = -6; oy <= 6; oy += 3) {
        for (let ox = -6; ox <= 6; ox += 3) {
          far_samples += far_of(m9e, Math.floor((x + ox + EIGHTH) / EIGHTH) - 1, Math.floor((y + oy + EIGHTH) / EIGHTH) - 1);
        }
      }
      out[base + y * EIGHTH + x] = 32 * far_samples > (2 * BAYER4[(y & 3) * 4 + (x & 3)] + 1) * 25 ? 1 : 0;
    }
  }
}

// The whole table: COVER_STATES states one after the other.
export function cover_table() {
  const out = new Uint8Array(COVER_BYTES);
  for (let state = 0; state < COVER_STATES; state++) cover_make(state, out, state * EIGHTH * EIGHTH);
  return out;
}
