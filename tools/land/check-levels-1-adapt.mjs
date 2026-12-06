// The adapters of the raster part of the levels checker: for one tapped call of the reference (its name and the arguments it was given),
// run the reference's function and the port's on
// copies of the arguments and compare the answer and every array the call changes. Each adapter answers null when equal, else a short text.
// `reference` is the reference's module (exports and taps from tools/land/check-levels-1-ref.mjs), `scratch` the port's
// raster scratch record, `comps` a components record.
import { bits_pack, bits_unpack, bits_repad, bits_stage, raster_open_close,
  raster_open_close_near } from '../../src/land/levels-raster-bits.mjs';
import { raster_flatten_bumps } from '../../src/land/levels-raster-bumps.mjs';
import { raster_cleanup, raster_reclean_near } from '../../src/land/levels-raster-clean.mjs';
import { raster_blocked_edge, raster_blocked_at, raster_fix_gaps } from '../../src/land/levels-raster-gaps.mjs';
import { raster_fix_left } from '../../src/land/levels-raster-left.mjs';
import { raster_lean_at, raster_fix_patterns, raster_drop_small } from '../../src/land/levels-raster-pat.mjs';
import { raster_viol_at } from '../../src/land/levels-raster-viol.mjs';
import { raster_walk_parts, raster_comps_new, raster_components, raster_blob_of } from '../../src/land/levels-raster-walk.mjs';

// A copy of the raster with about one tile in `every` flipped (a seeded stream: the same flips every run).
export function perturbed(raster, every, k) {
  const out = raster.slice();
  let x = (k * 2654435761 + 12345) >>> 0;
  for (let i = 0; i < out.length; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    if ((x >>> 8) % every === 0) out[i] = 1 - out[i];
  }
  return out;
}

function copy(value) {
  return value && ArrayBuffer.isView(value) ? value.slice() : value;
}

// Two arrays of whole numbers over the first n entries.
function same_n(want, got, count) {
  for (let i = 0; i < count; i++) if (want[i] !== got[i]) return i;
  return -1;
}

function arr_diff(what, want, got, count) {
  const i = same_n(want, got, count);
  return i < 0 ? null : what + ' differs at ' + i + ' (want ' + want[i] + ', got ' + got[i] + ')';
}

// The element the port takes: the one rectangle the reference holds twice.
function elem_of(elements) {
  const one = elements[0];
  const two = elements[1];
  const ok = one[0] === 0 && one[1] === 0 && one.every((value, k) => value === two[k]);
  return ok ? { w: one[2], h: one[3] } : null;
}

