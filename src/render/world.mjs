// The world view: one 450 x 532 picture of palette numbers, written from the baked place. Our own blitter, no LVGL call: LVGL shows the
// picture (ui/). Order, as the reference draws a baked place by day: the ground (with its decals) cut at the camera, the veil over it, the
// props, the bare bushes and the pawn sorted by their feet, then the crowns over everything, dithered away in a disc round the pawn, then a
// bush with fruit on top of them, and the marks round the faced bush. What stands on a veiled tile is not drawn. Index 0 in a sprite is
// "nothing". Whole numbers only.
import {
  VIEW_W, VIEW_H, TILE, APRON, PROP_MAX, CROWN_MAX, PROP_SORT_BIAS, FEAT_MAX,
  PAWN_DX, PAWN_DY, PAWN_SORT, PAWN_SIZE, PAWN_FRAME_CREEP_DOWN, PAWN_FRAME_CREEP_LEFT, PAWN_FRAME_CREEP_UP,
  PAWN_FRAME_STAND_DOWN, PAWN_FRAME_STAND_LEFT, PAWN_FRAME_STAND_UP, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT,
  BUSH_W, BUSH_H, BUSH_SORT, FRUIT_W, FRUIT_H, FRUIT_DX, FRUIT_DY, FRUIT_GROUND_DX, FRUIT_GROUND_DY, FRUIT_GROUND_SORT, BRACKET_LEG,
  BRACKET_THICK, COLOUR_AMBER, FEAT_BUSH,
} from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { pawn_step_frame } from './pawnslide.mjs';
import {
  CREATURE_SORT, CREATURE_SIZE, CREATURE_ROW_N, CREATURE_ROW_FIRST, CREATURE_ROW_FRAMES, CREATURE_ROW_HOP, CR_MAX,
} from '../data/creatures.mjs';
import { SPRITE_NO_CROWN } from '../data/tileset.mjs';
import { wild_pose, fx_bump_dx } from './fx.mjs';
import { ground_draw } from './ground.mjs';
import { pic_of, blit_raw, canvas_new, spr_of, blit_rle, cut_new } from './blit.mjs';
import { order_sort } from './order.mjs';
import { veil_apply, veil_hidden } from './veil.mjs';
import { light_lamp, light_hero } from './light.mjs';
import { LEVEL_DUSK, LEVEL_NIGHT } from '../data/day.mjs';
import { FEAT_SLAB, SLAB_SORT, FRUIT_PLACE_MAX } from '../data/hold.mjs';
import { slab_draw, pod_draw } from './slabs.mjs';
import { slab_x_now, slab_y_now } from '../state/hold.mjs';
import {
  wl_new, wl_set, wl_sees, wl_sprite_table, rain_draw, puffs_draw, strike_outline_colour, strike_outlines_draw,
} from './weather.mjs';
import { piece_shown, piece_takeable, piece_draw, mark_draw, tuft_draw } from './pieces.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK, PIECE_TUFT_MAX } from '../data/pieces.mjs';
import { PIECE_STONE_SORT, PIECE_TUFT_SORT } from '../data/look.mjs';

// Whether the point (x, y) in picture pixels lies on the place's picture (its grid and the apron round it).
function pixel_inside(place, x, y) {
  const cx = Math.floor(x / TILE);
  const cy = Math.floor(y / TILE);
  return cx >= 0 && cy >= 0 && cx < place.w + 2 * place.apron && cy < place.h + 2 * place.apron;
}

// The record one place is drawn from, empty: the game holds one, whichever place he is in (world_fill).
export function world_new() {
  return {
    place: null, pic_w: 0, pic_h: 0, dark: null,
    prop_n: 0, prop_kind: new Int32Array(PROP_MAX), prop_x: new Int32Array(PROP_MAX), prop_y: new Int32Array(PROP_MAX),
    prop_sort: new Int32Array(PROP_MAX), prop_order: new Int32Array(PROP_MAX),
    crown_n: 0, crown_kind: new Int32Array(CROWN_MAX), crown_x: new Int32Array(CROWN_MAX), crown_y: new Int32Array(CROWN_MAX),
  };
}

