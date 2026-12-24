// What a place is drawn from (render/world.mjs draws it): the record, and its props and crowns as lists, made when he comes into the place.
import { TILE, APRON, PROP_MAX, CROWN_MAX, PROP_FRONT } from '../data/walk.mjs';
import { PLACE_W, PLACE_H } from '../data/place-file.mjs';
import { SPRITE_NO_CROWN } from '../data/tileset.mjs';
import { order_sort, prop_sort_get } from './order.mjs';

// Whether the point (x, y) in picture pixels lies on the place's picture (its grid and the apron round it).
function pixel_inside(place, x, y) {
  const cx = Math.floor(x / TILE);
  const cy = Math.floor(y / TILE);
  return cx >= 0 && cy >= 0 && cx < place.width + 2 * place.apron && cy < place.height + 2 * place.apron;
}

// The record one place is drawn from, empty: the game holds one, whichever place he is in (world_fill).
export function world_new() {
  return {
    place: null, pic_w: 0, pic_h: 0, dark: null,
    prop_n: 0, prop_kind: new Int32Array(PROP_MAX), prop_x: new Int32Array(PROP_MAX), prop_y: new Int32Array(PROP_MAX),
    prop_sort: new Int32Array(PROP_MAX), prop_order: new Int32Array(PROP_MAX),
    reed_n: 0, reed_k: new Int32Array(PROP_MAX), reed_cell: new Uint8Array((PLACE_W + 2 * APRON) * (PLACE_H + 2 * APRON)),   // render/reeds-clear.mjs
    crown_n: 0, crown_kind: new Int32Array(CROWN_MAX), crown_x: new Int32Array(CROWN_MAX), crown_y: new Int32Array(CROWN_MAX),
  };
}

// The place's props that stand on its grid, in the order of their feet's y (prop_sort_get), then the place's own order.
function props_fill(world, place, set) {
  world.prop_n = 0;
  for (let i = 0; i < place.prop_n; i++) {
    if (!pixel_inside(place, place.prop_x[i], place.prop_y[i]) || world.prop_n >= PROP_MAX) continue;
    world.prop_kind[world.prop_n] = place.prop_kind[i];
    world.prop_x[world.prop_n] = place.prop_x[i];
    world.prop_y[world.prop_n] = place.prop_y[i];
    world.prop_sort[world.prop_n] = prop_sort_get(place, set, i, PROP_FRONT);
    world.prop_n += 1;
  }
  for (let i = 0; i < world.prop_n; i++) world.prop_order[i] = i;
  order_sort(world.prop_order, world.prop_n, world.prop_sort, 0);
}

// One crown of sprite `kind` at (x, y) of the picture, while the list has room.
function crown_add(world, kind, x, y) {
  if (world.crown_n >= CROWN_MAX) return;
  world.crown_kind[world.crown_n] = kind;
  world.crown_x[world.crown_n] = x;
  world.crown_y[world.crown_n] = y;
  world.crown_n += 1;
}

// The crowns: each prop's own (the sprite table names it), then the place's free ones.
function crowns_fill(world, place, set) {
  world.crown_n = 0;
  for (let i = 0; i < place.prop_n; i++) {
    const crown = set.sprite_crown[place.prop_kind[i]];
    const x = place.prop_x[i];
    const y = place.prop_y[i];
    if (crown !== SPRITE_NO_CROWN && pixel_inside(place, x, y)) crown_add(world, crown, x, y);
  }
  for (let i = 0; i < place.crown_n; i++) {
    if (pixel_inside(place, place.crown_x[i], place.crown_y[i])) crown_add(world, place.crown_kind[i], place.crown_x[i], place.crown_y[i]);
  }
}

// What a place is drawn from, made when he comes into it: the place itself (its ground is drawn from its tiles at each frame), its "dark"
// light table, and its props and crowns as lists (a kind of the tile set's sprite table, a place on the picture).
export function world_fill(world, place, set) {
  world.place = place;
  world.pic_w = (place.width + 2 * place.apron) * TILE;
  world.pic_h = (place.height + 2 * place.apron) * TILE;
  world.dark = set.dark;
  world.reed_n = 0;
  world.reed_cell.fill(0);
  props_fill(world, place, set);
  crowns_fill(world, place, set);
}