const ADAPT = {
  packBits(reference, scratch, [raster, width, height, Pb, WW, want]) {
    const bits = new Int32Array(height * WW);
    bits_pack(bits, raster, width, height, Pb, WW, want);
    return arr_diff('packBits', reference.packBits(raster, width, height, Pb, WW, want), bits, height * WW);
  },
  unpackBits(reference, scratch, [bits, width, height, Pb, WW]) {
    const out = new Uint8Array(width * height);
    bits_unpack(out, bits, width, height, Pb, WW);
    return arr_diff('unpackBits', reference.unpackBits(bits, width, height, Pb, WW), out, width * height);
  },
  repad(reference, scratch, [bits, width, height, Pb, WW]) {
    const x = bits.slice();
    const y = bits.slice();
    reference.repad(x, width, height, Pb, WW);
    bits_repad(y, width, height, Pb, WW);
    return arr_diff('repad', x, y, height * WW);
  },
  stageBits(reference, scratch, [bits, width, height, elements, Pb, PV, WW, all, flip]) {
    const element = elem_of(elements);
    if (!element) return 'stageBits: the element is not one rectangle twice';
    const out = new Int32Array(height * WW);
    bits_stage(scratch, out, bits, width, height, element, Pb, PV, WW, all, flip);
    return arr_diff('stageBits', reference.stageBits(bits, width, height, elements, Pb, PV, WW, all, flip), out, height * WW);
  },
  openClose(reference, scratch, [raster, width, height, elements, lk]) {
    const out = new Uint8Array(width * height);
    raster_open_close(scratch, out, raster, width, height, elem_of(elements), lk);
    return arr_diff('openClose', reference.openClose(raster, width, height, elements, lk), out, width * height);
  },
  leanAt(reference, scratch, [raster, width, i]) {
    return reference.leanAt(raster, width, i) === raster_lean_at(raster, width, raster.length, i) ? null : 'leanAt ' + i;
  },
  fixPatterns(reference, scratch, [r0, width, height, fr, from, lk]) {
    const out = new Uint8Array(width * height);
    const ok = raster_fix_patterns(scratch, out, r0, width, height, fr, from, lk);
    const want = reference.fixPatterns(r0, width, height, fr, from, lk);
    return arr_diff('fixPatterns', want, out, width * height) || (reference.fpOk() === (ok === 1) ? null : 'fixPatterns fixed-point flag');
  },
  dropSmall(reference, scratch, [raster, width, height]) {
    const x = raster.slice();
    const y = raster.slice();
    reference.dropSmall(x, width, height);
    raster_drop_small(scratch, y, width, height);
    return arr_diff('dropSmall', x, y, width * height);
  },
  openCloseNear(reference, scratch, [raster, prev, co, width, height, elements, lk]) {
    const out = co.slice();
    raster_open_close_near(scratch, out, raster, prev, co.slice(), width, height, elem_of(elements), lk);
    return arr_diff('openCloseNear', reference.openCloseNear(raster, prev, co, width, height, elements, lk), out, width * height);
  },
  cleanup(reference, scratch, [r0, width, height, rule, lk]) {
    const out = new Uint8Array(width * height);
    raster_cleanup(scratch, out, r0, width, height, rule, lk);
    return arr_diff('cleanup', reference.cleanup(r0, width, height, rule, lk), out, width * height);
  },
  recleanNear(reference, scratch, [raster, snap, width, height, rule, lk]) {
    const out = new Uint8Array(width * height);
    raster_reclean_near(scratch, out, raster, snap, width, height, rule, lk);
    return arr_diff('recleanNear', reference.recleanNear(raster, snap, width, height, rule, lk), out, width * height);
  },
  violAt(reference, scratch, [raster, width, height, x, y, fr]) {
    return reference.violAt(raster, width, height, x, y, fr) === raster_viol_at(raster, width, height, x, y, fr) ? null : 'violAt (' + x
      + ',' + y + ')';
  },
  blockedAt(reference, scratch, [raster, width, height, x, y]) {
    EXTRA.blockedEdge++;
    if (reference.blockedEdge(raster, width, height, x, y) !== raster_blocked_edge(raster, width, height, x, y)) return 'blockedEdge (' + x
      + ',' + y + ')';
    return reference.blockedAt(raster, width, height, x, y) === raster_blocked_at(raster, width, height, x, y) ? null : 'blockedAt (' + x
      + ',' + y + ')';
  },
  blockedEdge(reference, scratch, [raster, width, height, x, y]) {
    return reference.blockedEdge(raster, width, height, x, y) === raster_blocked_edge(raster, width, height, x, y) ? null : 'blockedEdge ('
      + x + ',' + y + ')';
  },
  fixGaps(reference, scratch, [raster, width, height, rule, lk, noRaise]) {
    const x = raster.slice();
    const y = raster.slice();
    const reference_count = reference.fixGaps(x, width, height, rule, lk, noRaise);
    const port_count = raster_fix_gaps(scratch, y, width, height, rule, lk, noRaise);
    ACTED.fixGaps += reference_count;
    return reference_count !== port_count ? 'fixGaps count ' + reference_count + ' ' + port_count : arr_diff('fixGaps', x, y,
      width * height);
  },
  flattenBumps(reference, scratch, [raster, width, height, rule, lk, noRaise, gx0, gy0]) {
    const x = raster.slice();
    const y = raster.slice();
    const reference_count = reference.flattenBumps(x, width, height, rule, lk, noRaise, gx0, gy0);
    const port_count = raster_flatten_bumps(scratch, y, width, height, rule, lk, noRaise, gx0, gy0);
    if (scratch.bump_over) return 'flattenBumps: the list of accepted edits overflowed';
    ACTED.flattenBumps += reference_count;
    return reference_count !== port_count ? 'flattenBumps count ' + reference_count + ' ' + port_count : arr_diff('flattenBumps', x, y,
      width * height);
  },
  fixLeft(reference, scratch, [raster, width, height, rule, lk, noRaise]) {
    const x = raster.slice();
    const y = raster.slice();
    const reference_count = reference.fixLeft(x, width, height, rule, lk, noRaise);
    const port_count = raster_fix_left(scratch, y, width, height, rule, lk, noRaise);
    ACTED.fixLeft += reference_count;
    return reference_count !== port_count ? 'fixLeft count ' + reference_count + ' ' + port_count : arr_diff('fixLeft', x, y,
      width * height);
  },
  walkParts(reference, scratch, [raster, width, height, way, wblock]) {
    const out = new Uint8Array(width * height);
    raster_walk_parts(out, raster, width, height, way, wblock);
    return arr_diff('walkParts', reference.walkParts(raster, width, height, way, wblock), out, width * height);
  },
  components(reference, scratch, [wk, width, height, edge, way]) {
    const want = reference.components(wk, width, height, edge, way);
    const comps = raster_comps_new(width * height);
    raster_components(comps, wk, width, height, edge, way);
    return comps_diff(want, comps, width * height);
  },
  blobOf(reference, scratch, [raster, width, height, tiles, value, limit, bad, box]) {
    const want = reference.blobOf(raster, width, height, tiles, value, limit, bad, box);
    const count = raster_blob_of(scratch, raster, width, height, Int32Array.from(tiles), tiles.length, value, limit, bad, box);
    if (want === null) return count === -1 ? null : 'blobOf: want null, got ' + count;
    return count === want.length ? arr_diff('blobOf', want, scratch.q, count) : 'blobOf size ' + want.length + ' ' + count;
  },
};

function comps_diff(want, comps, count) {
  const difference = arr_diff('components lab', want.lab, comps.lab, count);
  if (difference) return difference;
  if (want.comps.length !== comps.count) return 'components count ' + want.comps.length + ' ' + comps.count;
  for (const comp of want.comps) {
    if (comp.n !== comps.n[comp.id] || comp.open !== (comps.open[comp.id] === 1) || comp.way !== (comps.way[comp.id] === 1)
      || comp.up !== comps.up[comp.id]) return 'components ' + comp.id + ' fields';
    const tiles_diff = arr_diff('components ' + comp.id + ' tiles', comp.tiles, comps.tiles.subarray(comps.start[comp.id]), comp.n);
    if (tiles_diff) return tiles_diff;
  }
  return null;
}

export const ADAPTERS = ADAPT;
export const EXTRA = { blockedEdge: 0 };
export const ACTED = { fixGaps: 0, flattenBumps: 0, fixLeft: 0 };
export { copy };
