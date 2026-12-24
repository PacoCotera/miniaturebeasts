// The reeds at the water, placed once when a place is opened (on the world's own copy of the props: the place and the save are not
// touched). A thing to take or to read is never behind a reed: where the picture of a reed that is drawn after such a thing would cover
// its cell, the reed is drawn moved along its own row, left or right, by the fewest pixels that clear every such thing, at most one tile,
// and only onto the same kind of ground (shore on shore, water on water); where neither side is clear it is not drawn. Also here:
// what comes to lie there later (a print, a dropped fruit) is drawn over the reeds (reed_sort_over, reed_touches), and an animal or the
// pawn whose head a reed would cover is drawn after it (head_sort).
import { TILE, APRON, FEAT_MAX, FRUIT_GROUND_SORT, PAWN_SIZE, T_WATER, T_DEEP, T_WADE } from '../data/walk.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK, PIECE_TUFT_MAX } from '../data/pieces.mjs';
import { PIECE_STONE_SORT, PIECE_TUFT_SORT } from '../data/look.mjs';
import { FRUIT_PLACE_MAX } from '../data/hold.mjs';
import { CASSETTE_MAX, CASSETTE_GROUND } from '../data/cassette.mjs';
import { game_here } from '../state/game.mjs';
import { order_sort } from './order.mjs';

const THING_MAX = FEAT_MAX + FRUIT_PLACE_MAX + PIECE_TUFT_MAX + CASSETTE_MAX;
export const NO_REED = -(1 << 30);   // a cell no reed touches; also the sort of what is drawn before every sprite (a strike mark)
const UP = 17;                       // the second point of a reed's ground, this many pixels above its foot
const OTHER = 2;                     // the ground class of a point off the grid
const HEAD_H = PAWN_SIZE >> 1;       // the top half of a 32 px picture is the head

// The things to take or read of the place: the cell (a grid tile) and the sort among the props each is drawn at.
const thing_col = new Int16Array(THING_MAX), thing_row = new Int16Array(THING_MAX), thing_sort = new Int32Array(THING_MAX);
const thing_n = new Int32Array(1);   // how many are listed
const box = new Int32Array(4);   // the cell being tested, in picture pixels: left, top, right, bottom
const cursor = new Int32Array(1);   // where sprite_in_box reads the sprite atlas

function thing_add(col, row, sort) {
  thing_col[thing_n[0]] = col;
  thing_row[thing_n[0]] = row;
  thing_sort[thing_n[0]] = sort;
  thing_n[0] += 1;
}

// The place's stones, cups and strike marks, then the tufts, the fruit on the ground and the cassettes, as the world draws them.
function things_fill(lv, game) {
  const here = game_here(game), cassettes = game.cassette;
  thing_n[0] = 0;
  for (let i = 0; i < lv.feat_n; i++) {
    const kind = lv.feat_kind[i], row = lv.feat_y[i];
    if (kind === FEAT_STONE || kind === FEAT_CUP) thing_add(lv.feat_x[i], row, row * TILE + PIECE_STONE_SORT);
    else if (kind === FEAT_MARK) thing_add(lv.feat_x[i], row, NO_REED);
  }
  const tufts = here.piece, fruit = here.fruit;
  for (let i = 0; i < tufts.tuft_n; i++) thing_add(tufts.tuft_x[i], tufts.tuft_y[i], tufts.tuft_y[i] * TILE + PIECE_TUFT_SORT);
  for (let i = 0; i < fruit.count; i++) thing_add(fruit.x[i], fruit.y[i], fruit.y[i] * TILE + FRUIT_GROUND_SORT);
  for (let i = 0; i < cassettes.count; i++) {
    if (cassettes.state[i] === CASSETTE_GROUND && cassettes.cell[i] === game.cell)
      thing_add(cassettes.x[i], cassettes.y[i], cassettes.y[i] * TILE + PIECE_TUFT_SORT);
  }
}

// Does the sprite row at `cursor` (records: skip, run, run numbers; ended by 0, 0) lie over columns box[0] .. box[2], its left at `left`?
// Leaves the cursor after the row.
function row_in_box(rle, left) {
  let cx = left, hit = 0;
  for (;;) {
    const skip = rle[cursor[0]++], run = rle[cursor[0]++];
    if (skip === 0 && run === 0) return hit;
    cx += skip;
    if (cx < box[2] && cx + run > box[0]) hit = 1;
    cursor[0] += run;
    cx += run;
  }
}

