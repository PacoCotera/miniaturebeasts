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
import { level_walks, level_solid } from '../state/level.mjs';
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
export function sites_no_stand(t) {
  return t === T_STEP || t === T_STAIR || t === T_APRON || t === T_WADE || t === T_SCREE || t === T_BANK ? 1 : 0;
}

function tile_at(lv, x, y) {
  if (x < 0 || y < 0 || x >= lv.grid.w || y >= lv.grid.h) return -1;
  return lv.grid.tiles[y * lv.grid.w + x];
}
function is_land(lv, x, y) {
  const t = tile_at(lv, x, y);
  return t >= 0 && level_walks(lv, y * lv.grid.w + x) && !sites_no_stand(t) ? 1 : 0;
}
function is_water(lv, x, y) {
  const t = tile_at(lv, x, y);
  return t === T_WATER_K || t === T_DEEP_K ? 1 : 0;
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
function bins_make(cw, w, h, fam, first, count, hollow) {
  const key = BIN_KEY;
  let n = 0;
  for (let i = 0; i < cw.prop_n; i++) {
    const x = cw.prop_x[i];
    const y = cw.prop_y[i];
    if (cw.prop_fam[i] !== fam || x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
    const k = (x >> 2) * 16 + (y >> 2);
    let b = 0;
    while (b < n && key[b] !== k) b++;
    if (b === n) {
      if (n >= BIN_MAX) continue;
      key[n] = k;
      first[n] = i;
      count[n] = 0;
      hollow[n] = -1;
      n += 1;
    }
    count[b] += 1;
    if (cw.prop_hollow[i] && hollow[b] < 0) hollow[b] = i;
  }
  return n;
}

function has_site(out, kind, x, y, close) {
  for (let s = 0; s < out.n; s++) {
    if (out.k[s] !== kind) continue;
    if (close < 0 ? out.x[s] === x && out.y[s] === y : Math.abs(out.x[s] - x) <= close && Math.abs(out.y[s] - y) <= close) return 1;
  }
  return 0;
}

// The sites of one place, in a fixed order: reed banks, tall-grass sweeps, groves, outcrops, shores, then the spare land sites. Each gets
// its number in the list as `id`.
export function sites_of(cw, lv, out) {
  out.n = 0;
  const w = lv.grid.w;
  const h = lv.grid.h;
  const first = BIN_FIRST;
  const count = BIN_COUNT;
  const hollow = BIN_HOLLOW;
  let bins = bins_make(cw, w, h, FAM_REEDS, first, count, hollow);
  for (let b = 0; b < bins; b++) {
    const p = first[b];
    if (!has_site(out, SITE_REED, cw.prop_x[p], cw.prop_y[p], REED_CLOSE)) site_add(out, SITE_REED, cw.prop_x[p], cw.prop_y[p], 0);
  }
  bins = bins_make(cw, w, h, FAM_SWEEPS, first, count, hollow);
  for (let b = 0; b < bins; b++) site_add(out, SITE_SWEEP, cw.prop_x[first[b]], cw.prop_y[first[b]], 0);
  bins = bins_make(cw, w, h, FAM_TREES, first, count, hollow);
  for (let b = 0; b < bins; b++) {
    if (count[b] < 2) continue;
    const p = hollow[b] >= 0 ? hollow[b] : first[b];
    site_add(out, SITE_GROVE, cw.prop_x[p], cw.prop_y[p], hollow[b] >= 0 ? 1 : 0);
  }
  for (let i = 0; i < cw.prop_n; i++) {   // a hollow trunk in no grove is a grove of its own
    const x = cw.prop_x[i];
    const y = cw.prop_y[i];
    if (
      cw.prop_fam[i] === FAM_TREES && cw.prop_hollow[i] && x >= 1 && y >= 1 && x < w - 1 && y < h - 1 &&
        !has_site(out, SITE_GROVE, x, y, -1)
    )
      site_add(out, SITE_GROVE, x, y, 1);
  }
  bins = bins_make(cw, w, h, FAM_ROCKS, first, count, hollow);
  for (let b = 0; b < bins; b++) site_add(out, SITE_OUTCROP, cw.prop_x[first[b]], cw.prop_y[first[b]], 0);
  let n = 0;   // shores: every fifth land tile that touches water
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (!is_land(lv, x, y) || is_water(lv, x, y)) continue;
      if (!(is_water(lv, x + 1, y) || is_water(lv, x - 1, y) || is_water(lv, x, y + 1) || is_water(lv, x, y - 1))) continue;
      if (n++ % SHORE_EVERY) continue;
      site_add(out, SITE_SHORE, x, y, 0);
    }
  }
  const real = out.n;
  for (let y = 2; y < h - 2; y += LAND_STEP) {   // plain land: a spare site every third tile where no site is within a tile
    for (let x = 2; x < w - 2; x += LAND_STEP) {
      if (!is_land(lv, x, y) || is_water(lv, x, y)) continue;
      let near = 0;
      for (let s = 0; s < real; s++) if (Math.abs(out.x[s] - x) <= 1 && Math.abs(out.y[s] - y) <= 1) near = 1;
      if (!near) site_add(out, SITE_LAND, x, y, 0);
    }
  }
}