// The place's props that stand on its grid, in the order of their feet's y, then the place's own order.
function props_fill(w, place) {
  w.prop_n = 0;
  for (let i = 0; i < place.prop_n; i++) {
    if (!pixel_inside(place, place.prop_x[i], place.prop_y[i]) || w.prop_n >= PROP_MAX) continue;
    w.prop_kind[w.prop_n] = place.prop_kind[i];
    w.prop_x[w.prop_n] = place.prop_x[i];
    w.prop_y[w.prop_n] = place.prop_y[i];
    w.prop_sort[w.prop_n] = place.prop_sort[i] - APRON * TILE - PROP_SORT_BIAS;
    w.prop_n += 1;
  }
  for (let i = 0; i < w.prop_n; i++) w.prop_order[i] = i;
  order_sort(w.prop_order, w.prop_n, w.prop_sort, 0);
}

// One crown of sprite `kind` at (x, y) of the picture, while the list has room.
function crown_add(w, kind, x, y) {
  if (w.crown_n >= CROWN_MAX) return;
  w.crown_kind[w.crown_n] = kind;
  w.crown_x[w.crown_n] = x;
  w.crown_y[w.crown_n] = y;
  w.crown_n += 1;
}

// The crowns: each prop's own (the sprite table names it), then the place's free ones.
function crowns_fill(w, place, set) {
  w.crown_n = 0;
  for (let i = 0; i < place.prop_n; i++) {
    const crown = set.sprite_crown[place.prop_kind[i]];
    const x = place.prop_x[i];
    const y = place.prop_y[i];
    if (crown !== SPRITE_NO_CROWN && pixel_inside(place, x, y)) crown_add(w, crown, x, y);
  }
  for (let i = 0; i < place.crown_n; i++) {
    if (pixel_inside(place, place.crown_x[i], place.crown_y[i])) crown_add(w, place.crown_kind[i], place.crown_x[i], place.crown_y[i]);
  }
}

// What a place is drawn from, made when he comes into it: the place itself (its ground is drawn from its tiles at each frame), its "dark"
// light table, and its props and crowns as lists (a kind of the tile set's sprite table, a place on the picture).
export function world_fill(w, place, set) {
  w.place = place;
  w.pic_w = (place.w + 2 * place.apron) * TILE;
  w.pic_h = (place.h + 2 * place.apron) * TILE;
  w.dark = set.dark;
  props_fill(w, place);
  crowns_fill(w, place, set);
}

// The pawn's frame: down, left and up are baked, right is left turned round (pawn_mirror).
// A tap (walk = 0) is answered with the creep frames, as in the reference; a step of a held arrow (walk = 1) is drawn standing, and
// stepping every 75 ms of its slide (step 0 or 1), as the reference draws it.
function pawn_frame(facing, walk, step) {
  if (walk === 1) {
    return step + (facing === DIR_UP ? PAWN_FRAME_STAND_UP : facing === DIR_DOWN ? PAWN_FRAME_STAND_DOWN : PAWN_FRAME_STAND_LEFT);
  }
  if (facing === DIR_UP) return PAWN_FRAME_CREEP_UP;
  if (facing === DIR_LEFT || facing === DIR_RIGHT) return PAWN_FRAME_CREEP_LEFT;
  return PAWN_FRAME_CREEP_DOWN;
}

// A sprite of the tile set, its anchor on (x, y) of the world picture.
function set_sprite_blit(view, set, kind, x, y, cam, cut, lut) {
  const spr = spr_of(set, kind);
  blit_rle(canvas_new(view, VIEW_W, lut, cut), x - spr.ax - cam.x, y - spr.ay - cam.y, spr);
}

