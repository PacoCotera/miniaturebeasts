// What stands on a tile: the one query. A set piece (a bush), a wild Loika, the explorer, a pod, a slab and what a slab left each answer
// for a tile here, and the rules that ask (a Loika's step, a haunt's stand tile, a pod's free tile, a slab's push, the explorer's step)
// keep the bits they care about. Whether the ground itself is stood on is stand_ground, a free tile beside one is free_around. Reads state/
// and the level record, writes nothing.
import { game_here } from '../state/game.mjs';
import { slab_x_now, slab_y_now, podw_shown_at } from '../state/hold.mjs';
import { fruit_at } from '../state/fruit.mjs';
import { tuft_at } from '../state/pieces.mjs';
import { grid_holds } from '../state/grid.mjs';
import { level_feat_at, level_walks, level_piece_at, level_kind, level_sheltered } from '../state/level.mjs';
import { FEAT_SLAB } from '../data/hold.mjs';
import { sites_no_stand, sites_rim_refuses, sites_walkable, SITE_FIELD } from './sites.mjs';
import { walk_check } from '../state/edge.mjs';
import { DIR_DX, DIR_DY, WHY_OPEN } from '../data/walk.mjs';

export const STAND_PIECE = 1;       // a bush
export const STAND_LOIKA = 2;       // a wild Loika, hiding or not, other than `self`
export const STAND_LOIKA_OUT = 4;   // a wild Loika that is not hiding (the reference's occupant skips a hiding one)
export const STAND_PAWN = 8;        // the explorer
export const STAND_POD = 16;        // a pod lying on the ground
export const STAND_SLAB = 32;       // a slab
export const STAND_LEFT = 64;       // what a slab left on its old tile
export const STAND_FRUIT = 128;     // a fruit lying on the ground (the explorer steps over it; nothing else stands on it)
export const STAND_SET = 256;       // a stone, a dew cup, an unfaded strike mark or the cave's piece (the reference's featAt)
const STAND_TUFT = 512;      // a tuft lying on the ground (after the fruit)

// 1 when a mibi on tile (x, y) is hidden by a picture drawn over her (a crown, or a prop drawn after her; store/creatures.mjs hidden_fill
// reads it from the place's own props when it loads); 0 where the place holds no answer and off the grid.
export function stand_hidden(lv, x, y) {
  return lv.decal_on && grid_holds(lv.grid, x, y) && (lv.decal_on[y * lv.grid.width + x] & 2) !== 0 ? 1 : 0;
}

// Where slab `slot` lies now: its tile in the baked place, or the one it was pushed to.
export function slabs_x(game, lv, slot) {
  return slab_x_now(game_here(game).slab, slot, lv.feat_x[slot]);
}

export function slabs_y(game, lv, slot) {
  return slab_y_now(game_here(game).slab, slot, lv.feat_y[slot]);
}

// The slab lying on tile (x, y) as its place in the list, or -1.
export function slabs_at(game, lv, x, y) {
  for (let feature = 0; feature < lv.feat_n; feature++) {
    if (lv.feat_kind[feature] === FEAT_SLAB && slabs_x(game, lv, feature) === x && slabs_y(game, lv, feature) === y) return feature;
  }
  return -1;
}

// The slab whose old tile this is and that left something on it, or -1.
export function slabs_left_at(game, lv, x, y) {
  for (let feature = 0; feature < lv.feat_n; feature++) {
    const is_slab_here = lv.feat_kind[feature] === FEAT_SLAB && lv.feat_x[feature] === x && lv.feat_y[feature] === y;
    if (is_slab_here && game_here(game).slab.left[feature] > 0) return feature;
  }
  return -1;
}

// The kind of the creature that stands on tile (x, y) and is not hiding, or -1. It stops the explorer's step as it stops another's.
export function stand_out_kind(game, x, y) {
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) if (!pl.cr_hide[i] && pl.cr_x[i] === x && pl.cr_y[i] === y) return pl.cr_sp[i];
  return -1;
}

