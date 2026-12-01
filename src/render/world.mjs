// The world view: one 450 x 532 picture of palette numbers, written from the baked place. Our own blitter, no LVGL call: LVGL shows the picture (ui/).
// Order, as the reference draws a baked place by day: the ground (with its decals) cut at the camera, the veil over it, the props, the bare bushes and the pawn sorted by their feet, then the crowns over
// everything, dithered away in a disc round the pawn, then a bush with fruit on top of them, and the marks round the faced bush. What stands on a veiled tile is not drawn. Index 0 in a sprite is "nothing". Whole numbers only.
import {
  VIEW_W, VIEW_H, TILE, APRON, PROP_MAX, CROWN_MAX, PROP_SORT_BIAS,
  PAWN_DX, PAWN_DY, PAWN_SORT, PAWN_SIZE, PAWN_FRAME_CREEP_DOWN, PAWN_FRAME_CREEP_LEFT, PAWN_FRAME_CREEP_UP,
  CUT_RADIUS, CUT_THRESHOLD, BAYER4, DIR_UP, DIR_LEFT, DIR_RIGHT,
  BUSH_W, BUSH_H, BUSH_SORT, FRUIT_W, FRUIT_H, FRUIT_DX, FRUIT_DY, BRACKET_LEG, BRACKET_THICK, COLOUR_AMBER, FEAT_BUSH,
} from '../data/walk.mjs';
import { ground_make } from './ground.mjs';
import { blit_raw, blit_rle } from './blit.mjs';
import { veil_apply, veil_hidden } from './veil.mjs';