// The picture of bush `slot`: full or bare, plain or the mirrored copy the page chose for its id.
function bush_picture(art, lv, g, slot) {
  const m = art.bush_mirror[lv.feat_id[slot]];
  if (game_here(g).bare[slot]) return m ? art.bush_bare_m : art.bush_bare;
  return m ? art.bush_full_m : art.bush_full;
}

function bush_draw(view, art, lv, g, slot, cam, lut) {
  // the page's: its foot (the file's bottom centre, 16 - w / 2 of 32) on the tile's middle, so an odd width stands a pixel right of (TILE -
  // w) / 2
  const x = (lv.feat_x[slot] + APRON) * TILE + (TILE >> 1) - (BUSH_W >> 1);
  const y = (lv.feat_y[slot] + APRON) * TILE + (TILE - BUSH_H);
  blit_raw(view, x - cam.x, y - cam.y, pic_of(bush_picture(art, lv, g, slot), BUSH_W, BUSH_H, false), lut);
}

// What the explorer sees of a tile (picture tile coordinates): not under the veil and, at night, within the lamp's three tiles and a half
// (squared, 12 whole tiles).
function tile_seen(sc, tx, ty) {
  if (veil_hidden(sc.veil, tx, ty)) return 0;
  return lamp_sees(sc, tx, ty);
}

// The lamp alone, without the veil: by day every tile, at night the sight's tiles round the pawn (state/night.mjs sight_d2).
function lamp_sees(sc, tx, ty) {
  if (sc.light.lamp === 0) return 1;
  const dx = tx - (sc.g.x + APRON);
  const dy = ty - (sc.g.y + APRON);
  return dx * dx + dy * dy <= sc.wl.d2 ? 1 : 0;
}

// What stands on a tile to act on (a find, a Loika, a pod, fruit) is drawn only within the sight, the fog's four tiles too (the veil and
// the lamp as tile_seen).
export function find_seen(sc, tx, ty) {
  return tile_seen(sc, tx, ty) === 1 && wl_sees(sc.wl, tx, ty) === 1 ? 1 : 0;
}

// Fruit he put down is drawn under the veil too, as far as the lamp and the fog's sight reach (the reference's `f.put && inS`).
export function put_seen(sc, tx, ty) {
  return lamp_sees(sc, tx, ty) === 1 && wl_sees(sc.wl, tx, ty) === 1 ? 1 : 0;
}

function bush_seen(sc, slot) {
  return find_seen(sc, sc.lv.feat_x[slot] + APRON, sc.lv.feat_y[slot] + APRON);
}

// The table a thing on tile (tx, ty) is drawn through: the layer's own unless the storm or the fog takes the tile.
function lit(sc, cam, tx, ty, base) {
  return wl_sprite_table(sc.wl, tx, ty, cam.x, base);
}

// One pixel of a mark, picture pixels, if it lies in the view.
function mark_dot(view, cam, x, y) {
  const vx = x - cam.x;
  const vy = y - cam.y;
  if (vx >= 0 && vy >= 0 && vx < VIEW_W && vy < VIEW_H) view[vy * VIEW_W + vx] = COLOUR_AMBER;
}

const BRACKET_INSET = 1;   // the page's brackets(f.x * ts + 1, f.y * ts + 1, ts - 2, ts - 2): one pixel in from the tile's edge

// The four corner marks round the faced tile: BRACKET_LEG long, BRACKET_THICK thick, BRACKET_INSET inside the tile.
function brackets_draw(view, cam, tile_x, tile_y) {
  const x0 = (tile_x + APRON) * TILE + BRACKET_INSET;
  const y0 = (tile_y + APRON) * TILE + BRACKET_INSET;
  const x1 = (tile_x + APRON + 1) * TILE - 1 - BRACKET_INSET;
  const y1 = (tile_y + APRON + 1) * TILE - 1 - BRACKET_INSET;
  for (let i = 0; i < BRACKET_LEG; i++) {
    for (let t = 0; t < BRACKET_THICK; t++) {
      mark_dot(view, cam, x0 + i, y0 + t); mark_dot(view, cam, x0 + t, y0 + i);
      mark_dot(view, cam, x1 - i, y0 + t); mark_dot(view, cam, x1 - t, y0 + i);
      mark_dot(view, cam, x0 + i, y1 - t); mark_dot(view, cam, x0 + t, y1 - i);
      mark_dot(view, cam, x1 - i, y1 - t); mark_dot(view, cam, x1 - t, y1 - i);
    }
  }
}

