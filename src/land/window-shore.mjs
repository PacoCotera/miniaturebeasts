// A window's shores and its coast (reference gen7/place.mjs lines 621-653, the stage marks 'shore', 'wide-water shore',
// 'majority+minFeature'
// and 'coast').
// land_win_shore(C, win)    a sand shore round every body of water, 1 to 3 tiles wide by the recipe's shore width and the noise (rule 4:
// one shore kind all
//                             round, so a beach is never partway along a shore); scree meets water only as sand
// land_win_wide(C, win)     beside wide water (a map cell of water that is no ford) the sand strip follows the wandering line of
// shore.mjs: 2 or 3 tiles of
// plain land (what walks stays what walks: sand walks as grass does). A function of the world tile alone, so every window lays
//                             the same land
//   land_win_smooth(win)      the majority pass and the minimum feature, over the whole window
// land_win_coast(C, win)    the sea's banks broken (where wide water lies near), then the coast band: a function of the world tile alone,
// so a place and
//                             its neighbour lay the same shore; its edges are the smoothed lines of land_coast_edges
// The window's terrain, its corner and (for the first) the shore widths are set by the stages before.
import { simplex_at } from './simplex.mjs';
import { num_round } from './num.mjs';
import { land_cell_idx } from './ctx-cells.mjs';
import { land_coast_edges } from './ctx-ways.mjs';
import { land_shore_value, land_sand_width, SHORE_NONE } from './shore.mjs';
import { land_inland } from './levels-coast.mjs';
import { land_majority, land_min_feature } from './passes.mjs';
import { land_break_banks } from './passes-2.mjs';
import { COAST_REACH } from './ctx-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { TV_DEEP, TV_WATER, TV_SAND, TV_GRASS, TV_SCRUB, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE, LAND_VALUES_NONE } from './terrain-k.mjs';
import {
  SHORE_REACH, SHORE_FAR, SAND_MIN, SAND_MAX, SAND_BASE, SAND_NOISE, SCREE_REACH, MAJORITY_ROUNDS, FEATURE_ROUNDS, COAST_GRASS,
} from './window-k.mjs';

const DIST_PLAIN = new Uint8Array(32);   // the grounds a shore's sand may lie on
for (const v of [TV_GRASS, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE]) DIST_PLAIN[v] = 1;
const WIDE_PLAIN = new Uint8Array(32);   // the grounds the wide-water shore's sand may lie on
for (const v of [TV_GRASS, TV_LITTER, TV_DRY, TV_TURF, TV_SCRUB, TV_SCREE]) WIDE_PLAIN[v] = 1;

// The 8 neighbours of the tile i that a shorter way reaches: their distance is the tile's plus 1, and they join the flood's queue at n.
// Answers the new length of the queue.
function flood_tile(win, i, n) {
  const { dist, list, W, H } = win;
  const x = i % W;
  const y = (i / W) | 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H) continue;
      const j = (y + dy) * W + x + dx;
      if (dist[j] > dist[i] + 1) {
        dist[j] = dist[i] + 1;
        list[n++] = j;
      }
    }
  }
  return n;
}

// The tiles' distance from water, to SHORE_REACH, into win.dist (SHORE_FAR where none reaches): a flood from every water tile.
function water_dist(win) {
  const { t, dist, list } = win;
  dist.fill(SHORE_FAR);
  let n = 0;
  for (let i = 0; i < win.W * win.H; i++) {
    if (t[i] === TV_WATER) {
      dist[i] = 0;
      list[n++] = i;
    }
  }
  for (let h = 0; h < n; h++) {
    if (dist[list[h]] < SHORE_REACH) n = flood_tile(win, list[h], n);
  }
}

// The sand a tile of the shore takes: the recipe's width, narrowed by the noise.
function sand_width(C, win, i) {
  const gx = win.gx0 + (i % win.W);
  const gy = win.gy0 + ((i / win.W) | 0);
  const share = win.shore[i] * (SAND_BASE + SAND_NOISE * (0.5 + 0.5 * simplex_at(C.nS, gx, gy)));
  return Math.max(SAND_MIN, Math.min(SAND_MAX, num_round(share)));
}

export function land_win_shore(C, win) {
  water_dist(win);
  const { t, dist } = win;
  for (let i = 0; i < win.W * win.H; i++) {
    if (t[i] === TV_SCREE && dist[i] <= SCREE_REACH) {
      t[i] = TV_SAND;
      continue;
    }
    if (!win.shore[i] || dist[i] === 0 || dist[i] > SHORE_REACH) continue;
    if (dist[i] <= sand_width(C, win, i) && DIST_PLAIN[t[i]] === 1) t[i] = TV_SAND;
  }
}

// 1 when the tile lies in the wide-water shore's sand: 0 or less from the wandering line, and less than the sand's width past it.
function wide_sand(C, win, gx, gy) {
  const code = land_shore_value(C, gx, gy, win.sv);
  if (code === SHORE_NONE) return false;
  const v = win.sv[0];
  return v <= 0 && v > -land_sand_width(C, gx, gy);
}

export function land_win_wide(C, win) {
  for (let i = 0; i < win.W * win.H; i++) {
    if (WIDE_PLAIN[win.t[i]] === 0) continue;
    const gx = win.gx0 + (i % win.W);
    const gy = win.gy0 + ((i / win.W) | 0);
    const ci = land_cell_idx(Math.floor(gx / CW), Math.floor(gy / CH));
    // the coast band is its own; a ford cell keeps its shallows
    if (!C.nearC[ci] || C.fordC[ci] || land_inland(gx, gy) < COAST_REACH) continue;  
    if (wide_sand(C, win, gx, gy)) win.t[i] = TV_SAND;
  }
}

export function land_win_smooth(win) {
  land_majority(win.t, win.W, win.H, MAJORITY_ROUNDS, win.K.w);
  land_min_feature(win.t, win.W, win.H, LAND_VALUES_NONE, LAND_VALUES_NONE, FEATURE_ROUNDS, false, null, null, win.K.w);
}

// win.sea: 1 on a tile of the wandering line's sea (a value past 0 that is no deep water).
function sea_mask(C, win) {
  for (let i = 0; i < win.W * win.H; i++) {
    const code = land_shore_value(C, win.gx0 + (i % win.W), win.gy0 + ((i / win.W) | 0), win.sv);
    win.sea[i] = code !== SHORE_NONE && win.sv[0] > 0 && win.sv[0] !== Infinity ? 1 : 0;
  }
}

export function land_win_coast(C, win) {
  if (C.any_near) {
    sea_mask(C, win);
    land_break_banks(win.t, win.W, win.H, win.sea);
  }
  for (let i = 0; i < win.W * win.H; i++) {
    const gx = win.gx0 + (i % win.W);
    const gy = win.gy0 + ((i / win.W) | 0);
    const d = land_inland(gx, gy);
    if (d >= COAST_REACH) continue;
    land_coast_edges(C, gx, gy, win.edges);
    const e = win.edges;
    win.t[i] = d < e[0] ? TV_DEEP : d < e[1] ? TV_WATER : d < e[2] ? TV_SAND : d < e[2] + COAST_GRASS ? TV_GRASS : win.t[i];
  }
}
