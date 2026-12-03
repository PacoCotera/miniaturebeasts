// The ground of a sector's blocks (reference gen7/place.mjs:1263-1329: secCount, secGround, segDist): the class of every block of 6 x 7
// tiles, made from the realm's fields and the
// biome's recipe, before any place is built.
//   land_sector_ground_arrays(ctx)   the scratch and the cache of the counts, made once on the context record ctx (ctx.sec_*; sec_tags is
//   made by ctx.mjs)
//   sector_counts(ctx, cell_x, cell_y)   the base of the cell's counts in the cache: sec_cnt (6 a block), sec_deep, sec_thick, sec_core
//   (1 a block), each scaled to the block's 42 tiles;
//                                    a cache of SEC_SLOTS slots by the cell's key, so the base is good until the next call that makes
//                                    another cell
//   sector_classes(ctx, out, cell_x, cell_y)  the class of every block into out.cls: the majority of the block's pre-pass ground, claimed
//   only at SEC_MIN[class] of its 42 tiles. It
//                                    reads out.cls (the level bits) and the trail lines already in out
// Only every SEC_STEP-th tile in each direction is read; the counts are scaled back to the block's 42 tiles. The class of a tile is
// `ground_tile`, the same fields and recipe as the
// window's ground (window-ground.mjs) but from the fields of the realm at the tile and no place's passes.
import { ATLAS, MW, MH } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { simplex_at } from './simplex.mjs';
import { land_fields_at } from './realm-fields.mjs';
import { land_inland } from './levels-coast.mjs';
import { land_coast_edges } from './ctx-ways.mjs';
import { land_tile_field } from './ctx-fields.mjs';
import { cell_key, cache_slot } from './levels-field-tile.mjs';
import { land_cell_idx } from './ctx-cells.mjs';
import {
  land_recipe_at, SAND_AT, GROUND_KEYS, GR_ROCK_ADD, GR_SCRUB_AT, GR_SCRUB_NOISE, GR_THICKET_AT, GR_WATER_AT, GR_LITTER_AT, GR_CHAN,
  GR_MASK, GR_DRY, GR_TURF,
} from './ground.mjs';
import {
  TV_DEEP, TV_WATER, TV_SAND, TV_THICKET, TV_SCRUB, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE, TV_GRASS,
} from './terrain-k.mjs';
import { LITTER_NONE, LITTER_FLOOR, CHAN_MIN } from './window-k.mjs';
import { COAST_REACH, SEC_SLOTS } from './ctx-k.mjs';
import {
  SEC_BX, SEC_BY, SEC_NX, SEC_NB, SEC_TILES, SEC_CLASSES, SEC_CLS, SEC_MIN, SEC_LANE, SEC_WT, SEC_TH, SEC_STEP, SEC_FIRST, SEC_LX, SEC_LY,
  SEC_WATER, SEC_THICKET, SEC_DEEP, SEC_PTS, SL_TRAIL,
} from './sector-k.mjs';

export function land_sector_ground_arrays(ctx) {
  ctx.sec_cnt = new Uint8Array(SEC_SLOTS * SEC_NB * SEC_CLASSES);
  ctx.sec_deep = new Uint8Array(SEC_SLOTS * SEC_NB);
  ctx.sec_thick = new Uint8Array(SEC_SLOTS * SEC_NB);
  ctx.sec_core = new Uint8Array(SEC_SLOTS * SEC_NB);
  ctx.sec_raw = new Uint8Array(SEC_NB * SEC_CLASSES);
  ctx.sec_deep_raw = new Uint8Array(SEC_NB);
  ctx.sec_thick_raw = new Uint8Array(SEC_NB);
  ctx.sec_core_raw = new Uint8Array(SEC_NB);
  ctx.sec_seen = new Uint8Array(SEC_NB);
  ctx.sec_wet = new Uint8Array(SEC_LX * SEC_LY);
  ctx.sec_eff = new Float32Array(SEC_CLASSES);
  ctx.sec_rec = new Float64Array(GROUND_KEYS);
  ctx.sec_edges = new Int32Array(3);
  ctx.sec_fields = { height: 0, temperature: 0, humidity: 0, wildness: 0, rockiness: 0 };
  ctx.sec_cell = new Int32Array(3);
}