// The pawn, and the fruit over its head while one is carried. The pawn has his own table (light_hero); the fruit keeps the light's.
function pawn_draw(view, art, sc, cam, lut, hero_lut, jx) {
  const g = sc.g;
  const bx = sc.fx.pl.x + PAWN_DX + jx;
  const by = sc.fx.pl.y + PAWN_DY;
  const pawn = art.pawn[pawn_frame(g.facing, sc.walk, pawn_step_frame(sc.fx.pl, sc.now, sc.motion))];
  blit_raw(view, bx - cam.x, by - cam.y, pic_of(pawn, PAWN_SIZE, PAWN_SIZE, g.facing === DIR_RIGHT), hero_lut);
  if (g.carry) blit_raw(view, bx + FRUIT_DX - cam.x, by + FRUIT_DY - cam.y, pic_of(art.fruit, FRUIT_W, FRUIT_H, false), lut);
}

// A wild creature is in the picture when the lamp reaches it (by day always: it shows under the veil too, as the page draws it),
// drawn like the pawn, centred on its tile, turned to the left when it faces left.
const CREATURE_SLOT = -2;   // the extra list's code for creature i is CREATURE_SLOT - i (-1 is the pawn)

export function creature_seen(sc, x, y) {
  if (sc.wl.d2 === 0) return 1;
  const dx = x - sc.g.x;
  const dy = y - sc.g.y;
  return dx * dx + dy * dy <= sc.wl.d2 ? 1 : 0;
}

// The table a wild one is drawn through: the page's own dusk and night tables over its colours (baked with the pictures), none by day.
function creature_lut(art, light) {
  if (light.level === LEVEL_DUSK) return art.creature_dusk;
  if (light.level === LEVEL_NIGHT) return art.creature_night;
  return null;
}

// It is alive as the reference draws it (render/fx.mjs wild_pose): it slides to its new tile, the first half in its idle picture (the
// reference's step 0 is the idle) and the second in its step frame when its kind has one, a hopper's drawn 1 px higher, and standing it
// bobs a pixel to its own beat; with less motion asked for it stands still. The pictures are the kind's (its row in the creature art).
function creature_draw(view, art, sc, i, cam, lut) {
  const g = sc.g;
  const pl = game_here(g);
  const pose = wild_pose(sc.fx, g, i, sc.now, sc.motion);
  const row = pl.cr_sp[i] * CREATURE_ROW_N;
  const rows = art.creature_rows;
  const stepping = pose.step === 1 && rows[row + CREATURE_ROW_FRAMES] === 2;
  const bx = pose.x + PAWN_DX;
  const by = pose.y + PAWN_DY + pose.dy - (stepping ? rows[row + CREATURE_ROW_HOP] : 0);
  const flip = pl.cr_face[i] < 0;
  const frame = art.creature_frames[rows[row + CREATURE_ROW_FIRST] + (stepping ? 1 : 0)];
  blit_raw(view, bx - cam.x, by - cam.y, pic_of(frame, CREATURE_SIZE, CREATURE_SIZE, flip), lut);
}

