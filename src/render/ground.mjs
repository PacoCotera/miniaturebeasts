// The ground pass: the part of a place's ground the view shows, drawn from the baked place and tile set at each frame (no picture of the
// whole place is kept). As the reference's renderGround at clock 0: each ground layer's tiles laid half a tile up and left of their grid
// point, then the decals. Index 0 is "nothing" and leaves what lies under it. What is written is the ground's own colour: the veil reads
// it, and the day's light table is applied after (render/veil.mjs).
import { TILE, VIEW_W, VIEW_H } from '../data/walk.mjs';
import { FEAT_MARK } from '../data/pieces.mjs';
import { SPRITE_FLAG_CLIFF } from '../data/creatures.mjs';
import { pic_of, blit_raw, canvas_new, spr_of, blit_rle } from './blit.mjs';

const TILE_BYTES = TILE * TILE;
const EMPTY = 0xffff;
const HALF = TILE >> 1;

// Tile `id` of a tile set as a picture of its own: made once for each set and tile.
const tile_pics = new WeakMap();
function tile_pic(set, id) {
  let known = tile_pics.get(set);
  if (known === undefined) {
    known = [];
    tile_pics.set(set, known);
  }
  if (known[id] === undefined) {
    const from = set.tile_at[id] * TILE_BYTES;
    known[id] = pic_of(set.atlas.subarray(from, from + TILE_BYTES), TILE, TILE, false);
  }
  return known[id];
}

// Whether the reference's layout takes this decal off the place (src/gen7/adapt7.mjs keepDecal): decor keeps a one-tile gap each side,
// one tile above and two below, round every find (but a pearl) and every strike mark, so nothing stands on a find or hides one's foot.
// The cliff's own pieces (cliff-, way-up) are the rock and stay. The tiles are the grid's, the picture's apron one tile in. The find
// slots and strike marks are the level's, in force for the fit of the sides shut now (state/level.mjs), so the dropped decor follows the
// fit. Does a baked strike mark (a fresh one is no mark of the layout; one held out under a line counts) lie where a decal at (tx, ty)
// would stand on it?
function decal_on_mark(lv, tx, ty) {
  for (let s = 0; s < lv.feat_n; s++) {
    if ((lv.feat_kind[s] || lv.feat_held[s]) !== FEAT_MARK || lv.feat_fresh[s] !== 0) continue;
    if (Math.abs(tx - lv.feat_x[s]) <= 1 && ty - lv.feat_y[s] >= -1 && ty - lv.feat_y[s] <= 2) return 1;
  }
  return 0;
}

export function decal_dropped(lv, set, decal) {
  if ((set.sprite_flag[decal.kind] & SPRITE_FLAG_CLIFF) !== 0) return 0;
  const tx = Math.floor(decal.x / TILE) - 1;
  const ty = Math.floor(decal.y / TILE) - 1;
  for (let i = 0; i < lv.find_slots.length; i++) {
    const f = lv.find_slots[i];
    if (f.pearl !== 1 && Math.abs(tx - f.x) <= 1 && ty - f.y >= -1 && ty - f.y <= 2) return 1;
  }
  return decal_on_mark(lv, tx, ty);
}

// Whether any of the decal's picture (sprite spr, anchored at the decal) lies inside the view whose corner is (cam_x, cam_y).
function decal_in_view(spr, decal, cam_x, cam_y) {
  const x = decal.x - spr.ax;
  const y = decal.y - spr.ay;
  return x < cam_x + VIEW_W && y < cam_y + VIEW_H && x + spr.w > cam_x && y + spr.h > cam_y;
}

// Draws into view (VIEW_W x VIEW_H) the ground at the camera (cam_x, cam_y); what lies past the place's own picture (w * 48 by h * 48) is
// 0. place: from baked_place_load; lv: its level (the lists in force); set: from tiles_load. bare 1: the tiles alone, no decals (the
// peek lays the decals itself, at its own size: render/decals-small.mjs).
export function ground_draw(view, place, lv, set, cam_x, cam_y, bare = 0) {
  const cols = place.w + 1;
  const i0 = Math.max(0, Math.floor((cam_x - HALF) / TILE));
  const i1 = Math.min(place.w, Math.floor((cam_x + VIEW_W + HALF) / TILE));
  const j0 = Math.max(0, Math.floor((cam_y - HALF) / TILE));
  const j1 = Math.min(place.h, Math.floor((cam_y + VIEW_H + HALF) / TILE));
  const canvas = canvas_new(view, VIEW_W, null, null);
  view.fill(0);
  for (let l = 0; l < place.ground.length; l++) {
    const layer = place.ground[l];
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const id = layer[j * cols + i];
        if (id === EMPTY) continue;
        blit_raw(view, i * TILE - HALF - cam_x, j * TILE - HALF - cam_y, tile_pic(set, id), null);
      }
    }
  }
  for (let d = 0; d < place.decals.length && bare === 0; d++) {
    const decal = place.decals[d];
    const spr = spr_of(set, decal.kind);
    if (!decal_in_view(spr, decal, cam_x, cam_y) || decal_dropped(lv, set, decal) === 1) continue;
    blit_rle(canvas, decal.x - spr.ax - cam_x, decal.y - spr.ay - cam_y, spr);
  }
  ground_trim(view, place.w * TILE, place.h * TILE, cam_x, cam_y);
}

// A tile at the place's right or lower edge reaches half a tile past it: what lies outside the picture is cleared.
function ground_trim(view, pic_w, pic_h, cam_x, cam_y) {
  const x_in = Math.max(0, Math.min(VIEW_W, -cam_x));
  const x_out = Math.max(0, Math.min(VIEW_W, pic_w - cam_x));
  for (let y = 0; y < VIEW_H; y++) {
    const row = y * VIEW_W;
    const sy = cam_y + y;
    if (sy < 0 || sy >= pic_h) { view.fill(0, row, row + VIEW_W); continue; }
    view.fill(0, row, row + x_in);
    view.fill(0, row + x_out, row + VIEW_W);
  }
}