// ---------- the ground walked from the place's ways in ----------
// reached[y * w + x] = 1 for every tile walked from the place's own start and the open ways in, four-way over what is not solid.
export function sites_reach(cw, lv, reached) {
  const w = lv.grid.w;
  const h = lv.grid.h;
  const q = QUEUE;
  let qn = 0;
  reached.fill(0);
  for (let i = 0; i < cw.start_n; i++) {
    const x = cw.start_x[i];
    const y = cw.start_y[i];
    if (x < 0 || y < 0 || x >= w || y >= h || reached[y * w + x] || level_solid(lv, x, y)) continue;
    reached[y * w + x] = 1;
    q[qn++] = y * w + x;
  }
  for (let k = 0; k < qn; k++) {
    const cx = q[k] % w;
    const cy = (q[k] / w) | 0;
    for (let d = 0; d < 4; d++) {
      const x = cx + REACH_DX[d];
      const y = cy + REACH_DY[d];
      if (x < 0 || y < 0 || x >= w || y >= h || reached[y * w + x] || level_solid(lv, x, y)) continue;
      reached[y * w + x] = 1;
      q[qn++] = y * w + x;
    }
  }
}

// ---------- walking distance ----------
// A step between neighbouring tiles crosses a drawn rim line (the reference's rimRefuses): the rim bits of the tile left, one a direction (up, down, left, right).
export function sites_rim_refuses(lv, fx, fy, tx, ty) {
  const dir = ty < fy ? 0 : ty > fy ? 1 : tx < fx ? 2 : 3;
  return (lv.grid.rimSteps[fy * lv.grid.w + fx] >> dir) & 1;
}

// The walking distance to tile (tx, ty) from every tile that can be walked to it, into d (Int16Array, -1 for none): one step costs one, a
// rim line is not crossed, a creature's tile in `shut` (or none) is closed.
const FIELD_DX = [0, 0, -1, 1];   // up, down, left, right, the reference's DIRS order
const FIELD_DY = [-1, 1, 0, 0];
export function sites_field(lv, tx, ty, shut, d) {
  const w = lv.grid.w;
  const h = lv.grid.h;
  d.fill(-1);
  if (tx < 0 || ty < 0 || tx >= w || ty >= h) return;
  const q = QUEUE;
  let qn = 0;
  q[qn++] = ty * w + tx;
  d[ty * w + tx] = 0;
  for (let i = 0; i < qn; i++) {
    const cx = q[i] % w;
    const cy = (q[i] / w) | 0;
    for (let k = 0; k < 4; k++) {
      const ax = cx + FIELD_DX[k];
      const ay = cy + FIELD_DY[k];
      if (ax < 0 || ay < 0 || ax >= w || ay >= h || d[ay * w + ax] >= 0) continue;
      if (sites_no_stand(lv.grid.tiles[ay * w + ax]) || sites_rim_refuses(lv, ax, ay, cx, cy)) continue;
      if (level_solid(lv, ax, ay) || (shut !== null && shut[ay * w + ax])) continue;
      d[ay * w + ax] = d[q[i]] + 1;
      q[qn++] = ay * w + ax;
    }
  }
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
  for (let d = SPOT_MIN; d <= SPOT_MAX; d++) {
    for (let k = 0; k < 3; k++) {
      const off = k === 0 ? 0 : k === 1 ? -1 : 1;
      if (can_stand_site(lv, reached, sx + off, sy + d)) front = 1;
      if (can_stand_site(lv, reached, sx - d, sy + off) || can_stand_site(lv, reached, sx + d, sy + off)) side = 1;
    }
  }
  return front && side ? 1 : 0;
}

function near_reached(lv, d, x, y) {
  const w = lv.grid.w;
  for (let k = 0; k < 5; k++) {
    const nx = x + NEAR_DX[k];
    const ny = y + NEAR_DY[k];
    if (nx >= 0 && ny >= 0 && nx < w && ny < lv.grid.h && d[ny * w + nx] >= 0) return 1;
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
  for (let s = 0; s < all.n; s++) {
    const x = all.x[s];
    const y = all.y[s];
    if (all.k[s] === SITE_LAND && !site_roomy(lv, x, y)) continue;
    if (!can_stand_near(lv, REACHED, x, y) || !has_spots(lv, REACHED, x, y)) continue;
    site_copy(keep, all, s);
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
    let n = 0;
    for (let j = 0; j < keep.n; j++) if (j === i || walk_both(i, j)) n += 1;
    if (n > best) { best = n; best_i = i; }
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

function site_copy(out, from, s) {
  out.k[out.n] = from.k[s];
  out.x[out.n] = from.x[s];
  out.y[out.n] = from.y[s];
  out.hollow[out.n] = from.hollow[s];
  out.id[out.n] = from.id[s];
  out.n += 1;
}