// The extra items drawn among the props: the pawn, the wild Loikas in sight, the bare bushes in sight, the slabs. A slot is a bush's or a
// slab's number in the place's list, or -1 for the pawn, or CREATURE_SLOT - i for creature i. At most the pawn, every creature and one item
// for each of the place's slots.
const FRUIT_SLOT = -2 - CR_MAX;   // the extra list's code for fruit i on the ground is FRUIT_SLOT - i, below every creature's
const TUFT_SLOT = FRUIT_SLOT - FRUIT_PLACE_MAX;   // tuft i is TUFT_SLOT - i, below every fruit's
const EXTRA_MAX = 1 + CR_MAX + FEAT_MAX + FRUIT_PLACE_MAX + PIECE_TUFT_MAX;
const extra = { n: 0, next: 0, sort: new Int16Array(EXTRA_MAX), slot: new Int16Array(EXTRA_MAX), order: new Int16Array(EXTRA_MAX) };

function extra_add(sort, slot) {
  extra.sort[extra.n] = sort;
  extra.slot[extra.n] = slot;
  extra.n += 1;
}

// The bare bushes in sight, then the slabs where they lie now, after the bushes as the page pushes them.
function extra_feats(sc) {
  const lv = sc.lv;
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] === FEAT_BUSH && game_here(sc.g).bare[s] && bush_seen(sc, s)) extra_add(lv.feat_y[s] * TILE + BUSH_SORT, s);
  }
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] !== FEAT_SLAB) continue;
    const x = slab_x_now(game_here(sc.g).slab, s, lv.feat_x[s]);
    const y = slab_y_now(game_here(sc.g).slab, s, lv.feat_y[s]);
    if (find_seen(sc, x + APRON, y + APRON)) extra_add(y * TILE + SLAB_SORT, s);
  }
}

// Is piece `s` one to draw now, of the kind asked (a strike mark with `marks` 1, else a stone or a cup): shown by the place and standing on
// a tile in sight.
function piece_in_sight(sc, s, marks) {
  const k = sc.lv.feat_kind[s];
  if (marks === 1 ? k !== FEAT_MARK : k !== FEAT_STONE && k !== FEAT_CUP) return 0;
  return piece_shown(sc, s) === 1 && find_seen(sc, sc.lv.feat_x[s] + APRON, sc.lv.feat_y[s] + APRON) === 1 ? 1 : 0;
}

// The stones and cups with nothing to take stand among the props (the ones with something to take are drawn over the crowns),
// then the tufts.
function extra_pieces(sc) {
  if (sc.pieces_art === null || sc.pieces_art === undefined) return;
  for (let s = 0; s < sc.lv.feat_n; s++) {
    if (piece_in_sight(sc, s, 0) === 1 && piece_takeable(sc, s) === 0) extra_add(sc.lv.feat_y[s] * TILE + PIECE_STONE_SORT, s);
  }
  const p = game_here(sc.g).piece;
  for (let i = 0; i < p.tuft_n; i++) {
    if (find_seen(sc, p.tuft_x[i] + APRON, p.tuft_y[i] + APRON)) extra_add(p.tuft_y[i] * TILE + PIECE_TUFT_SORT, TUFT_SLOT - i);
  }
}

// The light table of piece `s`'s tile.
function piece_lit(sc, cam, s) {
  return lit(sc, cam, sc.lv.feat_x[s] + APRON, sc.lv.feat_y[s] + APRON, sc.light.art);
}

// The strike marks, ground decals: after the ground and its light, before every sprite.
function marks_draw(view, sc, cam) {
  if (sc.pieces_art === null || sc.pieces_art === undefined) return;
  for (let s = 0; s < sc.lv.feat_n; s++) {
    if (piece_in_sight(sc, s, 1) === 1) mark_draw(view, sc.pieces_art, sc, cam, s, piece_lit(sc, cam, s));
  }
}

// The cups that are full and the stones that hold a storm charge, over the crowns with the bushes that have fruit.
function over_pieces(view, sc, cam) {
  if (sc.pieces_art === null || sc.pieces_art === undefined) return;
  for (let s = 0; s < sc.lv.feat_n; s++) {
    if (piece_in_sight(sc, s, 0) === 1 && piece_takeable(sc, s) === 1) piece_draw(view, sc.pieces_art, sc, cam, s, piece_lit(sc, cam, s));
  }
}

