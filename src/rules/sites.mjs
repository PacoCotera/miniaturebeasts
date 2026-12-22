// The sites a wild Loika may keep: made from a place's props and ground (the reference's gen7/haunts.mjs sitesOf and gen7/haunt-walk.mjs),
// once when the place is loaded. An overlay read from the place, never part of the land. The inputs are the level (grid, blocking table,
// set pieces) and the creature world (cw: the props that make sites, the tiles the ground is walked from). Writes only the site list and
// the walking-distance fields it is asked for; plain arrays, fixed sizes.
import { cheb } from './cheb.mjs';
import {
  SITE_MAX, BIN_MAX, FAM_SWEEPS, FAM_TREES, FAM_ROCKS, FAM_REEDS,
  SITE_REED, SITE_SHORE, SITE_SWEEP, SITE_GROVE, SITE_OUTCROP, SITE_LAND,
  SHORE_EVERY, LAND_STEP, SPOT_MIN, SPOT_MAX, ROOMY_NUM, ROOMY_DEN,
  T_STEP, T_STAIR, T_APRON, T_WADE, T_SCREE, T_BANK, T_WATER_K, T_DEEP_K,
} from '../data/creatures.mjs';
import { PLACE_MAX_W, PLACE_MAX_H, DIR_DX, DIR_DY } from '../data/walk.mjs';
import { grid_holds } from '../state/grid.mjs';
import { level_walks, level_solid, level_piece_at, level_sheltered } from '../state/level.mjs';
import { sites_new } from '../state/sites.mjs';
import { FEAT_CUP, FEAT_HOLE } from '../data/pieces.mjs';
import { PLACE_STONES, PLACE_CUP, PLACE_BURROW, PLACE_HOLE_REACH, PLACE_CUP_REACH } from '../data/round.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';

const REED_CLOSE = 3;   // a prop's reed site is dropped when another reed site is within 3 tiles

// Scratch, fixed in size as C statics would be (a place is at most PLACE_MAX_W x PLACE_MAX_H); each is made, used
// and left behind within one call.
const PLACE_N = PLACE_MAX_W * PLACE_MAX_H;
const QUEUE = new Int16Array(PLACE_N);   // the walks' queue of tiles
const REACHED = new Uint8Array(PLACE_N);   // sites_walkable: ground walked from the ways in
export const SITE_FIELD = new Int16Array(PLACE_N);   // sites_walkable: the walking distance from one site (also left_feed_fruit's scratch)
const SITES_ALL = sites_new();   // sites_walkable: the sites of the place, then the ones kept
const SITES_KEEP = sites_new();
// sites_walkable: REACH_TABLE[i * SITE_MAX + j] = 1 when the walk from site i comes to the tile beside site j
const REACH_TABLE = new Uint8Array(SITE_MAX * SITE_MAX);
const BIN_KEY = new Int16Array(BIN_MAX);   // sites_of: the bins of a prop family
const BIN_FIRST = new Int16Array(BIN_MAX);
const BIN_COUNT = new Int16Array(BIN_MAX);
const BIN_HOLLOW = new Int16Array(BIN_MAX);
const REACH_DX = [1, -1, 0, 0];
const REACH_DY = [0, 0, 1, -1];
const NEAR_DX = [0, 1, -1, 0, 0];   // a tile and its four neighbours
const NEAR_DY = [0, 0, 0, 1, -1];

// The reference's NOSTAND: a tile kind that is walked over by the partner, never stood on.
export function sites_no_stand(tile) {
  return tile === T_STEP || tile === T_STAIR || tile === T_APRON || tile === T_WADE || tile === T_SCREE || tile === T_BANK ? 1 : 0;
}

function tile_at(lv, x, y) {
  if (!grid_holds(lv.grid, x, y)) return -1;
  return lv.grid.tiles[y * lv.grid.width + x];
}
function is_land(lv, x, y) {
  const tile = tile_at(lv, x, y);
  return tile >= 0 && level_walks(lv, y * lv.grid.width + x) && !sites_no_stand(tile) ? 1 : 0;
}
function is_water(lv, x, y) {
  const tile = tile_at(lv, x, y);
  return tile === T_WATER_K || tile === T_DEEP_K ? 1 : 0;
}

function site_add(out, kind, x, y, hollow) {
  if (out.count >= SITE_MAX) return;
  out.kind[out.count] = kind;
  out.x[out.count] = x;
  out.y[out.count] = y;
  out.hollow[out.count] = hollow;
  out.id[out.count] = out.count;
  out.count += 1;
}

