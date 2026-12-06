// The sector of a place (reference gen7/place.mjs:1256-1385 sectorOf, gen7/world7.mjs:24-43 sectorOfRegion): what the reach view paints,
// made from the realm alone before any place is built.
// A place is 4 x 4 blocks of 6 x 7 tiles. A block holds a ground class (sector-ground.mjs) and a level bit: the height field at the
// block's centre tile against the realm's edited raising height (a water block is low). The lines, marks, destinations and ramps are
// sector-lines.mjs; the constants are sector-k.mjs.
//   land_sector_arrays(ctx)                   the sector's scratch and cache on the context record ctx (the one line of ctx.mjs); the
//                                             cache's tags, sec_tags, are made by ctx.mjs
//   land_sector_new()                         the record of one sector (sector-lines.mjs)
//   land_sector(ctx, cell_x, cell_y, out)     the sector of the world cell into out (the reference's sectorOf)
//   land_sector_region_new()                  the record of a region's sectors
//   land_sector_region(ctx, ax, ay, region)   the sector of every cell of the region at slot (ax, ay) into region (the reference's
//                                             sectorOfRegion with every cell): per cell 16 blocks (cls, lv) and the lines, marks,
//                                             destinations and ramps with the cell they are in; positions in tiles from the region's corner
// The cache of the counts is SEC_SLOTS slots (ctx-k.mjs), each SEC_NB blocks of 6 + 1 + 1 + 1 bytes: 64 slots of 144 bytes, 9,216 bytes;
// its tags 512 bytes.
import { MW, MH } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { land_fields_at } from './realm-fields.mjs';
import { land_inland } from './levels-coast.mjs';
import { land_cell_idx } from './ctx-cells.mjs';
import { NC } from './region-k.mjs';
import { land_sector_ground_arrays, sector_classes } from './sector-ground.mjs';
import {
  land_sector_new, land_sector_lines_arrays, sector_trails, sector_streams, sector_marks, sector_dest, sector_ramps,
} from './sector-lines.mjs';
import {
  SEC_BX, SEC_BY, SEC_NX, SEC_NY, SEC_NB, SEC_CENTRE, SEC_COAST_AT, SEC_COAST_FROM, SEC_COAST_STEP, SEC_ONE, SEC_WATER, SEC_CLASS_MASK,
  SEC_PTS, SEC_REGION_LINES, SEC_REGION_MARKS, SEC_REGION_DESTS, SEC_REGION_RAMPS,
} from './sector-k.mjs';

export { land_sector_new };

export function land_sector_arrays(ctx) {
  land_sector_ground_arrays(ctx);
  land_sector_lines_arrays(ctx);
}

// The edited raising height at the tile's place: the four cells round it, blended.
function raising_height(ctx, gx, gy) {
  const east = (gx + 0.5) / CW - 0.5;
  const south = (gy + 0.5) / CH - 0.5;
  const left = Math.floor(east);
  const top = Math.floor(south);
  const across = east - left;
  const down = south - top;
  const e0 = ctx.W.realm.e0;
  return e0[land_cell_idx(left, top)] * (1 - across) * (1 - down) + e0[land_cell_idx(left + 1, top)] * across * (1 - down)
    + e0[land_cell_idx(left, top + 1)] * (1 - across) * down + e0[land_cell_idx(left + 1, top + 1)] * across * down;
}

// The coast raises the height a block needs: nothing at SEC_COAST_AT tiles in from the border line, more the closer to it (no more than
// at SEC_COAST_FROM). In 65,536ths of height.
function coast_sink(inland) {
  return inland >= SEC_COAST_AT ? 0 : Math.floor(((SEC_COAST_AT - Math.max(inland, SEC_COAST_FROM)) * SEC_COAST_STEP) / 10);
}

// The level bit of a block: the height at its centre tile, as the place's own field holds it (single precision), against the raising
// height. The reference rounds the difference to 65,536ths and adds the coast's allowance (Math.round(level) - sink >= 0); the sink is
// whole, so that holds exactly where level >= sink - 0.5, and the rounding is not made.
function level_bit(ctx, cell_x, cell_y, block_x, block_y) {
  const gx = cell_x * CW + block_x * SEC_BX + SEC_CENTRE;
  const gy = cell_y * CH + block_y * SEC_BY + SEC_CENTRE;
  land_fields_at(ctx.T.f, (gx + 0.5) / CW - 0.5, (gy + 0.5) / CH - 0.5, ctx.sec_fields);
  const level = (Math.fround(ctx.sec_fields.height) - raising_height(ctx, gx, gy)) * SEC_ONE;
  return level >= coast_sink(land_inland(gx, gy)) - 0.5 ? 1 : 0;
}