// The fruit lying on the ground, after the slabs: a fruit he put down is drawn under the veil too (lamp permitting), one that fell only on
// a tile that is lifted. Its code is FRUIT_SLOT - its place in the list.
function extra_fruit(sc) {
  const f = game_here(sc.g).fruit;
  for (let i = 0; i < f.n; i++) {
    const sees = f.put[i] === 1 ? put_seen(sc, f.x[i] + APRON, f.y[i] + APRON) : find_seen(sc, f.x[i] + APRON, f.y[i] + APRON);
    if (sees) extra_add(f.y[i] * TILE + FRUIT_GROUND_SORT, FRUIT_SLOT - i);
  }
}

// The list of extras of this frame, in the order of their feet.
function extra_fill(sc) {
  extra.n = 0;
  extra.next = 0;
  extra_add(sc.fx.pl.y - APRON * TILE + PAWN_SORT, -1);   // by his drawn feet while he slides
  // The wild Loikas, between the pawn and the bushes: on equal feet the page draws the bush, then her, then the pawn. Shown under
  // the veil too; at night only within the lamp.
  for (let i = 0; i < game_here(sc.g).cr_n; i++) {
    const here = game_here(sc.g);
    if (creature_seen(sc, here.cr_x[i], here.cr_y[i])) extra_add(here.cr_y[i] * TILE + CREATURE_SORT, CREATURE_SLOT - i);
  }
  extra_feats(sc);
  extra_pieces(sc);
  extra_fruit(sc);
  for (let i = 0; i < extra.n; i++) extra.order[i] = i;
  order_sort(extra.order, extra.n, extra.sort, 1);   // equal feet: the bush before the pawn, as the page pushes them
}

function extra_draw(view, art, cam, sc, slot) {
  const lv = sc.lv;
  if (slot === -1) pawn_draw(view, art, sc, cam, sc.light.pawn, light_hero(sc.light, art.palette), fx_bump_dx(sc.fx, sc.now));
  else if (slot <= TUFT_SLOT) tuft_draw(view, sc.pieces_art, sc, cam, TUFT_SLOT - slot);
  else if (slot <= FRUIT_SLOT) fruit_draw(view, art, cam, sc, FRUIT_SLOT - slot);
  else if (slot <= CREATURE_SLOT) creature_draw(view, art, sc, CREATURE_SLOT - slot, cam, creature_lut(art, sc.light));
  else if (lv.feat_kind[slot] === FEAT_SLAB) slab_here_draw(view, cam, sc, slot);
  else if (lv.feat_kind[slot] === FEAT_STONE || lv.feat_kind[slot] === FEAT_CUP)
    piece_draw(view, sc.pieces_art, sc, cam, slot, piece_lit(sc, cam, slot));
  else bush_draw(view, art, lv, sc.g, slot, cam, lit(sc, cam, lv.feat_x[slot] + APRON, lv.feat_y[slot] + APRON, sc.light.art));
}

// Fruit i of the ground, with the fruit picture the game already has, through the find's light (the pods'): 10 px right and 14 px below
// its tile's corner.
function fruit_draw(view, art, cam, sc, i) {
  const f = game_here(sc.g).fruit;
  const x = (f.x[i] + APRON) * TILE + FRUIT_GROUND_DX;
  const y = (f.y[i] + APRON) * TILE + FRUIT_GROUND_DY;
  blit_raw(
    view, x - cam.x, y - cam.y, pic_of(art.fruit, FRUIT_W, FRUIT_H, false), lit(sc, cam, f.x[i] + APRON, f.y[i] + APRON, sc.light.art)
  );
}

// Slab `slot` of the place's list, where it lies now.
function slab_here_draw(view, cam, sc, slot) {
  const x = slab_x_now(game_here(sc.g).slab, slot, sc.lv.feat_x[slot]);
  const y = slab_y_now(game_here(sc.g).slab, slot, sc.lv.feat_y[slot]);
  slab_draw(view, sc.hold_art, cam, x, y, lit(sc, cam, x + APRON, y + APRON, sc.light.prop));
}

