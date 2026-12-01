// The world view: one 450 x 532 picture of palette numbers, written from the baked place. Our own blitter, no LVGL call: LVGL shows the picture (ui/).
// Order, as the reference draws a baked place by day: the ground (with its decals) cut at the camera, the veil over it, the props, the bare bushes and the pawn sorted by their feet, then the crowns over
// everything, dithered away in a disc round the pawn, then a bush with fruit on top of them, and the marks round the faced bush. What stands on a veiled tile is not drawn. Index 0 in a sprite is "nothing". Whole numbers only.
import {
  VIEW_W, VIEW_H, TILE, APRON, PROP_MAX, CROWN_MAX, PROP_SORT_BIAS,
  PAWN_DX, PAWN_DY, PAWN_SORT, PAWN_SIZE, PAWN_FRAME_CREEP_DOWN, PAWN_FRAME_CREEP_LEFT, PAWN_FRAME_CREEP_UP,
  CUT_RADIUS, CUT_THRESHOLD, BAYER4, DIR_UP, DIR_LEFT, DIR_RIGHT,
  BUSH_W, BUSH_H, BUSH_SORT, FRUIT_W, FRUIT_H, FRUIT_DX, FRUIT_DY, BRACKET_LEG, BRACKET_THICK, COLOUR_AMBER, FEAT_BUSH,
} from '../data/walk.mjs';
import { LOIKA_SORT, LOIKA_SIZE, LOIKA_FRAME_IDLE } from '../data/creatures.mjs';
import { ground_make } from './ground.mjs';
import { blit_raw, blit_rle } from './blit.mjs';
import { veil_apply, veil_hidden } from './veil.mjs';
import { light_lamp } from './light.mjs';
import { LEVEL_DUSK, LEVEL_NIGHT } from '../data/day.mjs';
import { FEAT_SLAB, SLAB_SORT } from '../data/hold.mjs';
import { slab_draw, pod_draw } from './slabs.mjs';
import { slab_x_now, slab_y_now } from '../state/hold.mjs';

const NIGHT_SIGHT_D2 = 12;   // the lamp's three tiles and a half, squared and floored: hypot <= 3.5 for whole steps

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

