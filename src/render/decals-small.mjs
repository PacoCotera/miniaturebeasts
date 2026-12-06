// The decals (the flowers, pebbles and tufts of a place's ground) as the look-around lays them. The reference draws the place at 2 Tp px a
// tile (24 or 16) and keeps every second pixel (places/src/ground.mjs renderSmall),
// and at that size a decal is not the 48 px picture sampled but its own reduced picture: each 2 x 2 block of the sprite (3 x 3 at 16 px)
// becomes the block's most frequent colour, the darker one on a tie, clear unless half
// of the block is drawn (places/src/bakeset.mjs halve, places/src/sixteen.mjs thirds), set down at the anchor's reduced place (sprites.mjs
// scaleTo, blitPlaced). Here the decals of one place are laid straight into
// the small picture: a pixel of the 2 Tp px picture shows when both its coordinates are odd. Whole numbers only; the reduced pictures are
// made once for a tile set and size.
import { TILE, APRON, PLACE_MAX_W, PLACE_MAX_H, PEEK_TILE_SMALL } from '../data/walk.mjs';
import { canvas_new, spr_of, blit_rle } from './blit.mjs';
import { decal_dropped } from './ground.mjs';

const FIRST_SET_INDEX = 48;
const FULL_MAX = 1 << 17;                    // room for the largest decal picture of the tile set at full size (a cliff piece of 74124 px)
const full = new Uint8Array(FULL_MAX);
const lum = new Float32Array(256);
const cache = { set: null, size: 0, kind: [] };   // the reduced pictures { w, h, ax, ay, px } by the tile set's sprite number

// The luminance of each palette number as the reference's reduction reads it: at 24 px the whole palette, at 16 px only the tile set's own
// colours (the first 48 numbers count as 0).
function lum_fill(palette, k) {
  lum.fill(0);
  for (let i = k === 2 ? 0 : FIRST_SET_INDEX; i < palette.length; i++) {
    const rgb = palette[i];
    lum[i] = 0.299 * ((rgb >> 16) & 255) + 0.587 * ((rgb >> 8) & 255) + 0.114 * (rgb & 255);
  }
}

// The pixel (x, y) of a picture { px, width, height }, or -1 past its edge.
const pixel_at = (pic, x, y) => (x < pic.width && y < pic.height ? pic.px[y * pic.width + x] : -1);

// How many pixels of the block (bx, by) of size k are `colour`.
function block_count(pic, k, bx, by, colour) {
  let count = 0;
  for (let dy = 0; dy < k; dy++)
    for (let dx = 0; dx < k; dx++) if (pixel_at(pic, bx * k + dx, by * k + dy) === colour) count++;
  return count;
}

// Does `colour`, held `count` times, beat colour best, held best_n times: more often, else the darker, else the lower number.
function beats(colour, count, best, best_n) {
  if (count !== best_n) return count > best_n;
  return lum[colour] !== lum[best] ? lum[colour] < lum[best] : colour < best;
}

// The block (bx, by) of a picture { px, width, height } reduced by k: its most frequent colour, the darker on a tie (the lower number on
// equal light), or 0 when under half of it is drawn.
function block_colour(pic, k, bx, by) {
  let inside = 0;
  let opaque = 0;
  let best = 0;
  let best_n = 0;
  for (let dy = 0; dy < k; dy++) {
    for (let dx = 0; dx < k; dx++) {
      const colour = pixel_at(pic, bx * k + dx, by * k + dy);
      if (colour < 0) continue;
      inside++;
      if (colour === 0) continue;
      opaque++;
      const count = block_count(pic, k, bx, by, colour);
      if (beats(colour, count, best, best_n)) { best = colour; best_n = count; }
    }
  }
  return opaque * 2 < inside ? 0 : best;
}

// The reduced picture of sprite `kind` of the set for pictures `size` px a tile (24 or 16).
function small_of(set, kind, size) {
  if (cache.set !== set || cache.size !== size) {
    cache.set = set;
    cache.size = size;
    cache.kind.length = 0;
  }
  if (cache.kind[kind] !== undefined) return cache.kind[kind];
  const sw = set.sprite_w[kind];
  const sh = set.sprite_h[kind];
  const k = TILE / size === 2 ? 2 : 3;
  full.fill(0, 0, sw * sh);
  blit_rle(canvas_new(full, sw, null, null), 0, 0, spr_of(set, kind));
  const source = { px: full, width: sw, height: sh };
  const width = Math.ceil(sw / k);
  const height = Math.ceil(sh / k);
  const px = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) px[y * width + x] = block_colour(source, k, x, y);
  cache.kind[kind] = { width: width, height: height, ax: Math.round(set.sprite_ax[kind] / k), ay: Math.round(set.sprite_ay[kind] / k), px };
  return cache.kind[kind];
}

// The decals of the place laid into `layer`, the place's small picture (grid.width * Tp by grid.height * Tp numbers, 0 where none): lv the
// place's level, loaded the tile set and the view's palette (the walk art's: `loaded.set`, `loaded.art.palette`), Tp the
// tile size of the look-around (12 or 8).
export function decals_small_fill(layer, place, lv, loaded, Tp) {
  const { set, art } = loaded;
  const size = 2 * Tp;
  const k = TILE / size === 2 ? 2 : 3;
  layer.fill(0, 0, lv.grid.width * Tp * lv.grid.height * Tp);
  lum_fill(art.palette, k);
  for (let decal = 0; decal < place.decal_n; decal++) {
    const x = place.decal_x[decal];
    const y = place.decal_y[decal];
    if (decal_dropped(lv, set, place.decal_kind[decal], x, y) === 1) continue;
    const pic = small_of(set, place.decal_kind[decal], size);
    pic_lay(layer, pic, { x: Math.floor(x / k) - pic.ax, y: Math.floor(y / k) - pic.ay }, { width: lv.grid.width * Tp,
      height: lv.grid.height * Tp }, Tp);
  }
}

// One reduced picture with its corner at `corner` ({ x, y }) of the 2 Tp px picture, into the layer (`size`: cols x rows): only the
// pixels with both coordinates odd are kept, the grid's corner (the apron skipped) the layer's.
function pic_lay(layer, pic, corner, size, Tp) {
  const { x: x0, y: y0 } = corner;
  const { width: cols, height: rows } = size;
  for (let row = 0; row < pic.height; row++) {
    const j = ((y0 + row - 1) >> 1) - APRON * Tp;
    if (((y0 + row) & 1) === 0 || j < 0 || j >= rows) continue;
    for (let col = 0; col < pic.width; col++) {
      const i = ((x0 + col - 1) >> 1) - APRON * Tp;
      const pixel = pic.px[row * pic.width + col];
      if (((x0 + col) & 1) === 1 && pixel !== 0 && i >= 0 && i < cols) layer[j * cols + i] = pixel;
    }
  }
}

// The size of the layer the largest place needs.
export const DECALS_SMALL_BYTES = PLACE_MAX_W * PLACE_MAX_H * PEEK_TILE_SMALL * PEEK_TILE_SMALL;
