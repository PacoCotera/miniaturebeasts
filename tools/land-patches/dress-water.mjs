// The riverbank: the dressing of a water home (dress.mjs WATER_HOMES), from pieces the world's picture set already holds. The ground stays;
// the growth says whose place it is: lily pads in a few groups on open water, reed-water clumps standing in shallow water beside the shore,
// and the reed shore denser than a meadow's. Only water and shore tiles are dressed: the grass stays open.
import { PATCH_COLS, PATCH_ROWS, hash, field } from './dress-field.mjs';
import { TILE } from '../../src/data/walk.mjs';
import { put } from './dress-state.mjs';
import { REED_SHORE, REED_WATER } from './dress-pieces.mjs';

const LILY = [84, 84, 84, 85];            // lily-pad, and now and then lily-pad-flower (sprite numbers of tileset.json)
const LILY_GROUP = 0.5, LILY_RATE = 0.9, REED_WATER_RATE = 0.45, REED_SHORE_RATE = 0.85;
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];

const letter_at = (dress, tx, ty) => dress.rows[ty]?.[tx] ?? '';
const around_has = (dress, tx, ty, wanted) => AROUND.some(([dx, dy]) => wanted.includes(letter_at(dress, tx + dx, ty + dy)));
const on_letters = (wanted) => (ground, letter) => wanted.includes(letter);

// a tile of water with water on its four sides: open water
const is_open = (dress, tx, ty) => letter_at(dress, tx, ty) === 's' &&
  AROUND.slice(0, 4).every(([dx, dy]) => letter_at(dress, tx + dx, ty + dy) === 's');

function lily_at(dress, tx, ty) {
  const salt = dress.salt, area = field(salt + 9, tx * TILE + TILE / 2, ty * TILE + TILE / 2, 5 * TILE);
  if (area < LILY_GROUP || hash(salt, tx, ty, 90) >= LILY_RATE * Math.min(1, (area - LILY_GROUP) * 6 + 0.4)) return;
  const kind = LILY[Math.floor(hash(salt, tx, ty, 91) * LILY.length)];
  put(dress, { kind, tx, ty, attempt: 0, as_prop: false }, on_letters('s'));
}

function reed_water_at(dress, tx, ty) {
  if (letter_at(dress, tx, ty) !== 's' || !around_has(dress, tx, ty, 'h') || around_has(dress, tx, ty, 'p')) return;
  if (hash(dress.salt, tx, ty, 92) >= REED_WATER_RATE) return;
  const kind = REED_WATER[Math.floor(hash(dress.salt, tx, ty, 93) * REED_WATER.length)];
  put(dress, { kind, tx, ty, attempt: 0, as_prop: true }, on_letters('s'));
}

function reed_shore_at(dress, tx, ty) {
  if (letter_at(dress, tx, ty) !== 'h' || around_has(dress, tx, ty, 'p')) return;
  if (hash(dress.salt, tx, ty, 94) >= REED_SHORE_RATE) return;
  const kind = REED_SHORE[Math.floor(hash(dress.salt, tx, ty, 95) * REED_SHORE.length)];
  put(dress, { kind, tx, ty, attempt: 0, as_prop: true }, on_letters('h'));
}

export function dress_water(dress) {
  for (let ty = 0; ty < PATCH_ROWS; ty++) {
    for (let tx = 0; tx < PATCH_COLS; tx++) {
      if (is_open(dress, tx, ty)) lily_at(dress, tx, ty);
      reed_water_at(dress, tx, ty);
      reed_shore_at(dress, tx, ty);
    }
  }
}