// The ground cut at the camera, through the day's table when the light gives it one.
function ground_copy(view, w, cam_x, cam_y, lut) {
  for (let y = 0; y < VIEW_H; y++) {
    const sy = cam_y + y;
    const row = y * VIEW_W;
    if (sy < 0 || sy >= w.pic_h) { view.fill(0, row, row + VIEW_W); continue; }
    const from = sy * w.pic_w + cam_x;
    if (lut === null) { view.set(w.picture.subarray(from, from + VIEW_W), row); continue; }
    for (let x = 0; x < VIEW_W; x++) view[row + x] = lut[w.picture[from + x]];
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
function set_sprite_blit(view, set, kind, x, y, cam, cut, lut) {
  const s = set.sprites[kind];
  blit_rle(view, VIEW_W, VIEW_H, cam.x, cam.y, x - s.anchor48[0], y - s.anchor48[1], set.sprite_atlas, s.frames48[0], s.w48, s.h48, cut, lut);
}

// The picture of bush `slot`: full or bare, plain or the mirrored copy the page chose for its id.
function bush_picture(art, lv, g, slot) {
  const m = art.bush_mirror[lv.feat_id[slot]];
  if (g.bare[slot]) return m ? art.bush_bare_m : art.bush_bare;
  return m ? art.bush_full_m : art.bush_full;
}

function bush_draw(view, art, lv, g, slot, cam, lut) {
  const x = (lv.feat_x[slot] + APRON) * TILE + ((TILE - BUSH_W) >> 1);
  const y = (lv.feat_y[slot] + APRON) * TILE + (TILE - BUSH_H);
  blit_raw(view, VIEW_W, VIEW_H, cam.x, cam.y, x, y, bush_picture(art, lv, g, slot), 0, BUSH_W, BUSH_H, false, null, lut);
}

// What the explorer sees of a tile (picture tile coordinates): not under the veil and, at night, within the lamp's three tiles and a half (squared, 12 whole tiles).
function tile_seen(sc, tx, ty) {
  if (veil_hidden(sc.veil, tx, ty)) return 0;
  if (sc.light.lamp === 0) return 1;
  const dx = tx - (sc.g.x + APRON);
  const dy = ty - (sc.g.y + APRON);
  return dx * dx + dy * dy <= NIGHT_SIGHT_D2 ? 1 : 0;
}

function bush_seen(sc, slot) {
  return tile_seen(sc, sc.lv.feat_x[slot] + APRON, sc.lv.feat_y[slot] + APRON);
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
function pawn_draw(view, art, g, cam, lut) {
  const frame = pawn_frame(g.facing);
  const bx = (g.x + APRON) * TILE + PAWN_DX;
  const by = (g.y + APRON) * TILE + PAWN_DY;
  blit_raw(view, VIEW_W, VIEW_H, cam.x, cam.y, bx, by, art.pawn[frame.index], 0, PAWN_SIZE, PAWN_SIZE, frame.mirror, null, lut);
  if (g.carry) blit_raw(view, VIEW_W, VIEW_H, cam.x, cam.y, bx + FRUIT_DX, by + FRUIT_DY, art.fruit, 0, FRUIT_W, FRUIT_H, false, null, lut);
}

// step 5: a wild Loika is in the picture when the lamp reaches her (by day always: she shows under the veil too, as the page draws her), drawn like the pawn, centred on her tile, turned to the left when she faces left.
const CREATURE_SLOT = -2;   // the extra list's code for creature i is CREATURE_SLOT - i (-1 is the pawn)

function creature_seen(sc, x, y) {
  if (sc.light.lamp === 0) return 1;
  const dx = x - sc.g.x;
  const dy = y - sc.g.y;
  return dx * dx + dy * dy <= NIGHT_SIGHT_D2 ? 1 : 0;
}

// The table a wild one is drawn through: the page's own dusk and night tables over its colours (baked with her pictures), none by day.
function creature_lut(art, light) {
  if (light.level === LEVEL_DUSK) return art.loika_dusk;
  if (light.level === LEVEL_NIGHT) return art.loika_night;
  return null;
}

function creature_draw(view, art, g, i, cam, lut) {
  const bx = (g.cr_x[i] + APRON) * TILE + PAWN_DX;
  const by = (g.cr_y[i] + APRON) * TILE + PAWN_DY;
  blit_raw(view, VIEW_W, VIEW_H, cam.x, cam.y, bx, by, art.loika[LOIKA_FRAME_IDLE], 0, LOIKA_SIZE, LOIKA_SIZE, g.cr_face[i] < 0, null, lut);
}

// The props, the bare bushes and the pawn in the order of their feet. Extra items (the pawn, each bare bush in sight) draw before a prop whose foot is at or below theirs.
function sprites_draw(view, w, set, art, cam, sc) {
  const lv = sc.lv;
  const extra_sort = [g_sort(sc.g)];
  const extra_slot = [-1];
  // step 5: the wild Loikas, between the pawn and the bushes: on equal feet the page draws the bush, then her, then the pawn. Shown under the veil too; at night only within the lamp.
  for (let i = 0; i < sc.g.cr_n; i++) {
    if (!creature_seen(sc, sc.g.cr_x[i], sc.g.cr_y[i])) continue;
    extra_sort.push(sc.g.cr_y[i] * TILE + LOIKA_SORT);
    extra_slot.push(CREATURE_SLOT - i);
  }
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] !== FEAT_BUSH || !sc.g.bare[s] || !bush_seen(sc, s)) continue;
    extra_sort.push(lv.feat_y[s] * TILE + BUSH_SORT);
    extra_slot.push(s);
  }
  for (let s = 0; s < lv.feat_n; s++) {   // the slabs, where they lie now (step 4), after the bushes as the page pushes them
    if (lv.feat_kind[s] !== FEAT_SLAB || !tile_seen(sc, slab_x_now(sc.g.slab, s, lv.feat_x[s]) + APRON, slab_y_now(sc.g.slab, s, lv.feat_y[s]) + APRON)) continue;
    extra_sort.push(slab_y_now(sc.g.slab, s, lv.feat_y[s]) * TILE + SLAB_SORT);
    extra_slot.push(s);
  }
  const todo = extra_sort.map((v, i) => i).sort((a, b) => extra_sort[a] - extra_sort[b] || b - a);   // equal feet: the bush before the pawn, as the page pushes them
  let next = 0;
  const flush = (limit) => {
    while (next < todo.length && extra_sort[todo[next]] <= limit) {
      const e = todo[next++];
      if (extra_slot[e] === -1) pawn_draw(view, art, sc.g, cam, sc.light.pawn);
      else if (extra_slot[e] <= CREATURE_SLOT) creature_draw(view, art, sc.g, CREATURE_SLOT - extra_slot[e], cam, creature_lut(art, sc.light));
      else if (lv.feat_kind[extra_slot[e]] === FEAT_SLAB) slab_draw(view, sc.hold_art, cam, slab_x_now(sc.g.slab, extra_slot[e], lv.feat_x[extra_slot[e]]), slab_y_now(sc.g.slab, extra_slot[e], lv.feat_y[extra_slot[e]]), sc.light.prop);
      else bush_draw(view, art, lv, sc.g, extra_slot[e], cam, sc.light.art);
    }
  };
  for (let n = 0; n < w.prop_n; n++) {
    const k = w.prop_order[n];
    flush(w.prop_sort[k]);
    if (!tile_seen(sc, Math.floor(w.prop_x[k] / TILE), Math.floor(w.prop_y[k] / TILE))) continue;
    set_sprite_blit(view, set, w.prop_kind[k], w.prop_x[k], w.prop_y[k], cam, null, set.sprites[w.prop_kind[k]].canopy >= 0 ? sc.light.trunk : sc.light.prop);   // a tree's trunk and its crown are one object, one light
  }
  flush(1 << 30);
}

