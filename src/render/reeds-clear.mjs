// The reeds at the water, placed once when a place is opened (on the world's own copy of the props: the place and the save are not
// touched). A thing to take or to read is never behind a reed: where the picture of a reed that is drawn after such a thing would cover
// its cell, the reed is drawn moved along its own row, left or right, by the fewest pixels that clear every such thing, at most one tile,
// and only onto the same kind of ground (shore on shore, water on water); where neither side is clear it is not drawn. Also made here:
// the list of the reeds (the head rule of render/world.mjs reads it) and the cells a reed's picture touches (what comes to lie there
// later, a print or a dropped fruit, is drawn over the reeds).
import { TILE, APRON, FEAT_MAX, FRUIT_GROUND_SORT, T_WATER, T_DEEP, T_WADE } from '../data/walk.mjs';
import { FAM_REEDS } from '../data/creatures.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK, PIECE_TUFT_MAX } from '../data/pieces.mjs';
import { PIECE_STONE_SORT, PIECE_TUFT_SORT } from '../data/look.mjs';
import { FRUIT_PLACE_MAX } from '../data/hold.mjs';
import { CASSETTE_MAX, CASSETTE_GROUND } from '../data/cassette.mjs';
import { game_here } from '../state/game.mjs';
import { order_sort } from './order.mjs';

const THING_MAX = FEAT_MAX + FRUIT_PLACE_MAX + PIECE_TUFT_MAX + CASSETTE_MAX;
const FIRST = -(1 << 30);   // the sort of what is drawn before every sprite (a strike mark)
const UP = 17;              // the second point of a reed's ground, this many pixels above its foot
const OTHER = 2;            // the ground class of a point off the grid

// The things to take or read of the place: the cell (grid tile) and the sort among the props each is drawn at.
const thing = { n: 0, x: new Int16Array(THING_MAX), y: new Int16Array(THING_MAX), sort: new Int32Array(THING_MAX) };
const box = new Int32Array(4);   // the cell being tested, in picture pixels: left, top, right, bottom

function thing_add(x, y, sort) {
  thing.x[thing.n] = x;
  thing.y[thing.n] = y;
  thing.sort[thing.n] = sort;
  thing.n += 1;
}

// The place's stones, cups and strike marks, then the tufts, the fruit on the ground and the cassettes, as the world draws them.
function things_fill(lv, game) {
  thing.n = 0;
  for (let i = 0; i < lv.feat_n; i++) {
    const kind = lv.feat_kind[i];
    if (kind === FEAT_STONE || kind === FEAT_CUP) thing_add(lv.feat_x[i], lv.feat_y[i], lv.feat_y[i] * TILE + PIECE_STONE_SORT);
    else if (kind === FEAT_MARK) thing_add(lv.feat_x[i], lv.feat_y[i], FIRST);
  }
  const here = game_here(game);
  for (let i = 0; i < here.piece.tuft_n; i++) thing_add(here.piece.tuft_x[i], here.piece.tuft_y[i], here.piece.tuft_y[i] * TILE + PIECE_TUFT_SORT);
  for (let i = 0; i < here.fruit.count; i++) thing_add(here.fruit.x[i], here.fruit.y[i], here.fruit.y[i] * TILE + FRUIT_GROUND_SORT);
  const cassettes = game.cassette;
  for (let i = 0; i < cassettes.count; i++) {
    if (cassettes.state[i] === CASSETTE_GROUND && cassettes.cell[i] === game.cell) thing_add(cassettes.x[i], cassettes.y[i], cassettes.y[i] * TILE + PIECE_TUFT_SORT);
  }
}

// Does any pixel of sprite `kind` drawn with its top left at (left, top) lie inside `box`?
function sprite_in_box(set, kind, left, top) {
  const last = Math.min(set.sprite_h[kind], box[3] - top);
  if (left >= box[2] || left + set.sprite_w[kind] <= box[0] || last <= 0) return 0;
  const rle = set.sprite_atlas;
  let at = set.sprite_at[kind];
  for (let row = 0; row < last; row++) {
    let cx = left;
    for (;;) {
      const skip = rle[at++];
      const run = rle[at++];
      if (skip === 0 && run === 0) break;
      cx += skip;
      if (top + row >= box[1] && cx < box[2] && cx + run > box[0]) return 1;
      at += run;
      cx += run;
    }
  }
  return 0;
}

