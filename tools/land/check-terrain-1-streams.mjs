// The terrain checker's stream parts (rewrite-land-terrain-1): flowClasses, streamPieces for every cell and bridgeList of the reference beside the port's; and drawStream, fallsSite and layBridge on
// every call the reference makes while it builds 12 cells of a seed. The calls are tapped (rule 7): the private copy of gen7/streams.mjs hands each call's arguments, cloned, to globalThis.LAND_TAP
// before it runs; the checker then runs the reference's own function and the port's on two copies of the same window and compares the windows byte for byte.
import { RW, NR } from '../../src/land/realm-k.mjs';
import { ID_WORDS, FK_STREAM, DROP_WORDS } from '../../src/land/features-k.mjs';

import { land_draw_stream, land_lay_bridge } from '../../src/land/streams-draw.mjs';
import { land_falls_site } from '../../src/land/streams.mjs';
import { diff_typed, fail } from './check-terrain-1-util.mjs';

const SIDE_WORDS = ['e', 's', 'w', 'n'];
const BUILD_CELLS = 12;

function check_port(want, side, off, key) {
  if (want === null) return side === -1 ? null : fail(key);
  return side !== -1 && SIDE_WORDS[side] === want.side && want.off === off ? null : fail(key);
}

function check_piece(w, C, p, c) {
  const same = w.fid === ID_WORDS[FK_STREAM] + '-' + C.sp_fid[p] && w.c === C.sp_c[p] && w.wIn === C.sp_w_in[p] && w.wOut === C.sp_w_out[p]
    && w.bend[0] === C.sp_bend_x[p] && w.bend[1] === C.sp_bend_y[p] && w.mouth === (C.sp_mouth[p] === 1) && w.fromRaised === (C.sp_from_raised[p] === 1)
    && w.source === (C.sp_source[p] === 1) && (w.drop ?? null) === DROP_WORDS[C.sp_drop[p]];
  if (!same) return fail('streamPieces', c);
  return check_port(w.in, C.sp_in_side[p], C.sp_in_off[p], 'streamPieces.in') || check_port(w.out, C.sp_out_side[p], C.sp_out_off[p], 'streamPieces.out');
}

export function check_pieces(ref, S, C) {
  const fc = ref.streams.flowClasses(S.re);
  if (!Object.is(fc.t1, C.fc_t1) || !Object.is(fc.t2, C.fc_t2)) return fail('flowClasses');
  const sp = ref.streams.streamPieces(S);
  let total = 0;
  for (let c = 0; c < NR; c++) {
    const want = sp.get(c) || [];
    total += want.length;
    if (want.length !== C.sp_by_start[c + 1] - C.sp_by_start[c]) return fail('streamPieces.count', c);
    for (let j = 0; j < want.length; j++) {
      const d = check_piece(want[j], C, C.sp_by[C.sp_by_start[c] + j], c);
      if (d) return d;
    }
  }
  return total === C.sp_n ? null : fail('streamPieces.total', C.sp_n);
}

export function check_bridge_list(ref, S, C) {
  const want = ref.streams.bridgeList(S, (a, b) => ref.place.portOff(S, a, b));
  if (want.length !== C.bl_n) return fail('bridgeList.count', C.bl_n);
  for (let b = 0; b < want.length; b++) {
    const w = want[b];
    const cells = w.cells.map((p) => p[1] * RW + p[0]);
    const same = cells.length === C.tr_br_n[b] && cells.every((c, k) => c === C.tr_br_cells[b * 2 + k]) && (w.axis === 'x' ? 1 : 2) === C.tr_br_axis[b] && w.off === C.bl_off[b];
    if (!same) return fail('bridgeList', b);
  }
  return null;
}

// ---- the 12 cells the reference builds, and its calls tapped ----

// The cells to build: up to 4 where a stream comes out of a face (the falls), 3 of a bridge's span, up to 5 of other streams, then cells spread over the land.
function build_cells(ref, S) {
  const sp = ref.streams.streamPieces(S);
  const falls = [];
  const plain = [];
  for (const [c, list] of sp) {
    if (list.some((p) => p.fromRaised && p.drop === 'falls' && p.in && p.in.side === 'n')) falls.push(c);
    else plain.push(c);
  }
  const bridges = ref.streams.bridgeList(S, (a, b) => ref.place.portOff(S, a, b)).map((b) => b.cells[b.cells.length >> 1][1] * RW + b.cells[b.cells.length >> 1][0]);
  const cells = [];
  const add = (c) => { if (cells.length < BUILD_CELLS && !cells.includes(c)) cells.push(c); };
  falls.slice(0, 4).forEach(add);
  bridges.slice(0, 3).forEach(add);
  plain.filter((c, i) => i % 7 === 0).slice(0, 5).forEach(add);
  for (let c = 1000; cells.length < BUILD_CELLS && c < NR; c += 211) if (S.landC[c] !== 4) add(c);
  return cells;
}

const copy = (a) => a.slice();

function record_call(S, calls, name, a) {
  if (name === 'drawStream') {
    const piece = a[9];
    calls.push({ name, t: copy(a[0]), raised: copy(a[1]), mask: copy(a[2]), W: a[3], H: a[4], ox: a[5], oy: a[6], gx0: a[7], gy0: a[8], piece: structuredClone(piece),
      pidx: S.streamPieces.get(piece.c).indexOf(piece), nP: a[10], falls: a[11] ? a[11].slice() : null, up: a[12] });
  } else if (name === 'fallsSite') {
    calls.push({ name, raised: copy(a[0]), W: a[1], H: a[2], ox: a[3], oy: a[4], portCol: a[5], wayups: structuredClone(a[6]), gx0: a[7], gy0: a[8] });
  } else if (name === 'layBridge') {
    calls.push({ name, t: copy(a[0]), W: a[1], H: a[2], gx0: a[3], gy0: a[4], br: structuredClone(a[5]), bidx: S.bridgeList.indexOf(a[5]) });
  }
}