function g_sort(g) {
  return g.y * TILE + PAWN_SORT;
}

// Draws the whole view. sc = { g, lv, st, veil }: the game record and the level (read only), the status record (the faced bush) and the veil's mask.
export function world_draw(view, w, set, art, cam, sc) {
  const L = sc.light;
  const cx = (sc.g.x + APRON) * TILE + (TILE >> 1);
  const cy = (sc.g.y + APRON) * TILE + (TILE >> 1);
  ground_copy(view, w, cam.x, cam.y, L.ground);
  veil_apply(view, cam.x, cam.y, w.pic_w, w.pic_h, sc.veil, w.picture, L.veil, L.dots);
  light_lamp(view, L, cam.x, cam.y, cx, cy);
  sprites_draw(view, w, set, art, cam, sc);
  const cut = cut_make(cx, cy);
  for (let i = 0; i < w.crown_n; i++) {
    if (veil_hidden(sc.veil, Math.floor(w.crown_x[i] / TILE), Math.floor(w.crown_y[i] / TILE))) continue;   // the crowns, seen in the dark too: the reference tests the veil alone
    set_sprite_blit(view, set, w.crown_kind[i], w.crown_x[i], w.crown_y[i], cam, cut, L.crown);
  }
  for (let s = 0; s < sc.lv.feat_n; s++) if (sc.lv.feat_kind[s] === FEAT_BUSH && !sc.g.bare[s] && bush_seen(sc, s)) bush_draw(view, art, sc.lv, sc.g, s, cam, L.art);
  for (let i = 0; i < sc.g.pod.n; i++) if (tile_seen(sc, sc.g.pod.x[i] + APRON, sc.g.pod.y[i] + APRON)) pod_draw(view, sc.hold_art, sc.g, i, cam, L.art);   // the pods lie over the crowns, after the bushes with fruit, as the page draws them
  if (sc.st.front >= 0) brackets_draw(view, cam, sc.lv.feat_x[sc.st.front], sc.lv.feat_y[sc.st.front]);
  if (sc.st.mark_x >= 0) brackets_draw(view, cam, sc.st.mark_x, sc.st.mark_y);   // a slab, a pod or a slab's leftovers the check button acts on
}