// Would reed k of the world, standing with its foot at x, be drawn over a thing and cover a pixel of its cell?
function reed_covers(world, set, k, x) {
  const kind = world.prop_kind[k];
  const left = x - set.sprite_ax[kind];
  const top = world.prop_y[k] - set.sprite_ay[kind];
  for (let t = 0; t < thing.n; t++) {
    if (world.prop_sort[k] < thing.sort[t]) continue;
    box[0] = (thing.x[t] + APRON) * TILE;
    box[1] = (thing.y[t] + APRON) * TILE;
    box[2] = box[0] + TILE;
    box[3] = box[1] + TILE;
    if (sprite_in_box(set, kind, left, top) === 1) return 1;
  }
  return 0;
}

function is_wet(grid, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= grid.width || ty >= grid.height) return 0;
  const t = grid.tiles[ty * grid.width + tx];
  return t === T_WATER || t === T_DEEP || t === T_WADE ? 1 : 0;
}

// The ground class of a picture point: 0 land, 1 water, OTHER off the grid.
function ground_at(grid, x, y) {
  const tx = Math.floor(x / TILE) - APRON;
  const ty = Math.floor(y / TILE) - APRON;
  return tx < 0 || ty < 0 || tx >= grid.width || ty >= grid.height ? OTHER : is_wet(grid, tx, ty);
}

// The kind of ground a reed stands on, one number: the class at its foot and a little above it, and whether water lies beside its tile.
function ground_kind(grid, x, y) {
  const tx = Math.floor(x / TILE) - APRON;
  const ty = Math.floor(y / TILE) - APRON;
  const beside = is_wet(grid, tx - 1, ty) | is_wet(grid, tx + 1, ty) | is_wet(grid, tx, ty - 1) | is_wet(grid, tx, ty + 1);
  return ground_at(grid, x, y) + 3 * ground_at(grid, x, y - UP) + 9 * beside;
}

// The nearest foot (by pixels along the row, at most a tile) on the same kind of ground that clears every thing, or -1.
function clear_foot(world, set, grid, k) {
  const was = ground_kind(grid, world.prop_x[k], world.prop_y[k]);
  for (let d = 1; d <= TILE; d++) {
    for (let side = -1; side <= 1; side += 2) {
      const x = world.prop_x[k] + side * d;
      if (ground_kind(grid, x, world.prop_y[k]) === was && reed_covers(world, set, k, x) === 0) return x;
    }
  }
  return -1;
}

// Leaves out the props marked dropped (kind -1) and puts the rest in order again.
function props_pack(world) {
  let n = 0;
  for (let i = 0; i < world.prop_n; i++) {
    if (world.prop_kind[i] < 0) continue;
    world.prop_kind[n] = world.prop_kind[i];
    world.prop_x[n] = world.prop_x[i];
    world.prop_y[n] = world.prop_y[i];
    world.prop_sort[n] = world.prop_sort[i];
    n += 1;
  }
  world.prop_n = n;
  for (let i = 0; i < n; i++) world.prop_order[i] = i;
  order_sort(world.prop_order, n, world.prop_sort, 0);
}

// The reeds of the world's props: the list, and the cells of the picture a reed's picture touches.
function reeds_note(world, set) {
  world.reed_n = 0;
  world.reed_cell.fill(0);
  const wide = world.place.width + 2 * world.place.apron;
  for (let k = 0; k < world.prop_n; k++) {
    const kind = world.prop_kind[k];
    if (set.sprite_fam[kind] !== FAM_REEDS) continue;
    world.reed_k[world.reed_n++] = k;
    const left = world.prop_x[k] - set.sprite_ax[kind];
    const top = world.prop_y[k] - set.sprite_ay[kind];
    for (let cy = Math.floor(top / TILE); cy <= Math.floor((top + set.sprite_h[kind] - 1) / TILE); cy++) {
      for (let cx = Math.floor(left / TILE); cx <= Math.floor((left + set.sprite_w[kind] - 1) / TILE); cx++) {
        if (cx >= 0 && cy >= 0 && cx < wide && cy < world.place.height + 2 * world.place.apron) world.reed_cell[cy * wide + cx] = 1;
      }
    }
  }
}

// Called when the place in play is opened, after world_fill: lv is its level, game the game record.
export function reeds_place(world, set, lv, game) {
  things_fill(lv, game);
  let dropped = 0;
  for (let k = 0; k < world.prop_n; k++) {
    if (set.sprite_fam[world.prop_kind[k]] !== FAM_REEDS || reed_covers(world, set, k, world.prop_x[k]) === 0) continue;
    const x = clear_foot(world, set, lv.grid, k);
    if (x >= 0) world.prop_x[k] = x;
    else {
      world.prop_kind[k] = -1;
      dropped = 1;
    }
  }
  if (dropped === 1) props_pack(world);
  reeds_note(world, set);
}