// Whether a prop's tile is inside the place, off its outer ring of tiles.
function prop_inside(lv, x, y) {
  return x >= 1 && y >= 1 && x < lv.grid.width - 1 && y < lv.grid.height - 1 ? 1 : 0;
}

// The bin of a 4 x 4 tile square among the bins made so far, or `bin_count` when the square has none yet.
function bin_find(square, bin_count) {
  let bin = 0;
  while (bin < bin_count && BIN_KEY[bin] !== square) bin++;
  return bin;
}

// The props of a family inside the place, binned by 4 x 4 tiles in the order a bin is first met, into BIN_FIRST (the first prop of each
// bin), BIN_COUNT (how many it holds) and BIN_HOLLOW (its first hollow trunk, -1 for none). Returns how many bins there are.
function bins_make(cw, lv, fam) {
  let bin_count = 0;
  for (let i = 0; i < cw.prop_n; i++) {
    const x = cw.prop_x[i];
    const y = cw.prop_y[i];
    if (cw.prop_fam[i] !== fam || prop_inside(lv, x, y) === 0) continue;
    const square = (x >> 2) * 16 + (y >> 2);
    const bin = bin_find(square, bin_count);
    if (bin === bin_count) {
      if (bin_count >= BIN_MAX) continue;
      BIN_KEY[bin_count] = square;
      BIN_FIRST[bin_count] = i;
      BIN_COUNT[bin_count] = 0;
      BIN_HOLLOW[bin_count] = -1;
      bin_count += 1;
    }
    BIN_COUNT[bin] += 1;
    if (cw.prop_hollow[i] && BIN_HOLLOW[bin] < 0) BIN_HOLLOW[bin] = i;
  }
  return bin_count;
}

function has_site(out, kind, x, y, close) {
  for (let site = 0; site < out.count; site++) {
    if (out.kind[site] !== kind) continue;
    const same = out.x[site] === x && out.y[site] === y;
    const near = cheb(out.x[site], out.y[site], x, y) <= close;
    if (close < 0 ? same : near) return 1;
  }
  return 0;
}

// A reed bank for the first prop of each bin of reeds, dropped when another reed bank is within REED_CLOSE.
function reed_sites(cw, lv, out) {
  const bins = bins_make(cw, lv, FAM_REEDS);
  for (let bin = 0; bin < bins; bin++) {
    const prop_x = cw.prop_x[BIN_FIRST[bin]];
    const prop_y = cw.prop_y[BIN_FIRST[bin]];
    if (!has_site(out, SITE_REED, prop_x, prop_y, REED_CLOSE)) site_add(out, SITE_REED, prop_x, prop_y, 0);
  }
}

// One site of `kind` on the first prop of each bin of a family (the sweeps of tall grass, the rock outcrops).
function first_prop_sites(cw, lv, out, fam, kind) {
  const bins = bins_make(cw, lv, fam);
  for (let bin = 0; bin < bins; bin++) site_add(out, kind, cw.prop_x[BIN_FIRST[bin]], cw.prop_y[BIN_FIRST[bin]], 0);
}

// A grove for each bin of two or more trees, on its hollow trunk when it has one; then a hollow trunk in no grove is a grove of its own.
function grove_sites(cw, lv, out) {
  const bins = bins_make(cw, lv, FAM_TREES);
  for (let bin = 0; bin < bins; bin++) {
    if (BIN_COUNT[bin] < 2) continue;
    const hollow = BIN_HOLLOW[bin] >= 0;
    const prop = hollow ? BIN_HOLLOW[bin] : BIN_FIRST[bin];
    site_add(out, SITE_GROVE, cw.prop_x[prop], cw.prop_y[prop], hollow ? 1 : 0);
  }
  for (let i = 0; i < cw.prop_n; i++) {
    const x = cw.prop_x[i];
    const y = cw.prop_y[i];
    const lone_hollow = cw.prop_fam[i] === FAM_TREES && cw.prop_hollow[i] && prop_inside(lv, x, y) === 1;
    if (lone_hollow && !has_site(out, SITE_GROVE, x, y, -1)) site_add(out, SITE_GROVE, x, y, 1);
  }
}

// Whether a tile touches water on one of its four sides.
function beside_water(lv, x, y) {
  return is_water(lv, x + 1, y) || is_water(lv, x - 1, y) || is_water(lv, x, y + 1) || is_water(lv, x, y - 1) ? 1 : 0;
}

