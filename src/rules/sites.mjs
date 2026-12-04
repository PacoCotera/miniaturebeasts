// The sites a wild Loika may keep: made from a place's props and ground (the reference's gen7/haunts.mjs sitesOf and gen7/haunt-walk.mjs),
// once when the place is loaded. An overlay read from the place, never part of the land. The inputs are the level (grid, blocking table,
// set pieces) and the creature world (cw: the props that make sites, the tiles the ground is walked from). Writes only the site list and
// the walking-distance fields it is asked for; plain arrays, fixed sizes.
import {
  SITE_MAX, BIN_MAX, FAM_SWEEPS, FAM_TREES, FAM_ROCKS, FAM_REEDS,
  SITE_REED, SITE_SHORE, SITE_SWEEP, SITE_GROVE, SITE_OUTCROP, SITE_LAND,
  SHORE_EVERY, LAND_STEP, SPOT_MIN, SPOT_MAX, ROOMY_NUM, ROOMY_DEN,
  T_STEP, T_STAIR, T_APRON, T_WADE, T_SCREE, T_BANK, T_WATER_K, T_DEEP_K,
} from '../data/creatures.mjs';
import { PLACE_MAX_W, PLACE_MAX_H } from '../data/walk.mjs';
import { level_walks, level_solid, level_sheltered } from '../state/level.mjs';
import { sites_new } from '../state/sites.mjs';

const REED_CLOSE = 3;   // a prop's reed site is dropped when another reed site is within 3 tiles

// Scratch, fixed in size as C statics would be (a place is at most PLACE_MAX_W x PLACE_MAX_H); each is made, used and left behind
// within one call.
const PLACE_N = PLACE_MAX_W * PLACE_MAX_H;
const QUEUE = new Int16Array(PLACE_N);   // the walks' queue of tiles
const REACHED = new Uint8Array(PLACE_N);   // sites_walkable: ground walked from the ways in
const SITE_FIELD = new Int16Array(PLACE_N);   // sites_walkable: the walking distance from one site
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
  if (x < 0 || y < 0 || x >= lv.grid.w || y >= lv.grid.h) return -1;
  return lv.grid.tiles[y * lv.grid.w + x];
}
function is_land(lv, x, y) {
  const tile = tile_at(lv, x, y);
  return tile >= 0 && level_walks(lv, y * lv.grid.w + x) && !sites_no_stand(tile) ? 1 : 0;
}
function is_water(lv, x, y) {
  const tile = tile_at(lv, x, y);
  return tile === T_WATER_K || tile === T_DEEP_K ? 1 : 0;
}

function site_add(out, kind, x, y, hollow) {
  if (out.n >= SITE_MAX) return;
  out.k[out.n] = kind;
  out.x[out.n] = x;
  out.y[out.n] = y;
  out.hollow[out.n] = hollow;
  out.id[out.n] = out.n;
  out.n += 1;
}

// The props of a family inside the place (not on its outer ring), binned by 4 x 4 tiles in the order a bin is first met: the first prop of
// each bin, how many it holds, its first hollow trunk.
function bins_make(cw, width, height, fam, first, count, hollow) {
  const key = BIN_KEY;
  let bin_count = 0;
  for (let i = 0; i < cw.prop_n; i++) {
    const x = cw.prop_x[i];
    const y = cw.prop_y[i];
    if (cw.prop_fam[i] !== fam || x < 1 || y < 1 || x >= width - 1 || y >= height - 1) continue;
    const k = (x >> 2) * 16 + (y >> 2);
    let bin = 0;
    while (bin < bin_count && key[bin] !== k) bin++;
    if (bin === bin_count) {
      if (bin_count >= BIN_MAX) continue;
      key[bin_count] = k;
      first[bin_count] = i;
      count[bin_count] = 0;
      hollow[bin_count] = -1;
      bin_count += 1;
    }
    count[bin] += 1;
    if (cw.prop_hollow[i] && hollow[bin] < 0) hollow[bin] = i;
  }
  return bin_count;
}

function has_site(out, kind, x, y, close) {
  for (let site = 0; site < out.n; site++) {
    if (out.k[site] !== kind) continue;
    const same = out.x[site] === x && out.y[site] === y;
    const near = Math.abs(out.x[site] - x) <= close && Math.abs(out.y[site] - y) <= close;
    if (close < 0 ? same : near) return 1;
  }
  return 0;
}

