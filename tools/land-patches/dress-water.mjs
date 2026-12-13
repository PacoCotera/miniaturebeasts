// The riverbank: the dressing of a water home (dress.mjs WATER_HOMES), from pieces the world's picture set already holds. The ground stays;
// the growth says whose place it is: lily pads in a few groups on open water, reed-water clumps standing in shallow water beside the shore,
// and the reed shore denser than a meadow's. Only water and shore tiles are dressed: the grass stays open.
import { PATCH_COLS, PATCH_ROWS, PW, hash, field } from './dress-field.mjs';
import { TILE } from '../../src/data/walk.mjs';
import { put, foot, is_free, take, block } from './dress-state.mjs';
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

// ---- willows: two or three on the grass at the water's edge (a grass tile with a shore tile beside it), apart from each other (8 tiles),
// from the ford (path, 4 tiles) and from every reed or lily already laid (a clear margin round the willow's foot) ----
const WILLOW_APART = 8, FORD_APART = 4, MARGIN = 10;

function near_letter(dress, tx, ty, wanted, reach) {
  for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) if (Math.hypot(i, j) <= reach && wanted.includes(letter_at(dress, tx + i, ty + j))) return true;
  return false;
}

// nothing laid within MARGIN px round the box
function margin_clear(dress, [bx, by, bw, bh]) {
  for (let y = by - MARGIN; y < by + bh + MARGIN; y++) {
    for (let x = bx - MARGIN; x < bx + bw + MARGIN; x++) if (x >= 0 && y >= 0 && x < PW && y < PATCH_ROWS * TILE && dress.occupied[y * PW + x]) return false;
  }
  return true;
}

export function willows(dress) {
  const piece = dress.art.willow, want = 2 + Math.floor(hash(dress.salt, 5, 5, 135) * 2), done = [], cand = [];
  for (let ty = 3; ty < PATCH_ROWS - 1; ty++) {
    for (let tx = 2; tx < PATCH_COLS - 2; tx++) {
      if (letter_at(dress, tx, ty) === 'g' && around_has(dress, tx, ty, 'h') && !near_letter(dress, tx, ty, 'p', FORD_APART)) cand.push([tx, ty]);
    }
  }
  cand.sort(([ax, ay], [bx, by]) => hash(dress.salt, ax, ay, 136) - hash(dress.salt, bx, by, 136));
  for (const [tx, ty] of cand) {
    if (done.length >= want) break;
    if (done.some(([px, py]) => Math.hypot(px - tx, py - ty) < WILLOW_APART)) continue;
    const x = tx * TILE + TILE / 2, y = ty * TILE + TILE - 6, box = foot(piece, x, y);
    if (!is_free(dress, box, on_letters('g')) || !margin_clear(dress, box)) continue;
    take(dress, box); dress.props.push([y, piece, x]); block(dress, tx, ty); done.push([tx, ty]);
  }
}

// ---- the river's two small finds, at fixed tiles of their patch: the ford of stepping stones across the east river and the drowned
// stump in the open shallow pool. Stones and stump stand in shallow water, so the tiles keep their class (water, walkable as before). ----
const FINDS = { '4-7': [['ford', 43, 19], ['drowned-stump', 17, 15]] };

export function river_finds(dress, home) {
  for (const [name, tx, ty] of FINDS[home] ?? []) {
    const piece = dress.art[name], x = tx * TILE + TILE / 2, y = ty * TILE + TILE - 6, box = foot(piece, x, y);
    if (!is_free(dress, box, on_letters('sh'))) throw new Error(name + ': its tile (' + tx + ',' + ty + ') is not free');
    take(dress, box); dress.props.push([y, piece, x]);
  }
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