// Shores: every SHORE_EVERY-th land tile that touches water, in reading order.
function shore_sites(lv, out) {
  let shore_count = 0;
  for (let y = 1; y < lv.grid.height - 1; y++) {
    for (let x = 1; x < lv.grid.width - 1; x++) {
      if (!is_land(lv, x, y) || is_water(lv, x, y) || beside_water(lv, x, y) === 0) continue;
      if (shore_count++ % SHORE_EVERY === 0) site_add(out, SITE_SHORE, x, y, 0);
    }
  }
}

// Whether one of the first `real` sites is within a tile of (x, y).
function site_within_one(out, real, x, y) {
  for (let site = 0; site < real; site++) if (cheb(out.x[site], out.y[site], x, y) <= 1) return 1;
  return 0;
}

// Plain land: a spare site every LAND_STEP tiles where no real site is within a tile.
function land_sites(lv, out) {
  const real = out.count;
  for (let y = 2; y < lv.grid.height - 2; y += LAND_STEP) {
    for (let x = 2; x < lv.grid.width - 2; x += LAND_STEP) {
      if (!is_land(lv, x, y) || is_water(lv, x, y) || site_within_one(out, real, x, y) === 1) continue;
      site_add(out, SITE_LAND, x, y, 0);
    }
  }
}

// The sites of one place, in a fixed order: reed banks, tall-grass sweeps, groves, outcrops, shores, then the spare land sites. Each gets
// its number in the list as `id`.
export function sites_of(cw, lv, out) {
  out.count = 0;
  reed_sites(cw, lv, out);
  first_prop_sites(cw, lv, out, FAM_SWEEPS, SITE_SWEEP);
  grove_sites(cw, lv, out);
  first_prop_sites(cw, lv, out, FAM_ROCKS, SITE_OUTCROP);
  shore_sites(lv, out);
  land_sites(lv, out);
}

// ---------- the ground walked from the place's ways in ----------

// Marks the tile reached and queues it at `queued` when it is in the place, not reached yet and not solid; returns the queue's new length.
function reach_push(lv, reached, queued, x, y) {
  if (!grid_holds(lv.grid, x, y) || reached[y * lv.grid.width + x] || level_solid(lv, x, y)) return queued;
  reached[y * lv.grid.width + x] = 1;
  QUEUE[queued] = y * lv.grid.width + x;
  return queued + 1;
}

// reached[y * w + x] = 1 for every tile walked from the place's own start and the open ways in, four-way over what is not solid.
export function sites_reach(cw, lv, reached) {
  const width = lv.grid.width;
  let queued = 0;
  reached.fill(0);
  for (let i = 0; i < cw.start_n; i++) queued = reach_push(lv, reached, queued, cw.start_x[i], cw.start_y[i]);
  for (let at = 0; at < queued; at++) {
    const cx = QUEUE[at] % width;
    const cy = (QUEUE[at] / width) | 0;
    for (let direction = 0; direction < 4; direction++) {
      queued = reach_push(lv, reached, queued, cx + REACH_DX[direction], cy + REACH_DY[direction]);
    }
  }
}

// ---------- walking distance ----------
// A step between neighbouring tiles crosses a drawn rim line (the reference's rimRefuses): the rim bits of the tile left, one
// a direction (up, down, left, right).
export function sites_rim_refuses(lv, fx, fy, tx, ty) {
  const dir = ty < fy ? 0 : ty > fy ? 1 : tx < fx ? 2 : 3;
  return (lv.grid.rim[fy * lv.grid.width + fx] >> dir) & 1;
}

// Whether the walk may go from the queued tile (`from`, an index into the grid) in direction `dir`: onto a tile of the place that the
// walk has not reached, one that can be stood on, with no rim line between, not solid, with no stone, cup or mark on it and not shut. The
// tiles a step refuses are closed too, so the field and the step agree (the reference's staticShut).
function field_steps(lv, distance, shut, from, dir) {
  const width = lv.grid.width;
  const cx = from % width;
  const cy = (from / width) | 0;
  const ax = cx + DIR_DX[dir];
  const ay = cy + DIR_DY[dir];
  if (!grid_holds(lv.grid, ax, ay) || distance[ay * width + ax] >= 0) return 0;
  if (sites_no_stand(lv.grid.tiles[ay * width + ax]) || sites_rim_refuses(lv, ax, ay, cx, cy)) return 0;
  return level_solid(lv, ax, ay) || level_piece_at(lv, ax, ay, 1) >= 0 || (shut !== null && shut[ay * width + ax]) ? 0 : 1;
}