// The sites of one place, in a fixed order: reed banks, tall-grass sweeps, groves, outcrops, shores, then the spare land sites. Each gets
// its number in the list as `id`.
export function sites_of(cw, lv, out) {
  out.n = 0;
  const width = lv.grid.w;
  const height = lv.grid.h;
  const first = BIN_FIRST;
  const count = BIN_COUNT;
  const hollow = BIN_HOLLOW;
  let bins = bins_make(cw, width, height, FAM_REEDS, first, count, hollow);
  for (let bin = 0; bin < bins; bin++) {
    const prop = first[bin];
    const prop_x = cw.prop_x[prop];
    const prop_y = cw.prop_y[prop];
    if (!has_site(out, SITE_REED, prop_x, prop_y, REED_CLOSE)) site_add(out, SITE_REED, prop_x, prop_y, 0);
  }
  bins = bins_make(cw, width, height, FAM_SWEEPS, first, count, hollow);
  for (let bin = 0; bin < bins; bin++) site_add(out, SITE_SWEEP, cw.prop_x[first[bin]], cw.prop_y[first[bin]], 0);
  bins = bins_make(cw, width, height, FAM_TREES, first, count, hollow);
  for (let bin = 0; bin < bins; bin++) {
    if (count[bin] < 2) continue;
    const prop = hollow[bin] >= 0 ? hollow[bin] : first[bin];
    site_add(out, SITE_GROVE, cw.prop_x[prop], cw.prop_y[prop], hollow[bin] >= 0 ? 1 : 0);
  }
  for (let i = 0; i < cw.prop_n; i++) {   // a hollow trunk in no grove is a grove of its own
    const x = cw.prop_x[i];
    const y = cw.prop_y[i];
    if (
      cw.prop_fam[i] === FAM_TREES && cw.prop_hollow[i] && x >= 1 && y >= 1 && x < width - 1 && y < height - 1 &&
        !has_site(out, SITE_GROVE, x, y, -1)
    )
      site_add(out, SITE_GROVE, x, y, 1);
  }
  bins = bins_make(cw, width, height, FAM_ROCKS, first, count, hollow);
  for (let bin = 0; bin < bins; bin++) site_add(out, SITE_OUTCROP, cw.prop_x[first[bin]], cw.prop_y[first[bin]], 0);
  let shore_count = 0;   // shores: every fifth land tile that touches water
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (!is_land(lv, x, y) || is_water(lv, x, y)) continue;
      if (!(is_water(lv, x + 1, y) || is_water(lv, x - 1, y) || is_water(lv, x, y + 1) || is_water(lv, x, y - 1))) continue;
      if (shore_count++ % SHORE_EVERY) continue;
      site_add(out, SITE_SHORE, x, y, 0);
    }
  }
  const real = out.n;
  for (let y = 2; y < height - 2; y += LAND_STEP) {   // plain land: a spare site every third tile where no site is within a tile
    for (let x = 2; x < width - 2; x += LAND_STEP) {
      if (!is_land(lv, x, y) || is_water(lv, x, y)) continue;
      let near = 0;
      for (let site = 0; site < real; site++) if (Math.abs(out.x[site] - x) <= 1 && Math.abs(out.y[site] - y) <= 1) near = 1;
      if (!near) site_add(out, SITE_LAND, x, y, 0);
    }
  }
}

// ---------- the ground walked from the place's ways in ----------
// reached[y * w + x] = 1 for every tile walked from the place's own start and the open ways in, four-way over what is not solid.
export function sites_reach(cw, lv, reached) {
  const width = lv.grid.w;
  const height = lv.grid.h;
  const queue = QUEUE;
  let qn = 0;
  reached.fill(0);
  for (let i = 0; i < cw.start_n; i++) {
    const x = cw.start_x[i];
    const y = cw.start_y[i];
    if (x < 0 || y < 0 || x >= width || y >= height || reached[y * width + x] || level_solid(lv, x, y)) continue;
    reached[y * width + x] = 1;
    queue[qn++] = y * width + x;
  }
  for (let k = 0; k < qn; k++) {
    const cx = queue[k] % width;
    const cy = (queue[k] / width) | 0;
    for (let direction = 0; direction < 4; direction++) {
      const x = cx + REACH_DX[direction];
      const y = cy + REACH_DY[direction];
      if (x < 0 || y < 0 || x >= width || y >= height || reached[y * width + x] || level_solid(lv, x, y)) continue;
      reached[y * width + x] = 1;
      queue[qn++] = y * width + x;
    }
  }
}

// ---------- walking distance ----------
// A step between neighbouring tiles crosses a drawn rim line (the reference's rimRefuses): the rim bits of the tile left, one a direction (up, down, left, right).
export function sites_rim_refuses(lv, fx, fy, tx, ty) {
  const dir = ty < fy ? 0 : ty > fy ? 1 : tx < fx ? 2 : 3;
  return (lv.grid.rim[fy * lv.grid.w + fx] >> dir) & 1;
}

// The walking distance to tile (tx, ty) from every tile that can be walked to it, into d (Int16Array, -1 for none): one step costs one, a
// rim line is not crossed, a creature's tile in `shut` (or none) is closed.
const FIELD_DX = [0, 0, -1, 1];   // up, down, left, right, the reference's DIRS order
const FIELD_DY = [-1, 1, 0, 0];
export function sites_field(lv, tx, ty, shut, distance) {
  const width = lv.grid.w;
  const height = lv.grid.h;
  distance.fill(-1);
  if (tx < 0 || ty < 0 || tx >= width || ty >= height) return;
  const queue = QUEUE;
  let qn = 0;
  queue[qn++] = ty * width + tx;
  distance[ty * width + tx] = 0;
  for (let i = 0; i < qn; i++) {
    const cx = queue[i] % width;
    const cy = (queue[i] / width) | 0;
    for (let k = 0; k < 4; k++) {
      const ax = cx + FIELD_DX[k];
      const ay = cy + FIELD_DY[k];
      if (ax < 0 || ay < 0 || ax >= width || ay >= height || distance[ay * width + ax] >= 0) continue;
      if (sites_no_stand(lv.grid.tiles[ay * width + ax]) || sites_rim_refuses(lv, ax, ay, cx, cy)) continue;
      if (level_solid(lv, ax, ay) || (shut !== null && shut[ay * width + ax])) continue;
      distance[ay * width + ax] = distance[queue[i]] + 1;
      queue[qn++] = ay * width + ax;
    }
  }
}

