// The adapters of the raster part of the levels checker: for one tapped call of the reference (its name and the arguments it was given), run the reference's function and the port's on
// copies of the arguments and compare the answer and every array the call changes. Each adapter answers null when equal, else a short text.
// R is the reference's module (exports and taps from tools/land/check-levels-1-ref.mjs), S the port's raster scratch record, C a components record.
import { bits_pack, bits_unpack, bits_repad, bits_stage, raster_open_close, raster_open_close_near } from '../../src/land/levels-raster-bits.mjs';
import { raster_flatten_bumps } from '../../src/land/levels-raster-bumps.mjs';
import { raster_cleanup, raster_reclean_near } from '../../src/land/levels-raster-clean.mjs';
import { raster_blocked_edge, raster_blocked_at, raster_fix_gaps } from '../../src/land/levels-raster-gaps.mjs';
import { raster_fix_left } from '../../src/land/levels-raster-left.mjs';
import { raster_lean_at, raster_fix_patterns, raster_drop_small } from '../../src/land/levels-raster-pat.mjs';
import { raster_viol_at } from '../../src/land/levels-raster-viol.mjs';
import { raster_walk_parts, raster_comps_new, raster_components, raster_blob_of } from '../../src/land/levels-raster-walk.mjs';

// A copy of the raster with about one tile in `every` flipped (a seeded stream: the same flips every run).
export function perturbed(r, every, k) {
  const out = r.slice();
  let x = (k * 2654435761 + 12345) >>> 0;
  for (let i = 0; i < out.length; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    if ((x >>> 8) % every === 0) out[i] = 1 - out[i];
  }
  return out;
}

function copy(a) {
  return a && ArrayBuffer.isView(a) ? a.slice() : a;
}

// Two arrays of whole numbers over the first n entries.
function same_n(a, b, n) {
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i;
  return -1;
}

function arr_diff(what, want, got, n) {
  const i = same_n(want, got, n);
  return i < 0 ? null : what + ' differs at ' + i + ' (want ' + want[i] + ', got ' + got[i] + ')';
}

// The element the port takes: the one rectangle the reference holds twice.
function elem_of(E) {
  const one = E[0];
  const two = E[1];
  const ok = one[0] === 0 && one[1] === 0 && one.every((v, k) => v === two[k]);
  return ok ? { w: one[2], h: one[3] } : null;
}

