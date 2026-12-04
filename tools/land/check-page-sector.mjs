// The sector part of the page checker (rewrite-land-page-1-3): the reference's sectorOf(seed, X, Y) for every cell of the home region, and
// sectorOfRegion for the home region, beside land_sector and
// land_sector_region, every key whole and every number by its bits. The reference's module is read as it stands
// (gen7/place.mjs, gen7/world7.mjs): no export or tap line.
import { pathToFileURL } from 'node:url';
import { ref_root, same_double } from './ref.mjs';
import { land_sector, land_sector_new, land_sector_region, land_sector_region_new } from '../../src/land/sector.mjs';
import { ROAD_DEST_WORDS } from '../../src/land/roads-k.mjs';
import { MW, MH } from '../../src/land/realm-k.mjs';
import { SEC_PTS } from '../../src/land/sector-k.mjs';
import { NC } from '../../src/land/region-k.mjs';

const HOME = [2, 2];
const LINE_WORDS = ['trail', 'stream'];
const MARK_WORDS = ['bridge', 'ford'];

export async function open_sector_ref() {
  const root = ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/gen7/';
  const place = await import(pathToFileURL(root + 'place.mjs').href);
  const world = await import(pathToFileURL(root + 'world7.mjs').href);
  return { sectorOf: place.sectorOf, sectorOfRegion: world.sectorOfRegion };
}

const fail = (key, index = -1) => ({ key, index });

function diff_bytes(want, got, key, base) {
  for (let at = 0; at < want.length; at++) if (want[at] !== got[base + at]) return fail(key, base + at);
  return null;
}

// The lines of the reference ({ k, pts } or { c, k, pts }) against the port's arrays, from line
// first.. count lines, the port's pts at l_pts.
function diff_lines(want, out, key, cell_of) {
  if (want.length !== out.nl) return fail(key + '.count', out.nl);
  for (let at = 0; at < want.length; at++) {
    if (want[at].k !== LINE_WORDS[out.l_kind[at]] || want[at].pts.length !== out.l_n[at]) return fail(key + '.kind', at);
    if (cell_of && want[at].c !== out.l_cell[at]) return fail(key + '.cell', at);
    for (let pt = 0; pt < want[at].pts.length; pt++) if (!same_double(want[at].pts[pt], out.l_pts[at * SEC_PTS + pt]))
      return fail(key + '.pts', at);
  }
  return null;
}

function diff_marks(want, out, key, cell_of) {
  if (want.length !== out.nm) return fail(key + '.count', out.nm);
  for (let at = 0; at < want.length; at++) {
    const mark = want[at];
    if (mark.k !== MARK_WORDS[out.m_kind[at]] || mark.x !== out.m_x[at] || mark.y !== out.m_y[at] || mark.ax !== out.m_ax[at])
      return fail(key, at);
    if (cell_of && mark.c !== out.m_cell[at]) return fail(key + '.cell', at);
  }
  return null;
}

function diff_dest(want, out, key, cell_of) {
  if (want.length !== out.nd) return fail(key + '.count', out.nd);
  for (let at = 0; at < want.length; at++) {
    if (want[at].kind !== ROAD_DEST_WORDS[out.d_kind[at]]) return fail(key, at);
    if (cell_of && want[at].c !== out.d_cell[at]) return fail(key + '.cell', at);
  }
  return null;
}

function diff_ramps(want, out, key, cell_of) {
  if (want.length !== out.nr) return fail(key + '.count', out.nr);
  for (let at = 0; at < want.length; at++) {
    const ramp = want[at];
    if (ramp.dir !== 's' || !same_double(ramp.x, out.r_x[at]) || !same_double(ramp.y, out.r_y[at]) || ramp.hiA !== (out.r_hia[at] === 1))
      return fail(key, at);
    if (cell_of && ramp.c !== out.r_cell[at]) return fail(key + '.cell', at);
  }
  return null;
}

// One sector, key by key: the first difference or null.
function diff_sector(want, out, cell) {
  return diff_bytes(want.cls, out.cls, `sector ${cell} cls`, 0) || diff_bytes(want.lv, out.lv, `sector ${cell} lv`, 0)
    || diff_lines(want.lines, out, `sector ${cell} lines`, false) || diff_marks(want.marks, out, `sector ${cell} marks`, false)
    || diff_dest(want.dest, out, `sector ${cell} dest`, false) || diff_ramps(want.ramps, out, `sector ${cell} ramps`, false);
}

// Every cell of the home region: the reference's sectorOf beside the port's.
export function check_sector_cells(ref, ctx, seed) {
  const out = land_sector_new();
  for (let cell = 0; cell < NC; cell++) {
    const cell_x = HOME[0] * MW + (cell % MW);
    const cell_y = HOME[1] * MH + Math.floor(cell / MW);
    land_sector(ctx, cell_x, cell_y, out);
    const difference = diff_sector(ref.sectorOf(seed, cell_x, cell_y), out, cell);
    if (difference) return difference;
    if (out.over !== 0) return fail('sector.over', cell);
  }
  return null;
}

// The home region whole: sectorOfRegion beside land_sector_region (positions from the region's corner).
export function check_sector_region(ref, ctx, seed) {
  const region = land_sector_region_new();
  land_sector_region(ctx, HOME[0], HOME[1], region);
  const want = ref.sectorOfRegion(seed, HOME);
  if (region.over !== 0) return fail('region.over', region.over);
  return diff_bytes(want.cls, region.cls, 'region cls', 0) || diff_bytes(want.lv, region.lv, 'region lv', 0)
    || diff_lines(want.lines, region, 'region lines', true) || diff_marks(want.marks, region, 'region marks', true)
    || diff_dest(want.dest, region, 'region dest', true) || diff_ramps(want.ramps, region, 'region ramps', true);
}