// The shore band's tile: deep sea, water, sand or grass by its distance from the border line.
function coast_tile(ctx, gx, gy, inland) {
  land_coast_edges(ctx, gx, gy, ctx.sec_edges);
  const edges = ctx.sec_edges;
  if (inland < edges[0]) return TV_DEEP;
  if (inland < edges[1]) return TV_WATER;
  return inland < edges[2] ? TV_SAND : TV_GRASS;
}

// Scree, litter, dry grass or turf, in that order of right; none holds: grass. The fields are those of ctx.tf (forest, rock, wet, scrub,
// push).
function ground_base(ctx, gx, gy) {
  const rec = ctx.sec_rec;
  const fields = ctx.tf;
  if (fields[1] + rec[GR_ROCK_ADD] > SAND_AT) return TV_SCREE;
  const litter = rec[GR_LITTER_AT];
  if (litter < LITTER_NONE && fields[0] + LITTER_FLOOR * simplex_at(ctx.nE, gx, gy) + fields[4] > litter) return TV_LITTER;
  if (rec[GR_DRY] > 0 || rec[GR_TURF] > 0) {
    const mix = 0.5 + 0.5 * simplex_at(ctx.nD, gx, gy);
    if (mix < rec[GR_DRY]) return TV_DRY;
    if (1 - mix < rec[GR_TURF]) return TV_TURF;
  }
  return TV_GRASS;
}

// Scrub (never on dry grass or turf), then thicket.
function ground_wood(ctx, ground) {
  const rec = ctx.sec_rec;
  const forest = ctx.tf[0];
  let kept = ground;
  const bare = ground === TV_DRY || ground === TV_TURF;
  if (forest > rec[GR_SCRUB_AT] && forest <= rec[GR_THICKET_AT] && ctx.tf[3] > rec[GR_SCRUB_NOISE] && !bare) kept = TV_SCRUB;
  return forest > rec[GR_THICKET_AT] ? TV_THICKET : kept;
}

// Water where the ground is wet, or in the recipe's channel where the gap noise is high.
function is_water(ctx, gx, gy) {
  const rec = ctx.sec_rec;
  if (ctx.tf[2] > rec[GR_WATER_AT]) return true;
  return rec[GR_CHAN] > CHAN_MIN && Math.abs(simplex_at(ctx.nC, gx, gy)) < rec[GR_CHAN] && simplex_at(ctx.nM, gx, gy) > rec[GR_MASK];
}

// The terrain value of the sampled tile (tx, ty) of the cell in ctx.sec_cell (x, y, land): the coast band's, else the recipe's ground by
// the realm's fields at the tile.
function ground_tile(ctx, tx, ty) {
  const cell = ctx.sec_cell;
  const gx = cell[0] * CW + tx;
  const gy = cell[1] * CH + ty;
  const inland = land_inland(gx, gy);
  if (inland < COAST_REACH) return coast_tile(ctx, gx, gy, inland);
  const fields = ctx.sec_fields;
  land_fields_at(ctx.T.f, (gx + 0.5) / CW - 0.5, (gy + 0.5) / CH - 0.5, fields);
  land_tile_field(ctx, cell[2], cell[0], cell[1], tx, ty, fields.wildness, fields.rockiness, ctx.tf);
  land_recipe_at(ctx.W.realm.slot_biome, ATLAS, MW * CW, MH * CH, gx, gy, ctx.sec_rec);
  const ground = ground_wood(ctx, ground_base(ctx, gx, gy));
  return is_water(ctx, gx, gy) ? TV_WATER : ground;
}