export function tap_build(ref, S, seed) {
  const calls = [];
  const errors = [];
  globalThis.LAND_TAP = (name, ...a) => record_call(S, calls, name, a);
  for (const c of build_cells(ref, S)) {
    try {
      ref.place.cellTerrain(seed, c % RW, (c / RW) | 0);
    } catch (e) {
      errors.push(c + ': ' + e.message);
    }
  }
  globalThis.LAND_TAP = null;
  return { calls, errors };
}

// ---- the replays ----

const window_of = (call, t) => ({ t, raised: Uint8Array.from(call.raised), mask: Uint8Array.from(call.mask), W: call.W, H: call.H, gx0: call.gx0, gy0: call.gy0 });

function replay_draw(ref, C, call, i) {
  const tR = copy(call.t);
  const mR = copy(call.mask);
  const tiles = ref.streams.drawStream(tR, copy(call.raised), mR, call.W, call.H, call.ox, call.oy, call.gx0, call.gy0, structuredClone(call.piece), call.nP, call.falls, call.up);
  const win = window_of(call, Uint8Array.from(call.t));
  const p = C.sp_by[C.sp_by_start[call.piece.c] + call.pidx];
  const f = call.falls;
  const n = land_draw_stream(C, win, call.ox, call.oy, p, f ? f[0] : 0, f ? f[1] : 0, f ? 1 : 0, call.up);
  const tag = `drawStream call ${i}`;
  if ((tiles === null ? 0 : tiles.length) !== n) return fail(tag + ' count', n);
  const flags = tiles === null ? [false, false, false] : [!!tiles.rIn, !!tiles.rOut, !!tiles.slope];
  if (tiles !== null && (flags[0] !== (C.dr_rin === 1) || flags[1] !== (C.dr_rout === 1) || flags[2] !== (C.dr_slope === 1))) return fail(tag + ' flags');
  return diff_typed(tiles || [], C.dr_tiles.subarray(0, n), tag + ' tiles') || diff_typed(tR, win.t, tag + ' t') || diff_typed(mR, win.mask, tag + ' mask');
}

// The windows of the drawStream calls are windows of the land too: fallsSite is also asked on them (the cell's port columns, with and without a way up), so a seed whose builds
// have no falls of their own still tries the search on raised land.
function probe_falls(ref, call, i, found) {
  const wayups = [[], [{ x: call.gx0 + call.ox + 12, y: call.gy0 + call.oy + 6, w: 2, h: 1 }]];
  for (const portCol of [call.ox + 8, call.ox + 14, call.ox + 20]) {
    for (const list of wayups) {
      const d = replay_falls(ref, { ...call, portCol, wayups: list }, i, found);
      if (d) return d;
    }
  }
  return null;
}

function replay_falls(ref, call, i, found) {
  const want = ref.streams.fallsSite(copy(call.raised), call.W, call.H, call.ox, call.oy, call.portCol, call.wayups, call.gx0, call.gy0);
  const wl = { n: call.wayups.length, x: Int32Array.from(call.wayups, (a) => a.x), y: Int32Array.from(call.wayups, (a) => a.y), w: Int32Array.from(call.wayups, (a) => a.w) };
  const out = new Float64Array(7);
  const got = land_falls_site({ raised: Uint8Array.from(call.raised), W: call.W, H: call.H }, call.ox, call.oy, call.portCol, wl, call.gx0, call.gy0, out);
  if (want === null) return got === 0 ? null : fail(`fallsSite call ${i}`);
  found.n++;
  const same = got === 1 && want.x === out[0] && want.lip === out[1] && want.run === out[2] && want.held === (out[3] === 1) && want.tier === out[4] && Object.is(want.d, out[5]);
  return same ? null : fail(`fallsSite call ${i}`);
}

function replay_bridge(ref, C, call, i, laid) {
  const tR = copy(call.t);
  const n = ref.streams.layBridge(tR, call.W, call.H, call.gx0, call.gy0, structuredClone(call.br));
  const win = { t: Uint8Array.from(call.t), W: call.W, H: call.H, gx0: call.gx0, gy0: call.gy0 };
  const m = land_lay_bridge(C, win, call.bidx);
  laid.n += n;
  return n === m ? diff_typed(tR, win.t, `layBridge call ${i}`) : fail(`layBridge call ${i} count`, m);
}

export function check_taps(ref, C, tapped, stats) {
  if (tapped.errors.length) return fail('build: ' + tapped.errors[0]);
  const found = { n: 0 };
  const laid = { n: 0 };
  for (let i = 0; i < tapped.calls.length; i++) {
    const call = tapped.calls[i];
    const d = call.name === 'drawStream' ? replay_draw(ref, C, call, i) : call.name === 'fallsSite' ? replay_falls(ref, call, i, found) : replay_bridge(ref, C, call, i, laid);
    if (d) return d;
    stats[call.name]++;
    const probe = call.name === 'drawStream' && i % 4 === 0 ? probe_falls(ref, call, i, found) : null;
    if (probe) return probe;
  }
  stats.found += found.n;
  stats.laid += laid.n;
  return C.rt.heap.refused === 0 ? null : fail('route heap refused a push', C.rt.heap.refused);
}

export function new_stats() {
  return { drawStream: 0, fallsSite: 0, layBridge: 0, found: 0, laid: 0 };
}

