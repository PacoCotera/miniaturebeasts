// The layout's slab (reference: gen7/adapt7.mjs, the slab block): about one place in five lays one pushable slab (feat kind 's'), under the
// old rule: a free tile beyond, a tile to stand on, water or cliff on at most one side.
// What lies under is seeded by the land and never empty: a pod about one time in three, else a material (Essence) or a find (Data).
// The sort of the candidates is a stable insertion sort of this file (rewrite-land-num-1's num_sort had not landed): the reference's sort
// is stable, so equal scores keep the scan order.
import { dice_draw_isi, dice_draw_isiii } from '../rules/dice.mjs';
import { LAND_W, LAND_H, LAND_NP, T_BLOCK, T_WATER, T_DEEP, T_CLIFF, T_CWALL, T_ISLE, T_WADE, T_STEP, SLAB_EVERY } from './layout-k.mjs';
import { spots_ok_at, spots_used_add } from './layout-spots.mjs';
import { reach_flood, reach_runs, pts_new, pts_add } from './layout-reach.mjs';

const DX = [1, -1, 0, 0];
const DY = [0, 0, 1, -1];

// the indexes of cs sorted from the greatest score down; equal scores keep their order
export function slab_sort(cs, n) {
  const idx = new Int32Array(n);
  for (let a = 0; a < n; a++) {
    let b = a - 1;
    while (b >= 0 && cs[idx[b]] < cs[a]) { idx[b + 1] = idx[b]; b--; }
    idx[b + 1] = a;
  }
  return idx;
}

function wet_tile(t) {
  return t === T_WATER || t === T_DEEP || t === T_CLIFF || t === T_CWALL || t === T_ISLE || t === T_WADE;
}

function pod_at(c, x, y) {
  for (let k = 0; k < c.podSlots.length; k++) if (c.podSlots[k].x === x && c.podSlots[k].y === y) return true;
  return false;
}

// a free tile beyond the slab
function slab_free(c, x, y) {
  const i = y * LAND_W + x;
  return x >= 1 && y >= 1 && x < LAND_W - 1 && y < LAND_H - 1 && !T_BLOCK[c.tiles[i]] && c.tiles[i] !== T_STEP && !c.taken[i] && !pod_at(c, x, y);
}

// a tile the pawn can stand on to push
function slab_stand(c, x, y) {
  const i = y * LAND_W + x;
  return x >= 0 && y >= 0 && x < LAND_W && y < LAND_H && c.ground[i] && c.reach[i] && !T_BLOCK[c.tiles[i]] && !c.taken[i];
}

function slab_sides_ok(c, x, y) {
  let wet = 0, push = false;
  for (let k = 0; k < 4; k++) {
    if (wet_tile(c.tiles[(y + DY[k]) * LAND_W + x + DX[k]])) wet++;
    if (slab_free(c, x + DX[k], y + DY[k]) && slab_stand(c, x - DX[k], y - DY[k])) push = true;
  }
  return wet <= 1 && push;
}

function slab_fits(c, x, y, strikeAt) {
  const i = y * LAND_W + x;
  return x >= 2 && y >= 2 && x < LAND_W - 2 && y < LAND_H - 2 && spots_ok_at(c, x, y, true) && !strikeAt[i]
    && Math.abs(x - c.spawnX) + Math.abs(y - c.spawnY) >= 4 && slab_sides_ok(c, x, y);
}

// fits() also needs the slab tile solid to leave compId's reach whole (a slab in a one-wide way would split the walk from a way in): the
// same flood as compId's, the slab tile shut
function slab_whole(c, sx, sy) {
  const seen = new Uint8Array(LAND_NP), shut = sy * LAND_W + sx, runs = reach_runs(c, 0), pts = pts_new(runs.n + 1);
  if (c.spawnY * LAND_W + c.spawnX !== shut) pts_add(pts, c.spawnX, c.spawnY);
  for (let k = 0; k < runs.n; k++) if (runs.y[k] * LAND_W + runs.x[k] !== shut) pts_add(pts, runs.x[k], runs.y[k]);
  reach_flood(c, seen, 1, pts, null, shut, true);
  for (let i = 0; i < LAND_NP; i++) if (c.compId[i] && i !== shut && !seen[i]) return false;
  return true;
}

// the tiles a strike mark holds: a strike's tile is never a slab's
function strike_tiles(c) {
  const at = new Uint8Array(LAND_NP), list = c.ir.strikes;
  for (let k = 0; k < list.length; k++) {
    const i = (list[k].y - 1) * LAND_W + list[k].x - 1;
    if (i >= 0 && i < LAND_NP) at[i] = 1;
  }
  return at;
}

// the best-scoring tile whose slab leaves the walk whole, the next best when one fails; -1 when none
function slab_best(c) {
  const strikeAt = strike_tiles(c), cx = [], cy = [], cs = [];
  for (let y = 0; y < LAND_H; y++) for (let x = 0; x < LAND_W; x++) {
    if (!slab_fits(c, x, y, strikeAt)) continue;
    cx.push(x);
    cy.push(y);
    cs.push(dice_draw_isiii(c.o.seed, 'slab7at', c.o.cell, x, y));
  }
  const idx = slab_sort(cs, cs.length);
  for (let k = 0; k < idx.length; k++) if (slab_whole(c, cx[idx[k]], cy[idx[k]])) return cy[idx[k]] * LAND_W + cx[idx[k]];
  return -1;
}

export function slab_place(c) {
  if (dice_draw_isi(c.o.seed, 'slab7', c.o.cell) % SLAB_EVERY !== 0) return;
  const best = slab_best(c);
  if (best < 0) return;
  const u = dice_draw_isi(c.o.seed, 'slab7under', c.o.cell) % 3;
  const under = u === 0 ? 'pod' : dice_draw_isi(c.o.seed, 'slab7mat', c.o.cell) % 2 ? 'mat' : 'find';
  c.feats.push({ id: 's0', kind: 's', x: best % LAND_W, y: (best / LAND_W) | 0, under });
  spots_used_add(c, best);
  c.taken[best] = 1;
}