// The samples of the cell: each counts into its block (raw by class, deep sea, thicket, the samples a block has) and marks the water ones.
function sample_cell(ctx) {
  ctx.sec_raw.fill(0);
  ctx.sec_deep_raw.fill(0);
  ctx.sec_thick_raw.fill(0);
  ctx.sec_seen.fill(0);
  for (let row = 0; row < SEC_LY; row++) {
    for (let col = 0; col < SEC_LX; col++) {
      const tx = SEC_FIRST + col * SEC_STEP;
      const ty = SEC_FIRST + row * SEC_STEP;
      const block = Math.floor(ty / SEC_BY) * SEC_NX + Math.floor(tx / SEC_BX);
      const ground = ground_tile(ctx, tx, ty);
      ctx.sec_seen[block]++;
      ctx.sec_raw[block * SEC_CLASSES + SEC_CLS[ground]]++;
      if (ground === TV_DEEP) ctx.sec_deep_raw[block]++;
      if (ground === TV_THICKET) ctx.sec_thick_raw[block]++;
      ctx.sec_wet[row * SEC_LX + col] = SEC_CLS[ground] === SEC_WATER ? 1 : 0;
    }
  }
}

// The water that stays: the passes shave a body's rim, so only a sample whose four neighbours are water too (the place's edge counts as
// water) is counted, into its block.
function water_core(ctx) {
  ctx.sec_core_raw.fill(0);
  for (let row = 0; row < SEC_LY; row++) {
    for (let col = 0; col < SEC_LX; col++) {
      if (!ctx.sec_wet[row * SEC_LX + col] || !water_around(ctx.sec_wet, col, row)) continue;
      const block = Math.floor((SEC_FIRST + row * SEC_STEP) / SEC_BY) * SEC_NX + Math.floor((SEC_FIRST + col * SEC_STEP) / SEC_BX);
      ctx.sec_core_raw[block]++;
    }
  }
}

// Whether the four neighbours of the sample (col, row) are water, the place's edge counting as water.
function water_around(wet, col, row) {
  const at = row * SEC_LX + col;
  const side = (col === 0 || wet[at - 1]) && (col === SEC_LX - 1 || wet[at + 1]);
  return side && (row === 0 || wet[at - SEC_LX]) && (row === SEC_LY - 1 || wet[at + SEC_LX]);
}

// A count of samples scaled back to the block's 42 tiles, rounded half up (whole numbers, so exact).
function scaled(count, seen) {
  return Math.min(SEC_TILES, Math.floor((2 * count * SEC_BX * SEC_BY + seen) / (2 * seen)));
}

// The cell's counts into the cache slot at base (a block's 6 counts at (base + block) * 6).
function scale_into(ctx, base) {
  for (let block = 0; block < SEC_NB; block++) {
    const seen = ctx.sec_seen[block];
    for (let cls = 0; cls < SEC_CLASSES; cls++) {
      ctx.sec_cnt[(base + block) * SEC_CLASSES + cls] = scaled(ctx.sec_raw[block * SEC_CLASSES + cls], seen);
    }
    ctx.sec_deep[base + block] = scaled(ctx.sec_deep_raw[block], seen);
    ctx.sec_thick[base + block] = scaled(ctx.sec_thick_raw[block], seen);
    ctx.sec_core[base + block] = scaled(ctx.sec_core_raw[block], seen);
  }
}

export function sector_counts(ctx, cell_x, cell_y) {
  const key = cell_key(cell_x, cell_y);
  const slot = cache_slot(key, SEC_SLOTS);
  const base = slot * SEC_NB;
  if (ctx.sec_tags[slot] === key) return base;
  ctx.sec_cell[0] = cell_x;
  ctx.sec_cell[1] = cell_y;
  ctx.sec_cell[2] = ctx.landC[land_cell_idx(cell_x, cell_y)];
  sample_cell(ctx);
  water_core(ctx);
  scale_into(ctx, base);
  ctx.sec_tags[slot] = key;
  return base;
}

