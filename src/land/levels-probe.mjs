// The realm's edge probe (gen7/levels.mjs:879, 1309-1342): reads the height field and the wet field on the strip of tiles each side of an
// edge, before any pass, never a place. The roads and the region ask it of the edges a trail or a bridge uses; it needs the levels record
// of rewrite-land-levels-1 (land_levels_new + land_levels_set + land_levels_wet) and nothing else.
//   land_wet_flag(L, gx, gy)                       the tile is water the land holds low (the rule holds water, 14 tiles in from the border)
//   land_edge_rows(L, ax, ay, bx, by, need, deep, want)   rows along the edge between the cells A and B (B east or south of A) where the
//                                                   `deep` tiles each side are dry and on the level `want` (0 low, 1 raised); `need` rows
//                                                   are
//                                                   enough (counted by two, from the middle outwards); deep 2 and want 0 are the roads' own
//   land_bank_rows(L, ax, ay, bx, by, need, deep)  a bridge's two banks: rows where the `deep` tiles each side are dry and low on both
import { CW, CH, RAISE_OFF, WET_REACH } from './levels-k.mjs';
import { land_inland } from './levels-coast.mjs';
import { land_q_at_least, land_wet_cell } from './levels-field.mjs';

// The reference's landWet: the cell's wet flag, where the rule holds water and the tile is inland enough.
export function land_wet_flag(L, gx, gy) {
  if (L.rule.holdWater === 0 || land_inland(gx, gy) < WET_REACH) return false;
  const X = Math.floor(gx / CW);
  const Y = Math.floor(gy / CH);
  return L.wet[land_wet_cell(L, X, Y) + (gy - Y * CH) * CW + gx - X * CW] === 1;
}

// 1 when the field puts the tile above the first level and it is not on the coast's rim.
function level_of(L, gx, gy, th) {
  return land_inland(gx, gy) >= RAISE_OFF && land_q_at_least(L, gx, gy, th) ? 1 : 0;
}

// One row (or column) t of the strip is good: the deep tiles of both sides are dry and on the level want.
function edge_row_good(L, ax, ay, bx, by, t, deep, want) {
  const east = bx > ax;
  const th = L.rule.levels[0];
  for (let i = 0; i < deep; i++) {
    for (let side = 0; side < 2; side++) {
      const gx = east ? (side ? bx * CW + i : bx * CW - 1 - i) : ax * CW + t;
      const gy = east ? ay * CH + t : side ? by * CH + i : by * CH - 1 - i;
      if (land_wet_flag(L, gx, gy)) return false;
      if (level_of(L, gx, gy, th) !== want) return false;
    }
  }
  return true;
}

export function land_edge_rows(L, ax, ay, bx, by, need, deep, want) {
  const n = bx > ax ? CH : CW;
  let rows = 0;
  for (let s = 0; s < n && rows < need; s++) {
    const t = (s & 1 ? -1 : 1) * ((s + 1) >> 1) * 2 + (n >> 1);
    if (t < 0 || t >= n) continue;
    if (edge_row_good(L, ax, ay, bx, by, t, deep, want)) rows += 2;
  }
  return rows;
}

// A tile of a bank: dry and low.
function bank_low(L, gx, gy, th) {
  return !(land_inland(gx, gy) >= RAISE_OFF && land_q_at_least(L, gx, gy, th)) && !land_wet_flag(L, gx, gy);
}

function bank_row_good(L, lx, ly, hx, hy, east, t, deep) {
  const th = L.rule.levels[0];
  for (let i = 0; i < deep; i++) {
    const g1x = east ? (lx + 1) * CW - 1 - i : lx * CW + t;
    const g1y = east ? ly * CH + t : (ly + 1) * CH - 1 - i;
    const g2x = east ? hx * CW + i : hx * CW + t;
    const g2y = east ? hy * CH + t : hy * CH + i;
    if (!bank_low(L, g1x, g1y, th) || !bank_low(L, g2x, g2y, th)) return false;
  }
  return true;
}

export function land_bank_rows(L, ax, ay, bx, by, need, deep) {
  const east = bx !== ax;
  const n = east ? CH : CW;
  const swap = east ? bx < ax : by < ay;
  const lx = swap ? bx : ax;
  const ly = swap ? by : ay;
  const hx = swap ? ax : bx;
  const hy = swap ? ay : by;
  let rows = 0;
  for (let t = 0; t < n && rows < need; t++) if (bank_row_good(L, lx, ly, hx, hy, east, t, deep)) rows++;
  return rows;
}