const ADAPT = {
  packBits(R, S, [r, W, H, Pb, WW, want]) {
    const b = new Int32Array(H * WW);
    bits_pack(b, r, W, H, Pb, WW, want);
    return arr_diff('packBits', R.packBits(r, W, H, Pb, WW, want), b, H * WW);
  },
  unpackBits(R, S, [b, W, H, Pb, WW]) {
    const out = new Uint8Array(W * H);
    bits_unpack(out, b, W, H, Pb, WW);
    return arr_diff('unpackBits', R.unpackBits(b, W, H, Pb, WW), out, W * H);
  },
  repad(R, S, [b, W, H, Pb, WW]) {
    const x = b.slice();
    const y = b.slice();
    R.repad(x, W, H, Pb, WW);
    bits_repad(y, W, H, Pb, WW);
    return arr_diff('repad', x, y, H * WW);
  },
  stageBits(R, S, [b, W, H, E, Pb, PV, WW, all, flip]) {
    const e = elem_of(E);
    if (!e) return 'stageBits: the element is not one rectangle twice';
    const out = new Int32Array(H * WW);
    bits_stage(S, out, b, W, H, e, Pb, PV, WW, all, flip);
    return arr_diff('stageBits', R.stageBits(b, W, H, E, Pb, PV, WW, all, flip), out, H * WW);
  },
  openClose(R, S, [r, W, H, E, lk]) {
    const out = new Uint8Array(W * H);
    raster_open_close(S, out, r, W, H, elem_of(E), lk);
    return arr_diff('openClose', R.openClose(r, W, H, E, lk), out, W * H);
  },
  leanAt(R, S, [r, W, i]) {
    return R.leanAt(r, W, i) === raster_lean_at(r, W, r.length, i) ? null : 'leanAt ' + i;
  },
  fixPatterns(R, S, [r0, W, H, fr, from, lk]) {
    const out = new Uint8Array(W * H);
    const ok = raster_fix_patterns(S, out, r0, W, H, fr, from, lk);
    const want = R.fixPatterns(r0, W, H, fr, from, lk);
    return arr_diff('fixPatterns', want, out, W * H) || (R.fpOk() === (ok === 1) ? null : 'fixPatterns fixed-point flag');
  },
  dropSmall(R, S, [r, W, H]) {
    const x = r.slice();
    const y = r.slice();
    R.dropSmall(x, W, H);
    raster_drop_small(S, y, W, H);
    return arr_diff('dropSmall', x, y, W * H);
  },
  openCloseNear(R, S, [r, prev, co, W, H, E, lk]) {
    const out = co.slice();
    raster_open_close_near(S, out, r, prev, co.slice(), W, H, elem_of(E), lk);
    return arr_diff('openCloseNear', R.openCloseNear(r, prev, co, W, H, E, lk), out, W * H);
  },
  cleanup(R, S, [r0, W, H, rule, lk]) {
    const out = new Uint8Array(W * H);
    raster_cleanup(S, out, r0, W, H, rule, lk);
    return arr_diff('cleanup', R.cleanup(r0, W, H, rule, lk), out, W * H);
  },
  recleanNear(R, S, [r, snap, W, H, rule, lk]) {
    const out = new Uint8Array(W * H);
    raster_reclean_near(S, out, r, snap, W, H, rule, lk);
    return arr_diff('recleanNear', R.recleanNear(r, snap, W, H, rule, lk), out, W * H);
  },
  violAt(R, S, [r, W, H, x, y, fr]) {
    return R.violAt(r, W, H, x, y, fr) === raster_viol_at(r, W, H, x, y, fr) ? null : 'violAt (' + x + ',' + y + ')';
  },
  blockedAt(R, S, [r, W, H, x, y]) {
    EXTRA.blockedEdge++;
    if (R.blockedEdge(r, W, H, x, y) !== raster_blocked_edge(r, W, H, x, y)) return 'blockedEdge (' + x + ',' + y + ')';
    return R.blockedAt(r, W, H, x, y) === raster_blocked_at(r, W, H, x, y) ? null : 'blockedAt (' + x + ',' + y + ')';
  },
  blockedEdge(R, S, [r, W, H, x, y]) {
    return R.blockedEdge(r, W, H, x, y) === raster_blocked_edge(r, W, H, x, y) ? null : 'blockedEdge (' + x + ',' + y + ')';
  },
  fixGaps(R, S, [r, W, H, rule, lk, noRaise]) {
    const x = r.slice();
    const y = r.slice();
    const a = R.fixGaps(x, W, H, rule, lk, noRaise);
    const b = raster_fix_gaps(S, y, W, H, rule, lk, noRaise);
    ACTED.fixGaps += a;
    return a !== b ? 'fixGaps count ' + a + ' ' + b : arr_diff('fixGaps', x, y, W * H);
  },
  flattenBumps(R, S, [r, W, H, rule, lk, noRaise, gx0, gy0]) {
    const x = r.slice();
    const y = r.slice();
    const a = R.flattenBumps(x, W, H, rule, lk, noRaise, gx0, gy0);
    const b = raster_flatten_bumps(S, y, W, H, rule, lk, noRaise, gx0, gy0);
    if (S.bump_over) return 'flattenBumps: the list of accepted edits overflowed';
    ACTED.flattenBumps += a;
    return a !== b ? 'flattenBumps count ' + a + ' ' + b : arr_diff('flattenBumps', x, y, W * H);
  },
  fixLeft(R, S, [r, W, H, rule, lk, noRaise]) {
    const x = r.slice();
    const y = r.slice();
    const a = R.fixLeft(x, W, H, rule, lk, noRaise);
    const b = raster_fix_left(S, y, W, H, rule, lk, noRaise);
    ACTED.fixLeft += a;
    return a !== b ? 'fixLeft count ' + a + ' ' + b : arr_diff('fixLeft', x, y, W * H);
  },
  walkParts(R, S, [r, W, H, way, wblock]) {
    const out = new Uint8Array(W * H);
    raster_walk_parts(out, r, W, H, way, wblock);
    return arr_diff('walkParts', R.walkParts(r, W, H, way, wblock), out, W * H);
  },
  components(R, S, [wk, W, H, edge, way]) {
    const want = R.components(wk, W, H, edge, way);
    const C = raster_comps_new(W * H);
    raster_components(C, wk, W, H, edge, way);
    return comps_diff(want, C, W * H);
  },
  blobOf(R, S, [r, W, H, tiles, v, limit, bad, box]) {
    const want = R.blobOf(r, W, H, tiles, v, limit, bad, box);
    const n = raster_blob_of(S, r, W, H, Int32Array.from(tiles), tiles.length, v, limit, bad, box);
    if (want === null) return n === -1 ? null : 'blobOf: want null, got ' + n;
    return n === want.length ? arr_diff('blobOf', want, S.q, n) : 'blobOf size ' + want.length + ' ' + n;
  },
};

function comps_diff(want, C, n) {
  const d = arr_diff('components lab', want.lab, C.lab, n);
  if (d) return d;
  if (want.comps.length !== C.count) return 'components count ' + want.comps.length + ' ' + C.count;
  for (const c of want.comps) {
    if (c.n !== C.n[c.id] || c.open !== (C.open[c.id] === 1) || c.way !== (C.way[c.id] === 1) || c.up !== C.up[c.id]) return 'components ' + c.id + ' fields';
    const t = arr_diff('components ' + c.id + ' tiles', c.tiles, C.tiles.subarray(C.start[c.id]), c.n);
    if (t) return t;
  }
  return null;
}

export const ADAPTERS = ADAPT;
export const EXTRA = { blockedEdge: 0 };
export const ACTED = { fixGaps: 0, flattenBumps: 0, fixLeft: 0 };
export { copy };