// What a place is drawn from, made once at load: its picture, its "dark" light table, and its props and crowns as lists (a kind of the tile set's sprite table, a place on the picture).
export function world_make(place, set) {
  const w = {
    pic_w: place.w * TILE, pic_h: place.h * TILE, picture: ground_make(place, set), dark: null,
    prop_n: 0, prop_kind: new Int32Array(PROP_MAX), prop_x: new Int32Array(PROP_MAX), prop_y: new Int32Array(PROP_MAX), prop_sort: new Int32Array(PROP_MAX), prop_order: new Int32Array(PROP_MAX),
    crown_n: 0, crown_kind: new Int32Array(CROWN_MAX), crown_x: new Int32Array(CROWN_MAX), crown_y: new Int32Array(CROWN_MAX),
  };
  for (let i = 0; i < set.light.length; i++) if (set.light[i].name === 'dark') w.dark = set.light[i].map;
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

// The pawn's frame: down, left and up are baked, right is left turned round. Every press of this page is a tap, which the reference answers with the creep frames (its stand and step frames are for a held key).
function pawn_frame(facing) {
  if (facing === DIR_UP) return { index: PAWN_FRAME_CREEP_UP, mirror: false };
  if (facing === DIR_LEFT) return { index: PAWN_FRAME_CREEP_LEFT, mirror: false };
  if (facing === DIR_RIGHT) return { index: PAWN_FRAME_CREEP_LEFT, mirror: true };
  return { index: PAWN_FRAME_CREEP_DOWN, mirror: false };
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

// The picture of bush `slot`: full or bare, plain or the mirrored copy the page chose for its id.
function bush_picture(art, lv, g, slot) {
  const m = art.bush_mirror[lv.feat_id[slot]];
  if (g.bare[slot]) return m ? art.bush_bare_m : art.bush_bare;
  return m ? art.bush_full_m : art.bush_full;
}

function bush_draw(view, art, lv, g, slot, cam) {
  const x = (lv.feat_x[slot] + APRON) * TILE + ((TILE - BUSH_W) >> 1);
  const y = (lv.feat_y[slot] + APRON) * TILE + (TILE - BUSH_H);
  blit_raw(view, VIEW_W, VIEW_H, cam.x, cam.y, x, y, bush_picture(art, lv, g, slot), 0, BUSH_W, BUSH_H, false, null);
}

function bush_seen(sc, slot) {
  return veil_hidden(sc.veil, sc.lv.feat_x[slot] + APRON, sc.lv.feat_y[slot] + APRON) === 0;
}

// The four corner marks round the faced tile: BRACKET_LEG long, BRACKET_THICK thick, inside the tile.
function brackets_draw(view, cam, tile_x, tile_y) {
  const x0 = (tile_x + APRON) * TILE;
  const y0 = (tile_y + APRON) * TILE;
  const dot = (x, y) => {
    const vx = x - cam.x;
    const vy = y - cam.y;
    if (vx >= 0 && vy >= 0 && vx < VIEW_W && vy < VIEW_H) view[vy * VIEW_W + vx] = COLOUR_AMBER;
  };
  for (let i = 0; i < BRACKET_LEG; i++) {
    for (let t = 0; t < BRACKET_THICK; t++) {
      dot(x0 + i, y0 + t); dot(x0 + t, y0 + i);
      dot(x0 + TILE - 1 - i, y0 + t); dot(x0 + TILE - 1 - t, y0 + i);
      dot(x0 + i, y0 + TILE - 1 - t); dot(x0 + t, y0 + TILE - 1 - i);
      dot(x0 + TILE - 1 - i, y0 + TILE - 1 - t); dot(x0 + TILE - 1 - t, y0 + TILE - 1 - i);
    }
  }
}

// The pawn, and the fruit over its head while one is carried.
function pawn_draw(view, art, g, cam) {
  const frame = pawn_frame(g.facing);
  const bx = (g.x + APRON) * TILE + PAWN_DX;
  const by = (g.y + APRON) * TILE + PAWN_DY;
  blit_raw(view, VIEW_W, VIEW_H, cam.x, cam.y, bx, by, art.pawn[frame.index], 0, PAWN_SIZE, PAWN_SIZE, frame.mirror, null);
  if (g.carry) blit_raw(view, VIEW_W, VIEW_H, cam.x, cam.y, bx + FRUIT_DX, by + FRUIT_DY, art.fruit, 0, FRUIT_W, FRUIT_H, false, null);
}

// The props, the bare bushes and the pawn in the order of their feet. Extra items (the pawn, each bare bush in sight) draw before a prop whose foot is at or below theirs.
function sprites_draw(view, w, set, art, cam, sc) {
  const lv = sc.lv;
  const extra_sort = [g_sort(sc.g)];
  const extra_slot = [-1];
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] !== FEAT_BUSH || !sc.g.bare[s] || !bush_seen(sc, s)) continue;
    extra_sort.push(lv.feat_y[s] * TILE + BUSH_SORT);
    extra_slot.push(s);
  }
  const todo = extra_sort.map((v, i) => i).sort((a, b) => extra_sort[a] - extra_sort[b] || b - a);   // equal feet: the bush before the pawn, as the page pushes them
  let next = 0;
  const flush = (limit) => {
    while (next < todo.length && extra_sort[todo[next]] <= limit) {
      const e = todo[next++];
      if (extra_slot[e] < 0) pawn_draw(view, art, sc.g, cam);
      else bush_draw(view, art, lv, sc.g, extra_slot[e], cam);
    }
  };
  for (let n = 0; n < w.prop_n; n++) {
    const k = w.prop_order[n];
    flush(w.prop_sort[k]);
    if (veil_hidden(sc.veil, Math.floor(w.prop_x[k] / TILE), Math.floor(w.prop_y[k] / TILE))) continue;
    set_sprite_blit(view, set, w.prop_kind[k], w.prop_x[k], w.prop_y[k], cam, null);
  }
  flush(1 << 30);
}

function g_sort(g) {
  return g.y * TILE + PAWN_SORT;
}

// Draws the whole view. sc = { g, lv, st, veil }: the game record and the level (read only), the status record (the faced bush) and the veil's mask.
export function world_draw(view, w, set, art, cam, sc) {
  ground_copy(view, w, cam.x, cam.y);
  veil_apply(view, cam.x, cam.y, w.pic_w, w.pic_h, sc.veil, w.dark);
  sprites_draw(view, w, set, art, cam, sc);
  const cut = cut_make((sc.g.x + APRON) * TILE + (TILE >> 1), (sc.g.y + APRON) * TILE + (TILE >> 1));
  for (let i = 0; i < w.crown_n; i++) {
    if (veil_hidden(sc.veil, Math.floor(w.crown_x[i] / TILE), Math.floor(w.crown_y[i] / TILE))) continue;
    set_sprite_blit(view, set, w.crown_kind[i], w.crown_x[i], w.crown_y[i], cam, cut);
  }
  for (let s = 0; s < sc.lv.feat_n; s++) if (!sc.g.bare[s] && bush_seen(sc, s)) bush_draw(view, art, sc.lv, sc.g, s, cam);
  if (sc.st.front >= 0) brackets_draw(view, cam, sc.lv.feat_x[sc.st.front], sc.lv.feat_y[sc.st.front]);
}