// The walking distance to tile (tx, ty) from every tile that can be walked to it, into `distance` (Int16Array, -1 for none): one step costs
// one, a rim line is not crossed, a creature's tile in `shut` (or none) is closed.
export function sites_field(lv, tx, ty, shut, distance) {
  const width = lv.grid.width;
  distance.fill(-1);
  if (!grid_holds(lv.grid, tx, ty)) return;
  let queued = 0;
  QUEUE[queued++] = ty * width + tx;
  distance[ty * width + tx] = 0;
  for (let at = 0; at < queued; at++) {
    for (let dir = 0; dir < 4; dir++) {
      if (field_steps(lv, distance, shut, QUEUE[at], dir) === 0) continue;
      const to = QUEUE[at] + DIR_DX[dir] + DIR_DY[dir] * width;
      distance[to] = distance[QUEUE[at]] + 1;
      QUEUE[queued++] = to;
    }
  }
}

// The walking distance from the nearest sheltered tile (the reference's lay.sdist), into distance (Int16Array, -1 for none): one step costs
// one over every tile the ground does not block, whatever stands on it and whatever line lies between.
export function sites_shelter_field(lv, distance) {
  const width = lv.grid.width;
  const queue = QUEUE;
  let qn = 0;
  distance.fill(-1);
  for (let i = 0; i < width * lv.grid.height; i++) {
    if (level_sheltered(lv, i) === 1 && lv.blocked[lv.grid.tiles[i]] === 0) {
      distance[i] = 0;
      queue[qn++] = i;
    }
  }
  for (let i = 0; i < qn; i++) {
    for (let k = 0; k < 4; k++) {
      const x = (queue[i] % width) + DIR_DX[k];
      const y = ((queue[i] / width) | 0) + DIR_DY[k];
      if (!unreached_open(lv, distance, x, y)) continue;
      distance[y * width + x] = distance[queue[i]] + 1;
      queue[qn++] = y * width + x;
    }
  }
}

// Is (x, y) in the place, ground that does not block and not yet reached by the field being made.
function unreached_open(lv, distance, x, y) {
  if (!grid_holds(lv.grid, x, y)) return 0;
  return distance[y * lv.grid.width + x] < 0 && lv.blocked[lv.grid.tiles[y * lv.grid.width + x]] === 0 ? 1 : 0;
}

// ---------- the sites a Loika may choose from ----------
function can_stand_site(lv, reached, x, y) {
  if (!grid_holds(lv.grid, x, y)) return 0;
  return reached[y * lv.grid.width + x] && !level_solid(lv, x, y) ? 1 : 0;
}

const SPOT_OFFSETS = [0, -1, 1];   // a tile either side of the line through the site

// A tile 3 to 5 below the site, within a tile either side, that a Loika can stand on.
function has_front_spot(lv, reached, sx, sy) {
  for (let ahead = SPOT_MIN; ahead <= SPOT_MAX; ahead++) {
    for (let k = 0; k < 3; k++) if (can_stand_site(lv, reached, sx + SPOT_OFFSETS[k], sy + ahead)) return 1;
  }
  return 0;
}

// A tile 3 to 5 to the left or right of the site, level with it or a tile off, that a Loika can stand on.
function has_side_spot(lv, reached, sx, sy) {
  for (let ahead = SPOT_MIN; ahead <= SPOT_MAX; ahead++) {
    for (let k = 0; k < 3; k++) {
      const row = sy + SPOT_OFFSETS[k];
      if (can_stand_site(lv, reached, sx - ahead, row) || can_stand_site(lv, reached, sx + ahead, row)) return 1;
    }
  }
  return 0;
}

// A spot in front and one at the side, on ground reached from the ways in.
function has_spots(lv, reached, sx, sy) {
  return has_front_spot(lv, reached, sx, sy) === 1 && has_side_spot(lv, reached, sx, sy) === 1 ? 1 : 0;
}

function near_reached(lv, distance, x, y) {
  const width = lv.grid.width;
  for (let k = 0; k < 5; k++) {
    const nx = x + NEAR_DX[k];
    const ny = y + NEAR_DY[k];
    if (grid_holds(lv.grid, nx, ny) && distance[ny * width + nx] >= 0) return 1;
  }
  return 0;
}

