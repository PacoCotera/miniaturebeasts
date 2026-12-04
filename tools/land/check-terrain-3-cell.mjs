// The cell part of the terrain-3 checker (rewrite-land-terrain-3-3): land_cell (src/land/cell.mjs) against the reference's cellTerrain, key
// by key, and the proof of the cache.
// check_cell: the terrain, the tops, the ways up, the falls, the banks and the raised bytes of the land, for one cell.
// check_cache: a seeded walk of WALK cells read through a cache of 8 slots and through one of 400; every cell's answer (a digest of every
// key) must be the same in both, and the same as a cache of 1,000 slots that never evicts (the reference's own cache is of 4,000 cells).
// walk_misses: the windows a walk of a region's bake makes for a number of slots, counted without making them (the cache's slot of a
// cell is land_cell_slot).
import { land_cell, land_cell_arrays, land_cell_slot } from '../../src/land/cell.mjs';
import { KEY_SPAN } from '../../src/land/levels-k.mjs';
import { RW, RH, MW, MH } from '../../src/land/realm-k.mjs';
import { diff_typed, fail, sampler } from './check-terrain-1-util.mjs';

const WALK = 1500;          // the cells of the walk
const WALK_SIDE = 12;       // the walk stays in a square of cells this side, so a cache of 400 holds it and one of 8 does not
const SLOT_COUNTS = [8, 400, 1000];

function list_diff(key, list, want, fields) {
  if (list.n !== want.length) return fail(`${key} count: reference ${want.length}, port ${list.n}`, -1);
  for (let i = 0; i < list.n; i++) {
    for (const field of fields) {
      if (list[field][i] !== Number(want[i][field] ?? 0))
        return fail(`${key}[${i}].${field}: reference ${want[i][field]}, port ${list[field][i]}`, i);
    }
  }
  return null;
}

// null, or the first difference of the cell (X, Y) with the reference's.
export function check_cell(env, place, seed, slot_x, slot_y) {
  const want = place.cellTerrain(seed, slot_x, slot_y);
  const cell = land_cell(env.C, slot_x, slot_y);
  const at = `cell ${slot_x},${slot_y}: `;
  if (cell.x0 !== want.x0 || cell.y0 !== want.y0 || cell.w !== want.w || cell.h !== want.h) return fail(at + 'origin or size', -1);
  const box = ['x', 'y', 'w', 'h'];
  const difference = diff_typed(cell.terrain, want.terrain, at + 'terrain') || diff_typed(cell.top, want.top, at + 'top');
  if (difference) return difference;
  if (cell.land.m !== want.land.m || cell.land.w !== want.land.w || cell.land.h !== want.land.h) return fail(at + 'land size', -1);
  return diff_typed(cell.land.raised, want.land.raised, at + 'land.raised')
    || list_diff(at + 'wayups', cell.wayups, want.wayups, box)
    || list_diff(at + 'falls', cell.falls, want.falls, [...box, 'held', 'run'])
    || list_diff(at + 'banks', cell.banks, want.banks, box);
}

// FNV-1a over a cell record's bytes and lists: what a cell is, as one number.
function digest(cell) {
  let hash = 0x811c9dc5;
  const mix = (value) => {
    hash = Math.imul(hash ^ (value & 0xff), 0x01000193);
    hash = Math.imul(hash ^ ((value >>> 8) & 0xff), 0x01000193);
  };
  for (const array of [cell.terrain, cell.top, cell.land.raised]) for (let i = 0; i < array.length; i++) mix(array[i]);
  for (const list of [cell.wayups, cell.falls, cell.banks]) {
    mix(list.n);
    for (const k of Object.keys(list)) if (k !== 'n') for (let i = 0; i < list.n; i++) mix(list[k][i]);
  }
  return hash >>> 0;
}

// A seeded walk of cells in a square round (X0, Y0): each step moves one cell or jumps a few.
function walk_cells(seed, X0, Y0) {
  const pick = sampler(seed * 31 + 7);
  const cells = [];
  let x = X0;
  let y = Y0;
  for (let i = 0; i < WALK; i++) {
    x = Math.min(Math.max(x + pick(5) - 2, X0), X0 + WALK_SIDE - 1);
    y = Math.min(Math.max(y + pick(5) - 2, Y0), Y0 + WALK_SIDE - 1);
    cells.push([x, y]);
  }
  return cells;
}

// The cache's proof on one seed: the same answers for 8, 400 and 1,000 slots. The seed's context env.C is the one the cells are made
// from; each run lays its own cache arrays on it and puts the first back.
export function check_cache(env, seed) {
  const keep = { cells: env.C.cells, tags: env.C.cell_tags, win: env.C.cell_win, made: env.C.cell_made };
  const cells = walk_cells(seed, (RW >> 1) - 6, (RH >> 1) - 6);
  const runs = SLOT_COUNTS.map((slots) => {
    env.C.cell_tags = new Float64Array(slots).fill(NaN);
    land_cell_arrays(env.C);
    const t0 = performance.now();
    const digests = cells.map(([slot_x, slot_y]) => digest(land_cell(env.C, slot_x, slot_y)));
    env.cache.push(`${slots} slots: ${env.C.cell_made} windows made for ${cells.length} cells in `
      + `${(performance.now() - t0).toFixed(0)} ms`);
    return digests;
  });
  env.C.cells = keep.cells;
  env.C.cell_tags = keep.tags;
  env.C.cell_win = keep.win;
  env.C.cell_made = keep.made;
  for (let run = 1; run < runs.length; run++) {
    const difference = diff_typed(runs[run], runs[0], `walk with ${SLOT_COUNTS[run]} slots against ${SLOT_COUNTS[0]}`);
    if (difference) return difference;
  }
  return null;
}

// The windows a region's bake makes when it reads each cell of a region and the eight round it, row by row, through `slots`: counted from
// the slots alone. A region is MW x MH cells; the bake of a cell reads its 3 x 3 cells.
export function walk_misses(slots, ax, ay) {
  const tags = new Float64Array(slots).fill(NaN);
  let made = 0;
  for (let y = ay * MH; y < (ay + 1) * MH; y++) {
    for (let x = ax * MW; x < (ax + 1) * MW; x++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const slot = land_cell_slot(x + dx, y + dy, slots);
          const tag = (y + dy) * KEY_SPAN + x + dx;
          if (tags[slot] !== tag) {
            tags[slot] = tag;
            made++;
          }
        }
      }
    }
  }
  return made;
}
