// The levels of one cell (gen7/levels.mjs:1283-1374: levelCell, tileLevel, loweredAt, raised, findWayup, checkSite, pocketWayups,
// bankWayups, windowInfo): the 24 x 28 level of each tile of a cell, made by the land pipeline over the cell's window, and the ways up read
// off it.
// The record V holds everything: the levels of rewrite-land-levels-1 (V.L, its q and wet caches), the realm's land codes and fords, the
// stairs and their sites, the terraced field, the part tables of the banks, the two windows and every cache, all fixed tables. A cache
// never
// changes an answer (land_lv_new(rule, 1) makes the small sizes the checker's second run reads).
//   land_lv_new(rule, small)                    the record; rule is the land rule's JSON (baked/land-rules/land-rule.json); small: 1 for
//   the
//                                               small caches
//   land_lv_set(V, seed, realm, stairs, n)      a realm: realm has land, ford, M, e0 (arrays of RW * RH, as land_realm makes them), stairs
//                                               [{ X, Y, port }]; every cache is emptied
//   land_level_cell(V, X, Y)                    the base of the cell's 24 x 28 levels in V.cell_r (0 outside the realm); good until the
//   next
//                                               call that makes a cell
//   land_tile_level(V, gx, gy)                  a world tile's level (0 at and beyond the realm's rim)
//   land_lowered_at(V, gx, gy)                  a tile the field puts above the lowest level that the passes left low
//   land_raised(V, gx, gy)                      level 1 or more, and at least RAISE_OFF tiles from the border line
//   land_find_wayup(V, ax, ay, port, k, out)    the way up of the realm's stair on the edge under cell (ax, ay) as the passes left it, 2
//   wide: 1
//                                               and out[0] = x, out[1] = y (world tiles), else 0; k the level it must stand over
//   land_pocket_wayups(V, X, Y, out)            the pocket stairs the land rule made in the cell's window that stand: n, out.x[], out.y[]
//   land_bank_wayups(V, X, Y, out)              the earth banks that stand likewise (the page draws them undug and blocks them)
//   land_wayups_new()                           a list for the two above
//   land_window_info(V, X, Y)                   the window made again: its sites (V.win[0].info, slot 0: x, y, real, bank)
import { CW, CH, CELL_TILES, WTW, WTH, RAISE_OFF } from './levels-k.mjs';
import { RW, RH, NR } from './realm-k.mjs';
import { land_inland } from './levels-coast.mjs';
import { land_levels_new, land_levels_set, land_levels_wet, land_q_cell } from './levels-field.mjs';
import { raster_foot_room } from './levels-raster-pat.mjs';
import { raster_comps_new } from './levels-raster-walk.mjs';
import { raster_new } from './levels-raster.mjs';
import { LIM_BIG, LIM_SMALL, SITES_MAX, WAYUP_K } from './levels-window-k.mjs';
import { cmap_new, cmap_find, cmap_add, cmap_clear, in_realm, sitelist_new } from './levels-window-cmap.mjs';
import { field_arrays, field_seed } from './levels-window-field.mjs';
import { sites_arrays, sites_set, site_of, site_find } from './levels-sites.mjs';
import { piece_arrays } from './levels-sites-piece.mjs';
import { banks_init, banks_reset } from './levels-banks.mjs';
import { win_new, win_make } from './levels-window.mjs';

export function land_lv_new(rule, small) {
  const lim = small ? LIM_SMALL : LIM_BIG;
  const W = (2 * rule.window + 1) * CW;
  const H = (2 * rule.window + 1) * CH;
  const V = {
    rule, lim, L: land_levels_new(small ? 64 : 4000), land: null, ford: null, seed: 0, over: 0,
    S: raster_new(W, H), C: raster_comps_new(W * H), bbox: new Int32Array(4), eb: new Int32Array(4), win: [null, null],
        hook_window: win_make,
    cells: cmap_new(lim.cells), cell_r: new Uint8Array((lim.cells + 2) * CELL_TILES), cell_pk: sitelist_new(lim.cells + 2),
    cell_bk: sitelist_new(lim.cells + 2),
    wy_state: new Uint8Array(WAYUP_K * NR), wy_x: new Int32Array(WAYUP_K * NR), wy_y: new Int32Array(WAYUP_K * NR),
  };
  field_arrays(V);
  sites_arrays(V);
  piece_arrays(V);
  banks_init(V);
  V.win[0] = win_new(V);
  V.win[1] = win_new(V);
  return V;
}

export function land_lv_set(V, seed, realm, stairs, n) {
  V.seed = seed;
  V.land = realm.land;
  V.ford = realm.ford;
  V.over = 0;
  land_levels_set(V.L, seed, realm.e0, stairs, n, V.rule);
  land_levels_wet(V.L, realm.land, realm.ford, realm.M);
  sites_set(V, stairs, n);
  field_seed(V, seed);
  cmap_clear(V.cells);
  cmap_clear(V.nbw);
  cmap_clear(V.nbl);
  cmap_clear(V.pkr);
  cmap_clear(V.banks);
  cmap_clear(V.pw);
  banks_reset(V);
  V.wy_state.fill(0);
}

// The window of the cell with banks, made again (the tools read its sites).
export function land_window_info(V, X, Y) {
  win_make(V, 0, X, Y);
  return V.win[0].info;
}

