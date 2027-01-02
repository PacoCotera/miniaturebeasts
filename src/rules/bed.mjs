// Her bed (internal issue 202): the tile of the bed a wild Loika keeps in her place, what feeding tells him of it, and where her page and
// the night read it. The bed is one of her four haunts (SLOT_BED, rules/haunts.mjs); a fed Loika's bed goes on her page as the haunt she
// keeps at night (state/her.mjs her_keep_put), the one record the map's bed mark and the night's pod read, so nothing else holds it.
// Writes only through state/.
import { SLOT_BED, SLOT_N, NO_SITE } from '../data/creatures.mjs';
import { HINT_BED, HINT_OF_SITE } from '../data/diet.mjs';
import { DAY_PART_N, PART_NIGHT, PART_FROM } from '../data/day.mjs';
import { WAY_N, WAY_S, WAY_W, WAY_E } from '../data/walk.mjs';
import { cheb } from './cheb.mjs';
import { stand_walk_reaches } from './stand.mjs';
import { her_keep_put, her_keep_place } from '../state/her.mjs';
import { map_way_next } from '../state/map-way.mjs';
import { way_to_cell } from './idle-way.mjs';

// The bed's side of him, as the fed line says it: the way of the longer of the two distances (south or east on a tie, as book_from).
const BED_NORTH = 0;
const BED_SOUTH = 1;
const BED_WEST = 2;
const BED_EAST = 3;

// The tile (y * 256 + x) of the bed of creature `i` of the place `pl` (its level `lv`), or -1 when she has none.
export function bed_tile(lv, pl, i) {
  const site = pl.cr_hs[i * SLOT_N + SLOT_BED];
  return site === NO_SITE || !lv.cw ? -1 : lv.cw.sites.y[site] * 256 + lv.cw.sites.x[site];
}

// The tile (y * 256 + x) of creature `i`'s bed, else of the first of her other haunts; -1 when she has none.
export function haunt_tile(lv, pl, i) {
  const bed = bed_tile(lv, pl, i);
  if (bed >= 0 || !lv.cw) return bed;
  for (let slot = 0; slot < SLOT_N; slot++) {
    const site = pl.cr_hs[i * SLOT_N + slot];
    if (site !== NO_SITE) return lv.cw.sites.y[site] * 256 + lv.cw.sites.x[site];
  }
  return -1;
}

// The tile (y * 256 + x) of the bed her page keeps for Loika `id`, or -1 when it holds none.
export function bed_kept(game, id) {
  const at = id * DAY_PART_N + PART_NIGHT;
  return game.her.keep_k[at] === HINT_BED ? game.her.keep_y[at] * 256 + game.her.keep_x[at] : -1;
}

// Is he within two tiles of the bed her page keeps for Loika `id`, in the place he is in? (The fed line says "Her bed is near" then.)
export function bed_near(game, id) {
  const bed = bed_kept(game, id);
  return bed >= 0 && game.her.keep_cell[id] === game.cell && cheb(bed & 255, bed >> 8, game.x, game.y) <= 2 ? 1 : 0;
}

// The fed line's number for a bed: 1 + the kind of the haunt's word * 4 + the side of (from_x, from_y),
// where he stands (data/night-words.mjs reads it).
function bed_say(site_kind, tile, from_x, from_y) {
  return 1 + HINT_OF_SITE[site_kind] * 4 + bed_side(tile, from_x, from_y);
}

// The side a bed lies on from (from_x, from_y), BED_NORTH to BED_EAST (data/night-words.mjs WORD_BED_SIDE): the way of the longer leg.
export function bed_side(tile, from_x, from_y) {
  const dx = (tile & 255) - from_x;
  const dy = (tile >> 8) - from_y;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? BED_WEST : BED_EAST;
  return dy < 0 ? BED_NORTH : BED_SOUTH;
}

// The same side as a WAY_* code (data/walk.mjs), for the top line, which says its way with the eight sides.
const BED_WAY = [WAY_N, WAY_S, WAY_W, WAY_E];
export function bed_way(tile, from_x, from_y) {
  return BED_WAY[bed_side(tile, from_x, from_y)];
}

// She is fed: her bed goes on her page, and the number the fed line says it with is returned (0 when she keeps no bed). `i`: her place in
// the place's creatures; the side is told from where he stands. A bed no walk from where he stands reaches (a rim line or steep rock lies
// between: the drop onto a low foot) is not hers to sleep on: the page keeps the tile she stands on, where her pod will lie, and the line
// tells no bed. Her page holds it so the top line, the Log's row and the map's mark all point at the pod's place.
export function bed_told(game, lv, pl, i) {
  const tile = bed_tile(lv, pl, i);
  if (tile < 0) return 0;
  if (stand_walk_reaches(lv, game.x, game.y, tile) === 0) {
    her_keep_put(game.her, pl.cr_id[i], PART_NIGHT, pl.cr_y[i] * 256 + pl.cr_x[i], HINT_BED);
    her_keep_place(game.her, pl.cr_id[i], game.cell);
    return 0;
  }
  her_keep_put(game.her, pl.cr_id[i], PART_NIGHT, tile, HINT_BED);
  her_keep_place(game.her, pl.cr_id[i], game.cell);
  return bed_say(lv.cw.sites.kind[pl.cr_hs[i * SLOT_N + SLOT_BED]], tile, game.x, game.y);
}

// Her bed lies in another place than his: by day and at dusk the fed line stays hers, its way the map's first step toward that place, and
// "by dusk" ("At her bed now" is said in her place only). Once dusk has ended it is not true: 0, and the ladder goes on as on main.
// Returns 1, or 0 at night or where no way to that place is known (the last-seen line, as it was).
export function bed_far_fill(out, game, id) {
  if (game.spent >= PART_FROM[PART_NIGHT]) return 0;
  const cell = game.her.keep_cell[id];
  const next = cell >= 0 ? map_way_next(game, game.cell, cell) : -1;
  if (next < 0) return 0;
  out.goal_dusk = 0;
  out.goal_way = way_to_cell(game, next);
  return 1;
}