// Whether a Loika can stand on the tile or on one of its four neighbours, on ground walked from the ways in.
function can_stand_near(lv, reached, x, y) {
  for (let k = 0; k < 5; k++) if (can_stand_site(lv, reached, x + NEAR_DX[k], y + NEAR_DY[k])) return 1;
  return 0;
}

// Whether the walk from a land site comes to three fifths of the ground the pawn can reach in the place: the site is roomy.
function site_roomy(lv, x, y) {
  const reach = lv.grid.reach;
  const n_tiles = lv.grid.width * lv.grid.height;
  sites_field(lv, x, y, null, SITE_FIELD);
  let reach_n = 0;
  let walked = 0;
  for (let i = 0; i < n_tiles; i++) {
    if (!reach[i]) continue;
    reach_n += 1;
    if (SITE_FIELD[i] >= 0) walked += 1;
  }
  return walked * ROOMY_DEN >= ROOMY_NUM * reach_n;
}

// The sites of the place a Loika can keep, into `keep`: each stands where the pawn can come to it, with spots to stand before it
// and beside it, a land site roomy.
function sites_kept(cw, lv, keep) {
  const all = SITES_ALL;
  sites_of(cw, lv, all);
  sites_reach(cw, lv, REACHED);
  keep.count = 0;
  for (let site = 0; site < all.count; site++) {
    const x = all.x[site];
    const y = all.y[site];
    if (all.kind[site] === SITE_LAND && !site_roomy(lv, x, y)) continue;
    if (!can_stand_near(lv, REACHED, x, y) || !has_spots(lv, REACHED, x, y)) continue;
    site_copy(keep, all, site);
  }
}

// Whether a walk from each of sites i and j comes to the other.
function walk_both(i, j) {
  return REACH_TABLE[i * SITE_MAX + j] && REACH_TABLE[j * SITE_MAX + i];
}

// The walk from each kept site to the others, into REACH_TABLE: row i is the walk from site i.
function walk_table(lv, keep) {
  for (let i = 0; i < keep.count; i++) {
    sites_field(lv, keep.x[i], keep.y[i], null, SITE_FIELD);
    for (let j = 0; j < keep.count; j++) REACH_TABLE[i * SITE_MAX + j] = near_reached(lv, SITE_FIELD, keep.x[j], keep.y[j]);
  }
}

// The kept site whose set (itself and the sites a walk joins to it both ways) is the largest; the first when two are as large.
function walk_hub(keep) {
  let best = 0;
  let best_i = 0;
  for (let i = 0; i < keep.count; i++) {
    let linked = 0;
    for (let j = 0; j < keep.count; j++) if (j === i || walk_both(i, j)) linked += 1;
    if (linked > best) { best = linked; best_i = i; }
  }
  return best_i;
}

// The place's sites that a Loika can keep: those of sites_kept, then the largest set that are all walkable from each other, so the
// haunts of her parts of day are always a walk apart. Into cw.sites.
export function sites_walkable(cw, lv) {
  const keep = SITES_KEEP;
  sites_kept(cw, lv, keep);
  walk_table(lv, keep);
  const hub = walk_hub(keep);
  const out = cw.sites;
  out.count = 0;
  for (let j = 0; j < keep.count; j++) if (keep.count < 2 || j === hub || walk_both(hub, j)) site_copy(out, keep, j);
}

function site_copy(out, from, site) {
  out.kind[out.count] = from.kind[site];
  out.x[out.count] = from.x[site];
  out.y[out.count] = from.y[site];
  out.hollow[out.count] = from.hollow[site];
  out.id[out.count] = from.id[site];
  out.count += 1;
}

// ---------- the Tuikis's three places ----------
// Drawn from the realm's seed, her id and the place's own stones, cups and holes, so nothing is saved: her stones (an outcrop of the
// place, else a hollow grove, else any site), her cup (the dew cup nearest them) and her burrow (a hole near them, else a hollow trunk
// or stone). Each is written into `out` as a one-site list (out.x[0], out.y[0]), the form haunts_stand takes.

// Is site `site` of the list one a burrow may be: a grove or an outcrop that is not her stones.
function burrow_site(sites, site, stones) {
  return site !== stones && (sites.kind[site] === SITE_GROVE || sites.kind[site] === SITE_OUTCROP) ? 1 : 0;
}