// Does a wild creature (of any kind: the list holds the herds too) stand on tile (x, y), not hiding?
export function stand_loika_out(game, x, y) {
  return stand_out_kind(game, x, y) >= 0 ? 1 : 0;
}

function loika_mask(game, x, y, self) {
  const pl = game_here(game);
  let mask = 0;
  for (let i = 0; i < pl.cr_n; i++) {
    if (i === self || pl.cr_x[i] !== x || pl.cr_y[i] !== y) continue;
    mask |= pl.cr_hide[i] ? STAND_LOIKA : STAND_LOIKA | STAND_LOIKA_OUT;
  }
  return mask;
}

// The bits of what stands on tile (x, y): STAND_* or'd. `self` is the Loika that asks (her own place in the list
// does not count), -1 for none.
export function stand_on(game, lv, x, y, self) {
  let mask = loika_mask(game, x, y, self);
  if (level_feat_at(lv, x, y) >= 0) mask |= STAND_PIECE;
  if (level_piece_at(lv, x, y, 1) >= 0) mask |= STAND_SET;   // after a creature and the bushes, before a pod (the reference's occupant)
  if (game.x === x && game.y === y) mask |= STAND_PAWN;
  if (podw_shown_at(game_here(game).pod, x, y) >= 0) mask |= STAND_POD;
  if (slabs_at(game, lv, x, y) >= 0) mask |= STAND_SLAB;
  if (slabs_left_at(game, lv, x, y) >= 0) mask |= STAND_LEFT;
  if (fruit_at(game_here(game).fruit, x, y) >= 0) mask |= STAND_FRUIT;
  if (tuft_at(game_here(game).piece, x, y) >= 0) mask |= STAND_TUFT;
  return mask;
}

// A haunt's stand tile (the callback haunts_stand asks, `ctx` is { game, lv, self }): ground a creature is let on (the place's reach, the
// inside of its ring) and nothing on it that stops her, the creature `self` apart.
export function stand_haunt_free(ctx, x, y) {
  const grid = ctx.lv.grid;
  if (x < 1 || y < 1 || x >= grid.width - 1 || y >= grid.height - 1) return 0;
  if (!grid.reach[y * grid.width + x] || !stand_ground(ctx.lv, x, y)) return 0;
  return stand_on(ctx.game, ctx.lv, x, y, ctx.self) & (STAND_PIECE | STAND_LOIKA | STAND_PAWN | STAND_FRUIT) ? 0 : 1;
}

// Is tile (x, y) under cover (a cave, or under rock): the walls she must stay in the lee of.
export function stand_sheltered(lv, x, y) {
  return level_sheltered(lv, y * lv.grid.width + x);
}

// Ground a creature or a pod may be on: on the grid, not blocked, not a kind nobody stands on (a step, a stair, an
// apron, a wade, scree, a bank).
export function stand_ground(lv, x, y) {
  const grid = lv.grid;
  if (!grid_holds(grid, x, y)) return 0;
  return level_walks(lv, y * grid.width + x) && !sites_no_stand(level_kind(lv, y * grid.width + x)) ? 1 : 0;
}

// Can a wild creature or her partner (`self`: its place in the creature list, -1 for the partner) stand on tile (x, y): ground to stand on,
// no bush, stone, dew cup, strike mark or cave piece, no creature, not the pawn's tile, no fruit.
export function stand_wild(game, lv, self, x, y) {
  if (stand_ground(lv, x, y) === 0) return 0;
  return stand_on(game, lv, x, y, self) & (STAND_PIECE | STAND_SET | STAND_LOIKA | STAND_PAWN | STAND_FRUIT) ? 0 : 1;
}

const NEXT_DX = [0, 1, -1, 0, 1, -1, 1, -1];   // the reference's freeAround order: south, east, west, north, then the corners
const NEXT_DY = [1, 0, 0, -1, 1, 1, -1, -1];

