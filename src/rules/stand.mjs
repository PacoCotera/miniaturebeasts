// What stands on a tile: the one query. A set piece (a bush), a wild Loika, the explorer, a pod, a slab and what a slab left each answer
// for a tile here, and the rules that ask (a Loika's step, a haunt's stand tile, a pod's free tile, a slab's push, the explorer's step)
// keep the bits they care about. Whether the ground itself is stood on is stand_ground, a free tile beside one is free_around. Reads state/
// and the level record, writes nothing but the level's gaps (dig_spots_make, at the end).
import { game_here } from '../state/game.mjs';
import { slab_x_now, slab_y_now, podw_shown_at } from '../state/hold.mjs';
import { fruit_at } from '../state/fruit.mjs';
import { tuft_at } from '../state/pieces.mjs';
import { grid_holds } from '../state/grid.mjs';
import { level_feat_at, level_walks, level_piece_at, level_kind } from '../state/level.mjs';
import { FEAT_SLAB, GROUND_ROCK } from '../data/hold.mjs';
import { ID_MAX } from '../data/night.mjs';
import { HAB_DIG, ROW_DIG, habit_row } from '../data/habit.mjs';
import { PLACE_STONES } from '../data/round.mjs';
import { GAP_MAX, GAP_DRAW_KEY } from '../data/dig-spot.mjs';
import { sites_no_stand, sites_rim_refuses, sites_walkable, stones_site } from './sites.mjs';
import { dice_draw_isii } from './dice.mjs';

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

// Ground a creature or a pod may be on: on the grid, not blocked, not a kind nobody stands on (a step, a stair, an
// apron, a wade, scree, a bank).
export function stand_ground(lv, x, y) {
  const grid = lv.grid;
  if (!grid_holds(grid, x, y)) return 0;
  return level_walks(lv, y * grid.width + x) && !sites_no_stand(level_kind(lv, y * grid.width + x)) ? 1 : 0;
}

const NEXT_DX = [0, 1, -1, 0, 1, -1, 1, -1];   // the reference's freeAround order: south, east, west, north, then the corners
const NEXT_DY = [1, 0, 0, -1, 1, 1, -1, -1];

// A free tile beside (x, y) for a second pod, or for a creature coming out of its hole (the reference's freeAround): reachable ground that
// can be stood on, nothing on it, no rim line between. Returns y * 64 + x, or -1.
export function free_around(game, lv, x, y) {
  const grid = lv.grid;
  for (let k = 0; k < 8; k++) {
    const nx = x + NEXT_DX[k];
    const ny = y + NEXT_DY[k];
    if (!stand_ground(lv, nx, ny) || !grid.reach[ny * grid.width + nx]) continue;
    if (stand_on(game, lv, nx, ny, -1) || sites_rim_refuses(lv, x, y, nx, ny)) continue;
    return ny * 64 + nx;
  }
  return -1;
}

// ---------- a Tuikis's gap among the stones (data/dig-spot.mjs; her dig is rules/glow.mjs dig_start) ----------
// In a place of rock ground, where her stones stand (rules/sites.mjs stones_site), one spot of the ground nearest them, and a tile
// beside it that she faces, where two rocks stand. The spot, the side and the rocks are drawn from the realm's seed, her id and the
// place; nothing is saved. The rocks stand from the moment the place is seen, named or not (she is named at first sight, after the turn), and after her dig; the tile
// they stand on is rock underfoot (the level's gaps: level_walks says no). A gap is made only where the ground is rock, her spot and
// the tile she faces are plain ground inside the place's ring (no bush, no stone or cup), and the tile she faces is no way through
// (a passage of one tile that the rocks would shut).
// The gaps are the level's short list dgap_who (her place in the creature list), dgap_x, dgap_y, dgap_face (state/level.mjs level_dgap_of).
const SPOT_RING = 3;   // the spot is the nearest plain ground to her stones within this many tiles