// Draws the extras whose feet are at or above limit that are not yet drawn.
function extra_flush(view, art, cam, sc, limit) {
  while (extra.next < extra.n && extra.sort[extra.order[extra.next]] <= limit) {
    extra_draw(view, art, cam, sc, extra.slot[extra.order[extra.next]]);
    extra.next += 1;
  }
}

// Prop k of the list, when its tile is in sight. A tree's trunk and its crown are one object, one light.
function prop_draw(view, w, set, cam, sc, k) {
  if (!tile_seen(sc, Math.floor(w.prop_x[k] / TILE), Math.floor(w.prop_y[k] / TILE))) return;
  const base = set.sprite_crown[w.prop_kind[k]] !== SPRITE_NO_CROWN ? sc.light.trunk : sc.light.prop;
  const lut = lit(sc, cam, Math.floor(w.prop_x[k] / TILE), Math.floor(w.prop_y[k] / TILE), base);
  set_sprite_blit(view, set, w.prop_kind[k], w.prop_x[k], w.prop_y[k], cam, null, lut);
}

// The props, the bare bushes and the pawn in the order of their feet. Extra items (the pawn, each bare bush in sight) draw before a prop
// whose foot is at or below theirs.
function sprites_draw(view, w, set, art, cam, sc) {
  extra_fill(sc);
  for (let n = 0; n < w.prop_n; n++) {
    const k = w.prop_order[n];
    extra_flush(view, art, cam, sc, w.prop_sort[k]);
    prop_draw(view, w, set, cam, sc, k);
  }
  extra_flush(view, art, cam, sc, 1 << 30);
}

const cut = cut_new();   // the dither disc round the pawn, set for each frame

// The crowns over everything, dithered away in the disc round the pawn.
function crowns_draw(view, w, set, cam, sc) {
  for (let i = 0; i < w.crown_n; i++) {
    // the crowns, seen in the dark too: the reference tests the veil alone
    if (veil_hidden(sc.veil, Math.floor(w.crown_x[i] / TILE), Math.floor(w.crown_y[i] / TILE))) continue;
    set_sprite_blit(
      view, set, w.crown_kind[i], w.crown_x[i], w.crown_y[i], cam, cut,
      lit(sc, cam, Math.floor(w.crown_x[i] / TILE), Math.floor(w.crown_y[i] / TILE), sc.light.crown)
    );
  }
}

// What lies over the crowns: the bushes with fruit, the pods, then the marks round the faced bush and the tile the check button acts on.
function over_draw(view, art, cam, sc) {
  const lv = sc.lv;
  const g = sc.g;
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] === FEAT_BUSH && !game_here(g).bare[s] && bush_seen(sc, s)) bush_draw(view, art, lv, g, s, cam, sc.light.art);
  }
  over_pieces(view, sc, cam);
  // the pods lie over the crowns, after the bushes with fruit, as the page draws them
  for (let i = 0; i < game_here(g).pod.n; i++) {
    if (game_here(g).pod.hid[i] === 0 && find_seen(sc, game_here(g).pod.x[i] + APRON, game_here(g).pod.y[i] + APRON))
      pod_draw(view, sc.hold_art, g, i, cam, lit(sc, cam, game_here(g).pod.x[i] + APRON, game_here(g).pod.y[i] + APRON, sc.light.art));
  }
  if (sc.st.front >= 0) brackets_draw(view, cam, lv.feat_x[sc.st.front], lv.feat_y[sc.st.front]);
  // a slab, a pod or a slab's leftovers the check button acts on
  if (sc.st.mark_x >= 0) brackets_draw(view, cam, sc.st.mark_x, sc.st.mark_y);
}