// The squared distance from the point (px, py) to the segment of a trail line: its four numbers at out.l_pts[at ...].
function seg_dist_sq(px, py, pts, at) {
  const x0 = pts[at];
  const y0 = pts[at + 1];
  const dx = pts[at + 2] - x0;
  const dy = pts[at + 3] - y0;
  const along = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1)));
  const off_x = px - x0 - along * dx;
  const off_y = py - y0 - along * dy;
  return off_x * off_x + off_y * off_y;
}

// Whether the point lies within the lane of any trail line of out (the first out.nl_trail lines).
function in_lane(out, px, py) {
  for (let line = 0; line < out.nl; line++) {
    if (out.l_kind[line] === SL_TRAIL && seg_dist_sq(px, py, out.l_pts, line * SEC_PTS) <= SEC_LANE * SEC_LANE) return true;
  }
  return false;
}

// The tiles of the block that lie within the trail's lane: the lane clears sand, scrub, wood and rock to grass (windowOf's paint: the
// path and 3 tiles of grass each side).
function lane_tiles(out, cell_x, cell_y, block) {
  let count = 0;
  for (let ty = 0; ty < SEC_BY; ty++) {
    for (let tx = 0; tx < SEC_BX; tx++) {
      const px = cell_x * CW + (block % SEC_NX) * SEC_BX + tx + 0.5;
      const py = cell_y * CH + Math.floor(block / SEC_NX) * SEC_BY + ty + 0.5;
      if (in_lane(out, px, py)) count++;
    }
  }
  return count;
}

// The effective count of every class of the block into ctx.sec_eff (single precision, as the reference's Float32Array): the lane's tiles
// count as grass, raised land holds no thicket on
// its top, water counts by its core (the passes shave a body's rim) or all of it when the block is nearly all water; the grass is what is
// left of the 42.
function effective(ctx, base, block, keep, raised) {
  const eff = ctx.sec_eff;
  let rest = SEC_TILES;
  for (let cls = 1; cls < SEC_CLASSES; cls++) {
    const thick = cls === SEC_THICKET && raised ? ctx.sec_thick[base + block] : 0;
    eff[cls] = (ctx.sec_cnt[(base + block) * SEC_CLASSES + cls] - thick) * (cls === SEC_WATER ? 1 : keep);
    rest -= eff[cls];
  }
  eff[SEC_WATER] = ctx.sec_cnt[(base + block) * SEC_CLASSES + SEC_WATER] >= SEC_WT ? SEC_TILES : ctx.sec_core[base + block];
  eff[0] = rest;
}

// The class of one block: the majority of the effective counts, claimed only when it holds SEC_MIN[class] of the 42 tiles (thicket also
// needs SEC_TH tiles of true thicket); the deep sea
// bit when half the water is deep.
function block_class(ctx, base, block, keep) {
  const eff = ctx.sec_eff;
  let best = 0;
  for (let cls = 1; cls < SEC_CLASSES; cls++) if (eff[cls] > eff[best]) best = cls;
  if (best && eff[best] < SEC_MIN[best]) best = 0;
  if (best === SEC_THICKET && ctx.sec_thick[base + block] * keep < SEC_TH) best = 0;
  const deep = best === SEC_WATER && ctx.sec_deep[base + block] * 2 >= ctx.sec_cnt[(base + block) * SEC_CLASSES + SEC_WATER];
  return best | (deep ? SEC_DEEP : 0);
}

export function sector_classes(ctx, out, cell_x, cell_y) {
  const base = sector_counts(ctx, cell_x, cell_y);
  const has_trail = out.n_trails > 0;
  for (let block = 0; block < SEC_NB; block++) {
    const lane = has_trail ? lane_tiles(out, cell_x, cell_y, block) : 0;
    const keep = 1 - lane / SEC_TILES;
    effective(ctx, base, block, keep, out.lv[block]);
    out.cls[block] = block_class(ctx, base, block, keep);
  }
}