// The sites of the window that are not the realm's, or that are banks, lying within the cell and its ring: kept for the ways up.
function cell_lists(V, slot, X, Y) {
  const I = V.win[0].info;
  const P = V.cell_pk;
  const B = V.cell_bk;
  let np = 0;
  let nb = 0;
  for (let k = 0; k < I.n[0]; k++) {
    const x = I.x[k];
    const y = I.y[k];
    if (x < X * CW - 2 || x >= (X + 1) * CW + 2 || y < Y * CH - 3 || y >= (Y + 1) * CH + 3) continue;
    if (!I.real[k]) {
      P.x[slot * SITES_MAX + np] = x;
      P.y[slot * SITES_MAX + np++] = y;
    }
    if (I.bank[k]) {
      B.x[slot * SITES_MAX + nb] = x;
      B.y[slot * SITES_MAX + nb++] = y;
    }
  }
  P.n[slot] = np;
  B.n[slot] = nb;
}

export function land_level_cell(V, X, Y) {
  const hit = cmap_find(V.cells, X, Y);
  if (hit >= 0) return hit * CELL_TILES;
  const inside = in_realm(X, Y);
  if (inside) win_make(V, 0, X, Y);
  const slot = cmap_add(V.cells, X, Y);
  const base = slot * CELL_TILES;
  V.cell_pk.n[slot] = 0;
  V.cell_bk.n[slot] = 0;
  V.cell_r.fill(0, base, base + CELL_TILES);
  if (!inside) return base;
  const w = V.win[0];
  const o = V.rule.window;
  for (let ty = 0; ty < CH; ty++) {
    for (let tx = 0; tx < CW; tx++) V.cell_r[base + ty * CW + tx] = w.out[(o * CH + ty) * w.W + o * CW + tx];
  }
  cell_lists(V, slot, X, Y);
  return base;
}

export function land_tile_level(V, gx, gy) {
  if (gx < 0 || gy < 0 || gx >= WTW || gy >= WTH) return 0;
  const X = Math.floor(gx / CW);
  const Y = Math.floor(gy / CH);
  return V.cell_r[land_level_cell(V, X, Y) + (gy - Y * CH) * CW + gx - X * CW];
}

export function land_lowered_at(V, gx, gy) {
  if (gx < 0 || gy < 0 || gx >= WTW || gy >= WTH || land_inland(gx, gy) < RAISE_OFF) return false;
  const X = Math.floor(gx / CW);
  const Y = Math.floor(gy / CH);
  const k = (gy - Y * CH) * CW + gx - X * CW;
  if (V.cell_r[land_level_cell(V, X, Y) + k] !== 0) return false;
  return V.L.q[land_q_cell(V.L, X, Y) + k] >= V.rule.levels[0];
}

export function land_raised(V, gx, gy) {
  return land_inland(gx, gy) >= RAISE_OFF && land_tile_level(V, gx, gy) >= 1;
}

// Raised above level k at a tile.
function over_k(V, x, y, k) {
  return land_inland(x, y) >= RAISE_OFF && land_tile_level(V, x, y) > k;
}

function is_lip(V, x, y, k) {
  return over_k(V, x, y, k) && !over_k(V, x, y + 1, k);
}

// A way up at the world tiles (x, y), 2 wide: two lip tiles, a lip tile each side, 3 raised rows above, faceRows + 1 low rows below.
function lips_four(V, x, y, k) {
  return is_lip(V, x, y, k) && is_lip(V, x + 1, y, k) && is_lip(V, x - 1, y, k) && is_lip(V, x + 2, y, k);
}

function check_site(V, x, y, k) {
  if (!lips_four(V, x, y, k)) return false;
  for (let j = 1; j <= 3; j++) if (!over_k(V, x, y - j, k) || !over_k(V, x + 1, y - j, k)) return false;
  const foot = raster_foot_room(V.rule.faceRows);
  for (let j = 1; j <= foot; j++) if (over_k(V, x, y + j, k) || over_k(V, x + 1, y + j, k)) return false;
  return true;
}

export function land_find_wayup(V, ax, ay, port, k, out) {
  const kept = k < WAYUP_K && in_realm(ax, ay);
  const at = k * NR + ay * RW + ax;
  if (kept && V.wy_state[at]) {
    out[0] = V.wy_x[at];
    out[1] = V.wy_y[at];
    return V.wy_state[at] === 2 ? 1 : 0;
  }
  const st = site_find(V, ax, ay);
  let found = false;
  if (st >= 0) {
    site_of(V, st);
    found = check_site(V, V.st_x0[st] + 2, V.st_lip[st], k);
    out[0] = V.st_x0[st] + 2;
    out[1] = V.st_lip[st];
  }
  if (kept) {
    V.wy_state[at] = found ? 2 : 1;
    V.wy_x[at] = out[0];
    V.wy_y[at] = out[1];
  }
  return found ? 1 : 0;
}

export function land_wayups_new() {
  return { n: 0, x: new Int32Array(SITES_MAX), y: new Int32Array(SITES_MAX), tx: new Int32Array(SITES_MAX), ty: new Int32Array(SITES_MAX) };
}

// The listed sites of the cell that stand as ways up, in world tiles. The list is copied first: the checks read other cells, which may
// take the cell's slot in a small cache.
function wayups_of(V, list, X, Y, out) {
  const slot = land_level_cell(V, X, Y) / CELL_TILES;
  const n = list.n[slot];
  for (let k = 0; k < n; k++) {
    out.tx[k] = list.x[slot * SITES_MAX + k];
    out.ty[k] = list.y[slot * SITES_MAX + k];
  }
  out.n = 0;
  for (let k = 0; k < n; k++) {
    if (!check_site(V, out.tx[k], out.ty[k], 0)) continue;
    out.x[out.n] = out.tx[k];
    out.y[out.n++] = out.ty[k];
  }
  return out.n;
}

export function land_pocket_wayups(V, X, Y, out) {
  return wayups_of(V, V.cell_pk, X, Y, out);
}

export function land_bank_wayups(V, X, Y, out) {
  return wayups_of(V, V.cell_bk, X, Y, out);
}