// The walking distance from the nearest sheltered tile (the reference's lay.sdist), into distance (Int16Array, -1 for none): one step costs
// one over every tile the ground does not block, whatever stands on it and whatever line lies between.
export function sites_shelter_field(lv, distance) {
  const width = lv.grid.w;
  const queue = QUEUE;
  let qn = 0;
  distance.fill(-1);
  for (let i = 0; i < width * lv.grid.h; i++) {
    if (level_sheltered(lv, i) === 1 && lv.blocked[lv.grid.tiles[i]] === 0) {
      distance[i] = 0;
      queue[qn++] = i;
    }
  }
  for (let i = 0; i < qn; i++) {
    for (let k = 0; k < 4; k++) {
      const x = (queue[i] % width) + FIELD_DX[k];
      const y = ((queue[i] / width) | 0) + FIELD_DY[k];
      if (!unreached_open(lv, distance, x, y)) continue;
      distance[y * width + x] = distance[queue[i]] + 1;
      queue[qn++] = y * width + x;
    }
  }
}

// Is (x, y) in the place, ground that does not block and not yet reached by the field being made.
function unreached_open(lv, distance, x, y) {
  if (x < 0 || y < 0 || x >= lv.grid.w || y >= lv.grid.h) return 0;
  return distance[y * lv.grid.w + x] < 0 && lv.blocked[lv.grid.tiles[y * lv.grid.w + x]] === 0 ? 1 : 0;
}

// ---------- the sites a Loika may choose from ----------
function can_stand_site(lv, reached, x, y) {
  if (x < 0 || y < 0 || x >= lv.grid.w || y >= lv.grid.h) return 0;
  return reached[y * lv.grid.w + x] && !level_solid(lv, x, y) ? 1 : 0;
}

// Front: below the site within a tile either side; side: level with it, to its left or right; both 3 to 5 tiles off, on ground reached from
// the ways in.
function has_spots(lv, reached, sx, sy) {
  let front = 0;
  let side = 0;
  for (let ahead = SPOT_MIN; ahead <= SPOT_MAX; ahead++) {
    for (let k = 0; k < 3; k++) {
      const off = k === 0 ? 0 : k === 1 ? -1 : 1;
      if (can_stand_site(lv, reached, sx + off, sy + ahead)) front = 1;
      if (can_stand_site(lv, reached, sx - ahead, sy + off) || can_stand_site(lv, reached, sx + ahead, sy + off)) side = 1;
    }
  }
  return front && side ? 1 : 0;
}

function near_reached(lv, distance, x, y) {
  const width = lv.grid.w;
  for (let k = 0; k < 5; k++) {
    const nx = x + NEAR_DX[k];
    const ny = y + NEAR_DY[k];
    if (nx >= 0 && ny >= 0 && nx < width && ny < lv.grid.h && distance[ny * width + nx] >= 0) return 1;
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
  const n_tiles = lv.grid.w * lv.grid.h;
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
  keep.n = 0;
  for (let site = 0; site < all.n; site++) {
    const x = all.x[site];
    const y = all.y[site];
    if (all.k[site] === SITE_LAND && !site_roomy(lv, x, y)) continue;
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
  for (let i = 0; i < keep.n; i++) {
    sites_field(lv, keep.x[i], keep.y[i], null, SITE_FIELD);
    for (let j = 0; j < keep.n; j++) REACH_TABLE[i * SITE_MAX + j] = near_reached(lv, SITE_FIELD, keep.x[j], keep.y[j]);
  }
}

// The kept site whose set (itself and the sites a walk joins to it both ways) is the largest; the first when two are as large.
function walk_hub(keep) {
  let best = 0;
  let best_i = 0;
  for (let i = 0; i < keep.n; i++) {
    let linked = 0;
    for (let j = 0; j < keep.n; j++) if (j === i || walk_both(i, j)) linked += 1;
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
  out.n = 0;
  for (let j = 0; j < keep.n; j++) if (keep.n < 2 || j === hub || walk_both(hub, j)) site_copy(out, keep, j);
}

function site_copy(out, from, site) {
  out.k[out.n] = from.k[site];
  out.x[out.n] = from.x[site];
  out.y[out.n] = from.y[site];
  out.hollow[out.n] = from.hollow[site];
  out.id[out.n] = from.id[site];
  out.n += 1;
}
