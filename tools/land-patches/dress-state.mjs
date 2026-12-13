// The state of one dressing and what every piece does to it: a foot box, whether it is free, taking it, putting a piece, blocking a tile.
// One object (`dress`, from dressing()) is read by dress-paint.mjs and dress-rocks.mjs.
import { spr_of, blit_rle, canvas_new } from '../../src/render/blit.mjs';
import { TILE } from '../../src/data/walk.mjs';
import { PATCH_COLS, PATCH_ROWS, PW, hash, tile_ground } from './dress-field.mjs';

// img: { ground, sprites } the ground and sprite planes; rows: the classes (boulders and trunks are written into them as x: a mibi
// does not stand on them); ground: what each tile is ('rock', 'floor' or ''); options: { set, seed, cell, landmark }
export function dressing(img, rows, pal, options) {
  const ground = [];
  for (let ty = 0; ty < PATCH_ROWS; ty++) for (let tx = 0; tx < PATCH_COLS; tx++) ground.push(tile_ground(img.ground, pal, tx, ty));
  return {
    sprite_plane: img.sprites, rows, ground, set: options.set, salt: options.seed * 1000 + options.cell,
    occupied: new Uint8Array(PW * PATCH_ROWS * TILE), decals: canvas_new(img.ground, PW, null, null),
    sprites: canvas_new(img.sprites, PW, null, null), props: [], crowns: [], spot: null, art: null,
  };
}

export function tile_at(dress, tx, ty) {
  return tx < 0 || ty < 0 || tx >= PATCH_COLS || ty >= PATCH_ROWS ? '' : dress.ground[ty * PATCH_COLS + tx];
}

// the tiles of the patch's inside (from row 3, two columns in from each side) that `test(tx, ty)` accepts
export function inner_tiles(test) {
  const cells = [];
  for (let ty = 3; ty < PATCH_ROWS - 1; ty++) {
    for (let tx = 2; tx < PATCH_COLS - 2; tx++) if (test(tx, ty)) cells.push([tx, ty]);
  }
  return cells;
}

// a foot box: 0.7 of the sprite's width by a quarter of its height, ending at the anchor
export function foot(spr, x, y) {
  const fw = Math.max(2, Math.round(spr.width * 0.7)), fh = Math.max(2, Math.round(spr.height / 4));
  return [x - (fw >> 1), y - fh + 1, fw, fh];
}

// the corners of a box stand on tiles `on` says yes to (on(ground, class letter))
function corners_on(dress, [bx, by, bw, bh], on) {
  for (const [cx, cy] of [[bx, by], [bx + bw - 1, by], [bx, by + bh - 1], [bx + bw - 1, by + bh - 1]]) {
    if (cx < 0 || cy < 0 || cx >= PW || cy >= PATCH_ROWS * TILE ||
        !on(tile_at(dress, cx / TILE | 0, cy / TILE | 0), dress.rows[cy / TILE | 0][cx / TILE | 0])) return false;
  }
  return true;
}

// nothing else stands in the box
function box_clear(dress, [bx, by, bw, bh]) {
  for (let j = 0; j < bh; j++) {
    for (let i = 0; i < bw; i++) {
      if (dress.occupied[(by + j) * PW + bx + i] !== 0 || dress.sprite_plane[(by + j) * PW + bx + i] !== 0) return false;
    }
  }
  return true;
}

// free: its corners stand on tiles `on` says yes to, and nothing else stands in it
export const is_free = (dress, box, on) => corners_on(dress, box, on) && box_clear(dress, box);

export function take(dress, [bx, by, bw, bh]) {
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) dress.occupied[(by + j) * PW + bx + i] = 1;
}

// one piece with its anchor in the tile (tx, ty), at try `attempt`: a decal into the ground plane, a prop kept to be drawn in order.
// piece: { kind, tx, ty, attempt, as_prop }
export function put(dress, piece, on) {
  const { kind, tx, ty, attempt } = piece, spr = spr_of(dress.set, kind);
  const x = tx * TILE + 6 + Math.floor(hash(dress.salt, tx, ty, 40 + attempt) * (TILE - 12));
  const y = ty * TILE + 14 + Math.floor(hash(dress.salt, tx, ty, 50 + attempt) * (TILE - 16));
  const box = foot(spr, x, y);
  if (!is_free(dress, box, on)) return false;
  take(dress, box);
  if (piece.as_prop) dress.props.push([y, kind, x]); else blit_rle(dress.decals, x - spr.ax, y - spr.ay, spr);
  return true;
}

export function block(dress, tx, ty) {
  dress.rows[ty] = dress.rows[ty].slice(0, tx) + 'x' + dress.rows[ty].slice(tx + 1);
}