// A place next door in the edge peek, its picture lying at (tx, ty) tiles from the explorer's place's picture, seen by the camera cam of
// its own picture: the ground, the place's veil mask read there, the lamp, and its props and crowns on the tiles that are lifted. No bush,
// creature or mark is drawn (the reference's window draws the ground and the props of a neighbour alone).
export function neighbour_draw(view, w, set, cam, sc, tx, ty, lv) {
  const L = sc.light;
  ground_draw(view, w.place, lv, set, cam.x, cam.y);
  veil_apply(view, cam.x, cam.y, w.pic_w, w.pic_h, sc.veil, L.ground, L.veil, L.dots, tx, ty);
  light_lamp(view, L, cam.x, cam.y, (sc.g.x + APRON) * TILE + (TILE >> 1) - tx * TILE, (sc.g.y + APRON) * TILE + (TILE >> 1) - ty * TILE);
  for (let n = 0; n < w.prop_n; n++) {
    const k = w.prop_order[n];
    if (!tile_seen(sc, Math.floor(w.prop_x[k] / TILE) + tx, Math.floor(w.prop_y[k] / TILE) + ty)) continue;
    set_sprite_blit(
      view, set, w.prop_kind[k], w.prop_x[k], w.prop_y[k], cam, null,
      set.sprite_crown[w.prop_kind[k]] !== SPRITE_NO_CROWN ? L.trunk : L.prop
    );
  }
  for (let i = 0; i < w.crown_n; i++) {
    if (veil_hidden(sc.veil, Math.floor(w.crown_x[i] / TILE) + tx, Math.floor(w.crown_y[i] / TILE) + ty)) continue;
    set_sprite_blit(view, set, w.crown_kind[i], w.crown_x[i], w.crown_y[i], cam, null, L.crown);
  }
}

// Draws the whole view. sc = { g, lv, st, veil }: the game record and the level (read only), the status record (the faced bush) and
// the veil's mask.
export function world_draw(view, w, set, art, cam, sc) {
  const L = sc.light;
  cut.cx = sc.fx.pl.x + (TILE >> 1);
  cut.cy = sc.fx.pl.y + (TILE >> 1);
  cut.ox = cam.x;
  cut.oy = cam.y;
  const wl = weather_light(sc);
  ground_draw(view, w.place, sc.lv, set, cam.x, cam.y);
  if (wl.overcast !== 0)
    veil_apply(
      view, cam.x, cam.y, w.pic_w, w.pic_h, sc.veil, wl.storm, wl.veil_storm, 1, 0, 0, wl.band !== 0 || wl.fog_on !== 0 ? wl : null
    );
  else
    veil_apply(view, cam.x, cam.y, w.pic_w, w.pic_h, sc.veil, L.ground, L.veil, L.dots, 0, 0, wl.band !== 0 || wl.fog_on !== 0 ? wl : null);
  light_lamp(view, L, cam.x, cam.y, cut.cx, cut.cy);
  marks_draw(view, sc, cam);
  sprites_draw(view, w, set, art, cam, sc);
  crowns_draw(view, w, set, cam, sc);
  over_draw(view, art, cam, sc);
  strike_outlines_draw(view, sc.g.strike, sc.g.cell, cam, strike_outline_colour(sc.now, sc.motion));
  weather_over(view, sc, cam);
}

// The weather's record for this frame: made when the scene first needs it, set from the game and the clock's level.
function weather_light(sc) {
  if (sc.wl === undefined) sc.wl = wl_new(sc.light.tables);
  wl_set(sc.wl, sc.g, sc.light.level);
  return sc.wl;
}

// Over everything, in screen space: the rain, then the fog's puffs, as the page draws them last.
function weather_over(view, sc, cam) {
  if (sc.wart === undefined || sc.wart === null) return;
  if (sc.wl.rain !== 0) rain_draw(view, sc.wart, sc.now, sc.motion);
  if (sc.wl.puffs !== 0) puffs_draw(view, sc.wart, sc.wl, cut.cx - cam.x, cut.cy - cam.y, sc.now, sc.motion);
}
