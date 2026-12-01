// The world view: one 450 x 532 picture of palette numbers, written from the baked place. Our own blitter, no LVGL call: LVGL shows the picture (ui/).
// Order, as the reference draws a baked place by day: the ground (with its decals) cut at the camera, the props and the pawn sorted by their feet, then the crowns over everything,
// dithered away in a disc round the pawn. Index 0 in a sprite is "nothing". Whole numbers only.
import {
  VIEW_W, VIEW_H, TILE, APRON, PROP_MAX, CROWN_MAX, PROP_SORT_BIAS,
  PAWN_DX, PAWN_DY, PAWN_SORT, PAWN_SIZE,
  CUT_RADIUS, CUT_THRESHOLD, BAYER4, DIR_UP, DIR_LEFT, DIR_RIGHT,
} from '../data/walk.mjs';
import { ground_make } from './ground.mjs';
import { blit_raw, blit_rle } from './blit.mjs';

// What a place is drawn from, made once at load: its picture, and its props and crowns as lists (a kind of the tile set's sprite table, a place on the picture).
export function world_make(place, set) {
  const w = {
    pic_w: place.w * TILE, pic_h: place.h * TILE, picture: ground_make(place, set),
    prop_n: 0, prop_kind: new Int32Array(PROP_MAX), prop_x: new Int32Array(PROP_MAX), prop_y: new Int32Array(PROP_MAX), prop_sort: new Int32Array(PROP_MAX), prop_order: new Int32Array(PROP_MAX),
    crown_n: 0, crown_kind: new Int32Array(CROWN_MAX), crown_x: new Int32Array(CROWN_MAX), crown_y: new Int32Array(CROWN_MAX),
  };
  const inside = (x, y) => { const cx = Math.floor(x / TILE); const cy = Math.floor(y / TILE); return cx >= 0 && cy >= 0 && cx < place.w && cy < place.h; };
  for (let i = 0; i < place.props.length; i++) {
    const p = place.props[i];
    if (!inside(p.x, p.y) || w.prop_n >= PROP_MAX) continue;
    w.prop_kind[w.prop_n] = p.kind;
    w.prop_x[w.prop_n] = p.x;
    w.prop_y[w.prop_n] = p.y;
    w.prop_sort[w.prop_n] = p.sortY - APRON * TILE - PROP_SORT_BIAS;
    w.prop_n += 1;
  }
  for (let i = 0; i < w.prop_n; i++) w.prop_order[i] = i;
  const order = Array.from(w.prop_order.subarray(0, w.prop_n)).sort((a, b) => w.prop_sort[a] - w.prop_sort[b] || a - b);   // the feet's y, then the place's own order
  for (let i = 0; i < w.prop_n; i++) w.prop_order[i] = order[i];
  // the crowns: each prop's own (the sprite table names it), then the place's free ones
  for (let i = 0; i < place.props.length; i++) {
    const p = place.props[i];
    const crown = set.sprites[p.kind].canopy;
    if (crown < 0 || !inside(p.x, p.y) || w.crown_n >= CROWN_MAX) continue;
    w.crown_kind[w.crown_n] = crown;
    w.crown_x[w.crown_n] = p.x;
    w.crown_y[w.crown_n] = p.y;
    w.crown_n += 1;
  }
  for (let i = 0; i < place.canopy.length; i++) {
    const c = place.canopy[i];
    if (!inside(c.x, c.y) || w.crown_n >= CROWN_MAX) continue;
    w.crown_kind[w.crown_n] = c.kind;
    w.crown_x[w.crown_n] = c.x;
    w.crown_y[w.crown_n] = c.y;
    w.crown_n += 1;
  }
  return w;
}

function ground_copy(view, w, cam_x, cam_y) {
  for (let y = 0; y < VIEW_H; y++) {
    const sy = cam_y + y;
    const row = y * VIEW_W;
    if (sy < 0 || sy >= w.pic_h) { view.fill(0, row, row + VIEW_W); continue; }
    view.set(w.picture.subarray(sy * w.pic_w + cam_x, sy * w.pic_w + cam_x + VIEW_W), row);
  }
}

// The pawn's frame: down, left and up are baked, right is left turned round. Frame 0 of each is the stand.
function pawn_frame(facing) {
  if (facing === DIR_UP) return { index: 4, mirror: false };
  if (facing === DIR_LEFT) return { index: 2, mirror: false };
  if (facing === DIR_RIGHT) return { index: 2, mirror: true };
  return { index: 0, mirror: false };
}

// The dither disc: a pixel within CUT_RADIUS of the pawn's centre is dropped where the Bayer matrix reads under CUT_THRESHOLD.
function cut_make(cx, cy) {
  const r2 = CUT_RADIUS * CUT_RADIUS;
  return (px, py) => {
    if (BAYER4[(py & 3) * 4 + (px & 3)] >= CUT_THRESHOLD) return false;
    return (px - cx) * (px - cx) + (py - cy) * (py - cy) < r2;
  };
}

// A sprite of the tile set, its anchor on (x, y) of the world picture.
function set_sprite_blit(view, set, kind, x, y, cam, cut) {
  const s = set.sprites[kind];
  blit_rle(view, VIEW_W, VIEW_H, cam.x, cam.y, x - s.anchor48[0], y - s.anchor48[1], set.sprite_atlas, s.frames48[0], s.w48, s.h48, cut);
}

// Draws the whole view. tile_x, tile_y: the pawn's tile in the page's cells; the picture's tile is that plus the apron.
export function world_draw(view, w, set, art, cam, tile_x, tile_y, facing) {
  const bx = (tile_x + APRON) * TILE;
  const by = (tile_y + APRON) * TILE;
  ground_copy(view, w, cam.x, cam.y);
  const pawn_sort = tile_y * TILE + PAWN_SORT;
  const frame = pawn_frame(facing);
  const pawn_at = () => blit_raw(view, VIEW_W, VIEW_H, cam.x, cam.y, bx + PAWN_DX, by + PAWN_DY, art.pawn[frame.index], 0, PAWN_SIZE, PAWN_SIZE, frame.mirror, null);
  let drawn = 0;
  for (let n = 0; n < w.prop_n; n++) {
    const k = w.prop_order[n];
    if (!drawn && w.prop_sort[k] >= pawn_sort) { pawn_at(); drawn = 1; }
    set_sprite_blit(view, set, w.prop_kind[k], w.prop_x[k], w.prop_y[k], cam, null);
  }
  if (!drawn) pawn_at();
  const cut = cut_make(bx + (TILE >> 1), by + (TILE >> 1));
  for (let i = 0; i < w.crown_n; i++) set_sprite_blit(view, set, w.crown_kind[i], w.crown_x[i], w.crown_y[i], cam, cut);
}