// Does any pixel of sprite `kind` drawn with its top left at (left, top) lie inside `box`?
function sprite_in_box(set, kind, left, top) {
  const first = Math.max(0, box[1] - top), last = Math.min(set.sprite_h[kind], box[3] - top);
  if (left >= box[2] || left + set.sprite_w[kind] <= box[0] || first >= last) return 0;
  cursor[0] = set.sprite_at[kind];
  for (let row = 0; row < last; row++) if (row_in_box(set.sprite_atlas, left) === 1 && row >= first) return 1;
  return 0;
}

// Would reed k of the world, standing with its foot at `foot`, be drawn over a thing and cover a pixel of its cell?
function reed_covers(world, set, k, foot) {
  const kind = world.prop_kind[k];
  const left = foot - set.sprite_ax[kind], top = world.prop_y[k] - set.sprite_ay[kind];
  for (let at = 0; at < thing_n[0]; at++) {
    if (world.prop_sort[k] < thing_sort[at]) continue;
    box[0] = (thing_col[at] + APRON) * TILE;
    box[1] = (thing_row[at] + APRON) * TILE;
    box[2] = box[0] + TILE;
    box[3] = box[1] + TILE;
    if (sprite_in_box(set, kind, left, top) === 1) return 1;
  }
  return 0;
}

function is_wet(grid, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= grid.width || ty >= grid.height) return 0;
  const tile = grid.tiles[ty * grid.width + tx];
  return tile === T_WATER || tile === T_DEEP || tile === T_WADE ? 1 : 0;
}

// The ground class of a picture point: 0 land, 1 water, OTHER off the grid.
function ground_at(grid, x, y) {
  const tx = Math.floor(x / TILE) - APRON, ty = Math.floor(y / TILE) - APRON;
  return tx < 0 || ty < 0 || tx >= grid.width || ty >= grid.height ? OTHER : is_wet(grid, tx, ty);
}

// The kind of ground a reed stands on, one number: the class at its foot and a little above it, and whether water lies beside its tile.
function ground_kind(grid, x, y) {
  const tx = Math.floor(x / TILE) - APRON, ty = Math.floor(y / TILE) - APRON;
  const beside = is_wet(grid, tx - 1, ty) | is_wet(grid, tx + 1, ty) | is_wet(grid, tx, ty - 1) | is_wet(grid, tx, ty + 1);
  return ground_at(grid, x, y) + 3 * ground_at(grid, x, y - UP) + 9 * beside;
}

// The nearest foot (by pixels along the row, at most a tile) on the same kind of ground that clears every thing, or -1.
function clear_foot(world, set, grid, k) {
  const was = ground_kind(grid, world.prop_x[k], world.prop_y[k]);
  for (let step = 1; step <= TILE; step++) {
    for (let side = -1; side <= 1; side += 2) {
      const foot = world.prop_x[k] + side * step;
      if (ground_kind(grid, foot, world.prop_y[k]) === was && reed_covers(world, set, k, foot) === 0) return foot;
    }
  }
  return -1;
}

// Leaves out the props marked dropped (kind -1) and puts the rest in order again.
function props_pack(world) {
  let kept = 0;
  for (let i = 0; i < world.prop_n; i++) {
    if (world.prop_kind[i] < 0) continue;
    world.prop_kind[kept] = world.prop_kind[i];
    world.prop_x[kept] = world.prop_x[i];
    world.prop_y[kept] = world.prop_y[i];
    world.prop_sort[kept] = world.prop_sort[i];
    kept += 1;
  }
  world.prop_n = kept;
  for (let i = 0; i < kept; i++) world.prop_order[i] = i;
  order_sort(world.prop_order, kept, world.prop_sort, 0);
}

// Called when the place in play is opened, after world_fill: lv is its level, game the game record, fam the family number of the reeds.
export function reeds_place(world, set, lv, game, fam) {
  things_fill(lv, game);
  let dropped = 0;
  for (let k = 0; k < world.prop_n; k++) {
    if (set.sprite_fam[world.prop_kind[k]] !== fam || reed_covers(world, set, k, world.prop_x[k]) === 0) continue;
    const foot = clear_foot(world, set, lv.grid, k);
    if (foot >= 0) world.prop_x[k] = foot;
    else {
      world.prop_kind[k] = -1;
      dropped = 1;
    }
  }
  if (dropped === 1) props_pack(world);
  world.reed_fam = fam;
}