// Is (x, y) plain ground a gap may use: inside the place's ring, reached from the ways in, ground a creature may be on, with no
// bush, stone or cup on it.
function gap_plain(lv, x, y) {
  const grid = lv.grid;
  if (x < 1 || y < 1 || x >= grid.width - 1 || y >= grid.height - 1) return 0;
  if (!grid.reach[y * grid.width + x] || !stand_ground(lv, x, y)) return 0;
  return level_feat_at(lv, x, y) < 0 && level_piece_at(lv, x, y, 1) < 0 ? 1 : 0;
}

// Her spot: the plain tile nearest her stones (the tile itself, then the rings round it, each from the top left), as its place
// in the grid, or -1 for no tile at all.
function gap_spot(lv, sx, sy) {
  for (let ring = 0; ring <= SPOT_RING; ring++) {
    for (let dy = -ring; dy <= ring; dy++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring || gap_plain(lv, sx + dx, sy + dy) === 0) continue;
        return (sy + dy) * lv.grid.width + sx + dx;
      }
    }
  }
  return -1;
}

// May the rocks stand on the tile beside (x, y) toward `face` (1 east, -1 west): plain ground, and not a passage of one tile (the ground
// above and below it walls, with ground beyond).
function gap_fits(lv, x, y, face) {
  const fx = x + face;
  if (gap_plain(lv, fx, y) === 0) return 0;
  const width = lv.grid.width;
  const shut = level_walks(lv, (y - 1) * width + fx) === 0 && level_walks(lv, (y + 1) * width + fx) === 0;
  return shut && level_walks(lv, y * width + fx + face) === 1 ? 0 : 1;
}

// The side she faces: her own draw's, else the other when that tile does not fit; 0 when neither does.
function gap_side(lv, id, x, y) {
  const first = dice_draw_isii(lv.cw.seed, 'places', id, GAP_DRAW_KEY) % 2 === 0 ? 1 : -1;
  if (gap_fits(lv, x, y, first) === 1) return first;
  return gap_fits(lv, x, y, -first) === 1 ? -first : 0;
}

// Does a gap of an earlier creature of the list have this spot already (a second Tuikis with the same stones has none).
function gap_held(lv, x, y) {
  for (let k = 0; k < lv.dgap_n; k++) if (lv.dgap_x[k] === x && lv.dgap_y[k] === y) return 1;
  return 0;
}

// The gap of creature i into the level when she keeps one: a Tuikis whose stones are in the place (her dig asks that she be named).
function gap_make(game, lv, i) {
  const place = game_here(game);
  const id = place.cr_id[i];
  if (habit_row(place.cr_sp[i], HAB_DIG) !== ROW_DIG || id >= ID_MAX) return;   // a Tuikis
  const stones = stones_site(lv, id, PLACE_STONES, 0);
  const at = stones < 0 ? -1 : gap_spot(lv, lv.cw.sites.x[stones], lv.cw.sites.y[stones]);
  const x = at % lv.grid.width, y = (at / lv.grid.width) | 0;
  if (at < 0 || gap_held(lv, x, y) === 1) return;
  const face = gap_side(lv, id, x, y);
  if (face === 0) return;
  const k = lv.dgap_n;
  lv.dgap_who[k] = i;
  lv.dgap_x[k] = x;
  lv.dgap_y[k] = y;
  lv.dgap_face[k] = face;
  lv.dgap_n = k + 1;
}

// The gaps of the place's Tuikis, made again: the lists and the tiles of the rocks. Called each action and when she arrives. None
// on any ground but rock (a cave and a meadow have none).
export function dig_spots_make(game, lv) {
  lv.dgap_n = 0;
  if (lv.ground !== GROUND_ROCK || !lv.cw) return;
  const place = game_here(game);
  for (let i = 0; i < place.cr_n && lv.dgap_n < GAP_MAX; i++) gap_make(game, lv, i);
}
