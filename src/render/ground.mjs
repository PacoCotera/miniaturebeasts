// The ground pass: the part of a place's ground the view shows, drawn from the baked place and tile set at each frame (no picture of the
// whole place is kept). As the reference's renderGround at clock 0: each ground layer's tiles laid half a tile up and left of their grid
// point, then the decals. Index 0 is "nothing" and leaves what lies under it. What is written is the ground's own colour: the veil reads
// it, and the day's light table is applied after (render/veil.mjs).
import { TILE, VIEW_W, VIEW_H } from '../data/walk.mjs';
import { FEAT_MARK } from '../data/pieces.mjs';
import { SPRITE_FLAG_CLIFF } from '../data/creatures.mjs';
import { pic_of, port_blit, canvas_new, spr_of, blit_rle } from './blit.mjs';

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
  for (let feature_i = 0; feature_i < lv.feat_n; feature_i++) {
    if ((lv.feat_kind[feature_i] || lv.feat_held[feature_i]) !== FEAT_MARK || lv.feat_fresh[feature_i] !== 0) continue;
    if (Math.abs(tx - lv.feat_x[feature_i]) <= 1 && ty - lv.feat_y[feature_i] >= -1 && ty - lv.feat_y[feature_i] <= 2) return 1;
  }
  return 0;
}

// Is the decal of sprite `kind` standing at pixel (x, y) of the picture one the layout takes off (see above)?
export function decal_dropped(lv, set, kind, x, y) {
  if ((set.sprite_flag[kind] & SPRITE_FLAG_CLIFF) !== 0) return 0;
  const tx = Math.floor(x / TILE) - 1;
  const ty = Math.floor(y / TILE) - 1;
  for (let i = 0; i < lv.find_n; i++) {
    if (lv.find_pearl[i] !== 1 && Math.abs(tx - lv.find_x[i]) <= 1 && ty - lv.find_y[i] >= -1 && ty - lv.find_y[i] <= 2) return 1;
  }
  return decal_on_mark(lv, tx, ty);
}

// Whether any of the decal's picture (sprite spr, anchored at the decal at pixel (x, y)) lies inside the
// view whose corner is (cam_x, cam_y).
function decal_in_view(spr, x, y, cam_x, cam_y) {
  const left = x - spr.ax;
  const top = y - spr.ay;
  return left < cam_x + VIEW_W && top < cam_y + VIEW_H && left + spr.width > cam_x && top + spr.height > cam_y;
}

// Each ground layer's tiles that touch the view, laid half a tile up and left of their grid point. place: a
// place record (store/place.mjs); set: from tiles_load.
function tiles_lay(port, place, set) {
  const pic_w = place.width + 2 * place.apron;
  const pic_h = place.height + 2 * place.apron;
  const cols = pic_w + 1;
  const layer_points = cols * (pic_h + 1);   // a ground layer's grid points: layer `layer` starts at layer * layer_points of place.layer
  const i0 = Math.max(0, Math.floor((port.x - HALF) / TILE));
  const i1 = Math.min(pic_w, Math.floor((port.x + VIEW_W + HALF) / TILE));
  const j0 = Math.max(0, Math.floor((port.y - HALF) / TILE));
  const j1 = Math.min(pic_h, Math.floor((port.y + VIEW_H + HALF) / TILE));
  for (let layer = 0; layer < place.layer_n; layer++) {
    const from = layer * layer_points;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const id = place.layer[from + j * cols + i];
        if (id !== EMPTY) port_blit(port, i * TILE - HALF, j * TILE - HALF, tile_pic(set, id), null);
      }
    }
  }
}

// The decals that touch the view and that the place's level does not take off (lv: its level, the lists in force).
function decals_lay(port, place, lv, set) {
  const canvas = canvas_new(port.pixels, VIEW_W, null, null);
  for (let decal = 0; decal < place.decal_n; decal++) {
    const x = place.decal_x[decal];
    const y = place.decal_y[decal];
    const spr = spr_of(set, place.decal_kind[decal]);
    if (!decal_in_view(spr, x, y, port.x, port.y) || decal_dropped(lv, set, place.decal_kind[decal], x, y) === 1) continue;
    blit_rle(canvas, x - spr.ax - port.x, y - spr.ay - port.y, spr);
  }
}

// Draws into the port's view (VIEW_W x VIEW_H) the ground at the port's corner; what lies past the place's own picture (the grid and its
// apron, in 48-pixel tiles) is 0. place: a place record (store/place.mjs); lv: its level (the lists in force); set: from tiles_load. bare
// 1: the tiles alone, no decals (the peek lays the decals itself, at its own size: render/decals-small.mjs).
export function ground_draw(port, place, lv, set, bare = 0) {
  port.pixels.fill(0);
  tiles_lay(port, place, set);
  if (bare === 0) decals_lay(port, place, lv, set);
  ground_trim(port, (place.width + 2 * place.apron) * TILE, (place.height + 2 * place.apron) * TILE);
}

// A tile at the place's right or lower edge reaches half a tile past it: what lies outside the picture is cleared.
function ground_trim(port, pic_w, pic_h) {
  const view = port.pixels;
  const x_in = Math.max(0, Math.min(VIEW_W, -port.x));
  const x_out = Math.max(0, Math.min(VIEW_W, pic_w - port.x));
  for (let y = 0; y < VIEW_H; y++) {
    const row = y * VIEW_W;
    const sy = port.y + y;
    if (sy < 0 || sy >= pic_h) { view.fill(0, row, row + VIEW_W); continue; }
    view.fill(0, row, row + x_in);
    view.fill(0, row + x_out, row + VIEW_W);
  }
}
