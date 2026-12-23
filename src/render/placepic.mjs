// The one drawer of a place's picture, a view-sized piece at a time (the peek's, and the map baker's): the ground apart from the props and
// crowns, each at 48 px a tile as the walk draws them, in the day's clear
// light. The picture a chunk cuts is the place's own, from the grid's corner on: the apron is skipped by the caller (APRON * TILE). A prop
// or crown is drawn whole where the tile under its anchor is lifted, the
// ground whatever is lifted: what the veil hides of the ground is the caller's own mask. No creature, fruit, stone or pod is drawn here:
// those are state. Our own blitter, no LVGL call.
import { VIEW_W, VIEW_H, TILE, APRON } from '../data/walk.mjs';
import { ground_draw } from './ground.mjs';
import { canvas_new, spr_of, blit_rle, port_of } from './blit.mjs';
import { world_new, world_fill } from './world-fill.mjs';
import { scratch_ground, scratch_sprites } from './scratch.mjs';

// The record a place is cut from, made once: the ground and the sprite chunk (the shared scratch pictures, VIEW_W x VIEW_H palette numbers
// each, 0 where nothing is drawn), the place's props and crowns listed, the place being cut (its record, level and tile set) and the
// corner of the chunk being cut.
export function placepic_new() {
  return {
    ground: scratch_ground, sprites: scratch_sprites, things: world_new(),
    place: null, lv: null, set: null, cx: 0, cy: 0,
  };
}

// The place whose chunks are cut next (place: a place record, store/place.mjs, lv: its level, set: the tile set):
// its props and crowns are listed.
export function placepic_begin(pp, place, lv, set) {
  pp.place = place;
  pp.lv = lv;
  pp.set = set;
  world_fill(pp.things, place, set);
}

// One sprite of the tile set on the sprite chunk at the chunk's corner, its anchor on (x, y) of the place's picture;
// no light and no cut disc.
function chunk_sprite(pp, kind, x, y) {
  const set = pp.set;
  const left = x - set.sprite_ax[kind];
  const top = y - set.sprite_ay[kind];
  blit_rle(canvas_new(pp.sprites, VIEW_W, null, null), left - pp.cx, top - pp.cy, spr_of(set, kind));
}

// Is the tile a picture point (x, y) stands on lifted? A point in the apron reads the grid's nearest tile.
function point_lifted(lv, lifted, x, y) {
  const tx = Math.min(lv.grid.width - 1, Math.max(0, Math.floor(x / TILE) - APRON));
  const ty = Math.min(lv.grid.height - 1, Math.max(0, Math.floor(y / TILE) - APRON));
  return lifted(tx, ty);
}

// The props and crowns that stand on a lifted tile, drawn whole on the sprite chunk at the chunk's corner.
function chunk_things(pp, lifted) {
  const things = pp.things;
  pp.sprites.fill(0);
  for (let rank = 0; rank < things.prop_n; rank++) {
    const k = things.prop_order[rank];
    if (point_lifted(pp.lv, lifted, things.prop_x[k], things.prop_y[k]))
      chunk_sprite(pp, things.prop_kind[k], things.prop_x[k], things.prop_y[k]);
  }
  for (let i = 0; i < things.crown_n; i++) {
    if (point_lifted(pp.lv, lifted, things.crown_x[i], things.crown_y[i]))
      chunk_sprite(pp, things.crown_kind[i], things.crown_x[i], things.crown_y[i]);
  }
}

// Cuts the VIEW_W x VIEW_H piece of the place (placepic_begin named it and listed its things) whose corner is (cx, cy) of
// its picture: pp.ground has the ground, pp.sprites the props and crowns that stand where lifted(tx, ty) is 1. bare 1: the
// ground without its decals (see ground_draw).
export function placepic_cut(pp, lifted, cx, cy, bare = 0) {
  pp.cx = cx;
  pp.cy = cy;
  ground_draw(port_of(pp.ground, { x: cx, y: cy }), pp.place, pp.lv, pp.set, bare);
  chunk_things(pp, lifted);
}