// The latest sort among the reeds whose picture's box touches the grid tile (tx, ty), or NO_REED.
function reed_latest(world, set, tx, ty) {
  const left = (tx + APRON) * TILE, top = (ty + APRON) * TILE;
  let latest = NO_REED;
  for (let k = 0; k < world.prop_n; k++) {
    const kind = world.prop_kind[k];
    if (set.sprite_fam[kind] !== world.reed_fam || world.prop_sort[k] < latest) continue;
    const reed_left = world.prop_x[k] - set.sprite_ax[kind], reed_top = world.prop_y[k] - set.sprite_ay[kind];
    if (reed_left < left + TILE && reed_left + set.sprite_w[kind] > left && reed_top < top + TILE && reed_top + set.sprite_h[kind] > top)
      latest = world.prop_sort[k];
  }
  return latest;
}

// The sort of a thing on the grid tile (tx, ty) with sort `sort`: after the reeds drawn after it, where one touches its tile.
export function reed_sort_over(world, set, tx, ty, sort) {
  const latest = reed_latest(world, set, tx, ty);
  return latest >= sort ? latest + 1 : sort;
}

// Whether a reed's picture touches the grid tile (tx, ty).
export function reed_touches(world, set, tx, ty) {
  return reed_latest(world, set, tx, ty) > NO_REED ? 1 : 0;
}

// Does the 32 px picture with its top left at (left, top) lie over the grid tile (tx, ty)?
export function picture_on(left, top, tx, ty) {
  const x = (tx + APRON) * TILE, y = (ty + APRON) * TILE;
  return left < x + TILE && left + PAWN_SIZE > x && top < y + TILE && top + PAWN_SIZE > y ? 1 : 0;
}

// The sort of the pawn or an animal whose 32 px picture has its top left at (left, top) and whose feet sort `sort`: a reed drawn after
// her whose picture would cover her head (the top half) is drawn before her, so her sort is the reed's and one more; else it stays.
export function head_sort(world, set, left, top, sort) {
  let out = sort;
  for (let k = 0; k < world.prop_n; k++) {
    const kind = world.prop_kind[k];
    if (set.sprite_fam[kind] !== world.reed_fam || world.prop_sort[k] < out) continue;
    const reed_left = world.prop_x[k] - set.sprite_ax[kind], reed_top = world.prop_y[k] - set.sprite_ay[kind];
    const across = reed_left < left + PAWN_SIZE && reed_left + set.sprite_w[kind] > left;
    if (across && reed_top < top + HEAD_H && reed_top + set.sprite_h[kind] > top) out = world.prop_sort[k] + 1;
  }
  return out;
}

const OVER_ROWS = 6;   // how many of a reed picture's lowest rows are drawn over them
const OVER_DOWN = 9;   // and how far lower than they stand in the picture: its stems' bases stand above their feet

// While she hides him: the lowest rows of the reeds that stand on his tile and on hers, the game's own pixels lowered onto their feet,
// drawn over them. draw(port, world, set, sc, k) draws reed k from the row and the pixels lower that `lowest` holds.
export const lowest = { first: 0, down: 0 };
export function reeds_over(port, world, set, sc, draw) {
  const game = sc.game, here = game_here(game), tiles = [game.x, game.y, here.pt_x, here.pt_y];
  for (let at = 0; at < tiles.length; at += 2) {
    for (let k = 0; k < world.prop_n; k++) {
      const kind = world.prop_kind[k];
      const x = Math.floor(world.prop_x[k] / TILE) - APRON, y = Math.floor(world.prop_y[k] / TILE) - APRON;
      if (set.sprite_fam[kind] !== world.reed_fam || x !== tiles[at] || y !== tiles[at + 1]) continue;
      lowest.first = set.sprite_h[kind] - OVER_ROWS;
      lowest.down = OVER_DOWN;
      draw(port, world, set, sc, k);
    }
  }
  lowest.first = 0;
  lowest.down = 0;
}