// May a walker on wild feet step from tile `at` (y * 64 + x) to its neighbour (nx, ny): ground to stand on, nothing on it, no rim.
export function stand_step(game, lv, at, nx, ny) {
  return stand_wild(game, lv, -1, nx, ny) === 1 && sites_rim_refuses(lv, at % 64, (at / 64) | 0, nx, ny) === 0 ? 1 : 0;
}

// A free tile beside (x, y) for a second pod, or for a creature coming out of its hole (the reference's freeAround): reachable ground that
// can be stood on, nothing on it, no rim line between. Returns y * 64 + x, or -1.
export function free_around(game, lv, x, y) {
  for (let k = 0; k < 8; k++) {
    const nx = x + NEXT_DX[k];
    const ny = y + NEXT_DY[k];
    if (stand_pod_free(game, lv, y * 64 + x, nx, ny)) return ny * 64 + nx;
  }
  return -1;
}

// May a pod lie on tile (nx, ny) next to tile `at` (y * 64 + x): reachable ground that can be stood on, nothing on it, no rim line
// between. The test of free_around, and of a pod of the Case put down in front of him.
export function stand_pod_free(game, lv, at, nx, ny) {
  const grid = lv.grid;
  if (!stand_ground(lv, nx, ny) || !grid.reach[ny * grid.width + nx]) return false;
  return !stand_on(game, lv, nx, ny, -1) && !sites_rim_refuses(lv, at % 64, (at / 64) | 0, nx, ny);
}

// Is (x, y) plain ground: inside the place's ring, reached from the ways in, ground that is stood on, with no bush, stone or cup on it.
export function stand_bare(lv, x, y) {
  const grid = lv.grid;
  if (x < 1 || y < 1 || x >= grid.width - 1 || y >= grid.height - 1) return 0;
  if (!grid.reach[y * grid.width + x] || !stand_ground(lv, x, y)) return 0;
  return level_feat_at(lv, x, y) < 0 && level_piece_at(lv, x, y, 1) < 0 ? 1 : 0;
}

// Can tile (x, y) be walked on (the level's own answer: a gap's rocks and the like say no).
export function stand_walks(lv, x, y) {
  return level_walks(lv, y * lv.grid.width + x);
}

// Walks the place from (from_x, from_y) as every step he takes is asked (state/edge.mjs walk_check) into SITE_FIELD, the game's walking
// scratch (rules/sites.mjs): the steps it took to each tile walked, -1 for the rest. Sweeps the tiles once per step of the longest way.
function walk_flood(lv, from_x, from_y) {
  const width = lv.grid.width;
  SITE_FIELD.fill(-1);
  SITE_FIELD[from_y * width + from_x] = 0;
  for (let steps = 0, grew = 1; grew === 1; steps++) {
    grew = 0;
    for (let tile = 0; tile < width * lv.grid.height; tile++) {
      if (SITE_FIELD[tile] === steps) grew |= walk_spread(lv, tile, steps + 1);
    }
  }
}

// The tiles one step of the walk leads to from `tile` that it has not been on take `steps`: 1 when there was one.
function walk_spread(lv, tile, steps) {
  const width = lv.grid.width;
  let grew = 0;
  for (let dir = 0; dir < 4; dir++) {
    if (walk_check(lv, tile % width, (tile / width) | 0, dir) !== WHY_OPEN) continue;
    const to = tile + DIR_DY[dir] * width + DIR_DX[dir];
    if (SITE_FIELD[to] >= 0) continue;
    SITE_FIELD[to] = steps;
    grew = 1;
  }
  return grew;
}

// Does a walk from (from_x, from_y) reach a tile beside the tile `tile` (y * 256 + x) of the place `lv`?
export function stand_walk_reaches(lv, from_x, from_y, tile) {
  walk_flood(lv, from_x, from_y);
  for (let dir = 0; dir < 4; dir++) {
    const beside_x = (tile & 255) + DIR_DX[dir];
    const beside_y = (tile >> 8) + DIR_DY[dir];
    if (grid_holds(lv.grid, beside_x, beside_y) && SITE_FIELD[beside_y * lv.grid.width + beside_x] >= 0) return 1;
  }
  return 0;
}