export function land_sector(ctx, cell_x, cell_y, out) {
  out.nl = 0;
  out.nm = 0;
  out.nd = 0;
  out.nr = 0;
  out.over = 0;
  sector_trails(ctx, out, cell_x, cell_y);
  for (let block_y = 0; block_y < SEC_NY; block_y++) {
    for (let block_x = 0; block_x < SEC_NX; block_x++) {
      out.lv[block_y * SEC_NX + block_x] = level_bit(ctx, cell_x, cell_y, block_x, block_y);
    }
  }
  sector_classes(ctx, out, cell_x, cell_y);
  for (let block = 0; block < SEC_NB; block++) if ((out.cls[block] & SEC_CLASS_MASK) === SEC_WATER) out.lv[block] = 0;
  sector_streams(ctx, out, cell_x, cell_y);
  sector_marks(ctx, out, cell_x, cell_y);
  sector_dest(ctx, out, cell_x, cell_y);
  sector_ramps(ctx, out, cell_x, cell_y);
}

export function land_sector_region_new() {
  return {
    sec: land_sector_new(), cls: new Uint8Array(NC * SEC_NB), lv: new Uint8Array(NC * SEC_NB),
    nl: 0, l_cell: new Int16Array(SEC_REGION_LINES), l_kind: new Uint8Array(SEC_REGION_LINES), l_n: new Uint8Array(SEC_REGION_LINES),
    l_pts: new Float64Array(SEC_REGION_LINES * SEC_PTS),
    nm: 0, m_cell: new Int16Array(SEC_REGION_MARKS), m_kind: new Uint8Array(SEC_REGION_MARKS), m_x: new Int32Array(SEC_REGION_MARKS),
    m_y: new Int32Array(SEC_REGION_MARKS), m_ax: new Uint8Array(SEC_REGION_MARKS),
    nd: 0, d_cell: new Int16Array(SEC_REGION_DESTS), d_kind: new Uint8Array(SEC_REGION_DESTS),
    nr: 0, r_cell: new Int16Array(SEC_REGION_RAMPS), r_x: new Float64Array(SEC_REGION_RAMPS), r_y: new Float64Array(SEC_REGION_RAMPS),
    r_hia: new Uint8Array(SEC_REGION_RAMPS),
    over: 0,
  };
}

// The cell's lines into the region's list, their positions from the region's corner (origin_x, origin_y).
function lines_into(region, cell, origin_x, origin_y) {
  const out = region.sec;
  for (let line = 0; line < out.nl; line++) {
    if (region.nl === SEC_REGION_LINES) {
      region.over++;
      continue;
    }
    const at = region.nl++;
    region.l_cell[at] = cell;
    region.l_kind[at] = out.l_kind[line];
    region.l_n[at] = out.l_n[line];
    for (let pt = 0; pt < out.l_n[line]; pt++) {
      region.l_pts[at * SEC_PTS + pt] = out.l_pts[line * SEC_PTS + pt] - (pt & 1 ? origin_y : origin_x);
    }
  }
}

// The cell's marks, positions from the region's corner.
function marks_into(region, cell, origin_x, origin_y) {
  const out = region.sec;
  for (let mark = 0; mark < out.nm; mark++) {
    if (region.nm === SEC_REGION_MARKS) {
      region.over++;
      continue;
    }
    const at = region.nm++;
    region.m_cell[at] = cell;
    region.m_kind[at] = out.m_kind[mark];
    region.m_x[at] = out.m_x[mark] - origin_x;
    region.m_y[at] = out.m_y[mark] - origin_y;
    region.m_ax[at] = out.m_ax[mark];
  }
}

// The cell's destinations.
function dests_into(region, cell) {
  const out = region.sec;
  for (let dest = 0; dest < out.nd; dest++) {
    if (region.nd === SEC_REGION_DESTS) {
      region.over++;
      continue;
    }
    region.d_cell[region.nd] = cell;
    region.d_kind[region.nd++] = out.d_kind[dest];
  }
}

// The cell's ramps, positions from the region's corner.
function ramps_into(region, cell, origin_x, origin_y) {
  const out = region.sec;
  for (let ramp = 0; ramp < out.nr; ramp++) {
    if (region.nr === SEC_REGION_RAMPS) {
      region.over++;
      continue;
    }
    const at = region.nr++;
    region.r_cell[at] = cell;
    region.r_x[at] = out.r_x[ramp] - origin_x;
    region.r_y[at] = out.r_y[ramp] - origin_y;
    region.r_hia[at] = out.r_hia[ramp];
  }
}

export function land_sector_region(ctx, ax, ay, region) {
  const origin_x = ax * MW * CW;
  const origin_y = ay * MH * CH;
  region.nl = 0;
  region.nm = 0;
  region.nd = 0;
  region.nr = 0;
  region.over = 0;
  for (let cell = 0; cell < NC; cell++) {
    land_sector(ctx, ax * MW + (cell % MW), ay * MH + Math.floor(cell / MW), region.sec);
    region.cls.set(region.sec.cls, cell * SEC_NB);
    region.lv.set(region.sec.lv, cell * SEC_NB);
    lines_into(region, cell, origin_x, origin_y);
    marks_into(region, cell, origin_x, origin_y);
    dests_into(region, cell);
    ramps_into(region, cell, origin_x, origin_y);
    region.over += region.sec.over;
  }
}