// How well site `site` serves as her stones: 0 an outcrop, 1 a hollow grove, 2 any other.
function stones_rank(sites, site, broad) {
  if (sites.kind[site] === SITE_OUTCROP) return 0;
  if (broad) return sites.kind[site] === SITE_GROVE ? 0 : 2;   // the Rupar's quiet site: any grove or outcrop first
  return sites.kind[site] === SITE_GROVE && sites.hollow[site] > 0 ? 1 : 2;
}

// Her stones (a place in the list) by her own draw (the stream `which`) among the best-ranked sites, so no round is lost; -1 when the place
// has no site. `broad` ranks every grove with the outcrops (the Rupar's quiet site, which is not hers to rank by a hollow).
function stones_site(level, id, which, broad) {
  const sites = level.cw.sites;
  let best = 3;
  let count = 0;
  for (let site = 0; site < sites.count; site++) {
    const rank = stones_rank(sites, site, broad);
    if (rank < best) { best = rank; count = 0; }
    count += rank === best ? 1 : 0;
  }
  if (count === 0) return -1;
  let pick = dice_pick_index(dice_draw_isii(level.cw.seed, 'places', id, which), count);
  for (let site = 0; site < sites.count; site++) if (stones_rank(sites, site, broad) === best && pick-- === 0) return site;
  return -1;
}

// A quiet site of the place for a Rupar whose own place is lacking, by her draw `which`, into `out`: a grove or an outcrop first, else any
// site. 0 when the place has no site.
export function sites_quiet(level, id, which, out) {
  const site = stones_site(level, id, which, 1);
  if (site < 0) return 0;
  out.x[0] = level.cw.sites.x[site];
  out.y[0] = level.cw.sites.y[site];
  return 1;
}

// The feature of `kind` nearest her stones (the site `stones`) within `reach` tiles, the first of a tie, into `out`; 0 when none.
function feature_nearest(level, kind, stones, reach, out) {
  const sx = level.cw.sites.x[stones];
  const sy = level.cw.sites.y[stones];
  let best_dist = reach + 1;
  for (let slot = 0; slot < level.feat_n; slot++) {
    const dist = level.feat_kind[slot] === kind ? cheb(level.feat_x[slot], level.feat_y[slot], sx, sy) : best_dist;
    if (dist >= best_dist) continue;
    best_dist = dist;
    out.x[0] = level.feat_x[slot];
    out.y[0] = level.feat_y[slot];
  }
  return best_dist <= reach ? 1 : 0;
}

// Her burrow where no hole is near her stones: a hollow trunk or stone of the place's groves and outcrops (not her stones) before any
// other, one by her own draw, into `out`; 0 when there is none.
function hollow_burrow(level, id, stones, out) {
  const sites = level.cw.sites;
  let count = 0;
  let hollow = 0;
  for (let site = 0; site < sites.count; site++) {
    const fits = burrow_site(sites, site, stones);
    count += fits;
    hollow += fits * sites.hollow[site];
  }
  if (count === 0) return 0;
  const want = hollow > 0 ? 1 : 0;
  let pick = dice_pick_index(dice_draw_isii(level.cw.seed, 'places', id, PLACE_BURROW), want ? hollow : count);
  for (let site = 0; site < sites.count; site++) {
    if (burrow_site(sites, site, stones) === 0 || (want && sites.hollow[site] === 0) || pick-- !== 0) continue;
    out.x[0] = sites.x[site];
    out.y[0] = sites.y[site];
    return 1;
  }
  return 0;
}

// The place Tuikis `id` keeps for `which` (PLACE_STONES, PLACE_CUP or PLACE_BURROW) into `out`; 0 when the place has no site, so no round.
// The cup and the burrow are her stones where the place has no cup, no hole and no hollow.
export function sites_place(level, id, which, out) {
  const stones = stones_site(level, id, PLACE_STONES, 0);
  if (stones < 0) return 0;
  let found = which === PLACE_CUP ? feature_nearest(level, FEAT_CUP, stones, PLACE_CUP_REACH, out) : 0;
  if (which === PLACE_BURROW) {
    found = feature_nearest(level, FEAT_HOLE, stones, PLACE_HOLE_REACH, out) || hollow_burrow(level, id, stones, out);
  }
  if (found === 0) {
    out.x[0] = level.cw.sites.x[stones];
    out.y[0] = level.cw.sites.y[stones];
  }
  return 1;
}
