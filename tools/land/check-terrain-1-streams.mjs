// The terrain checker's stream parts (rewrite-land-terrain-1): flowClasses, streamPieces for every cell and bridgeList of the reference
// beside the port's; and drawStream, fallsSite and layBridge on
// every call the reference makes while it builds 12 cells of a seed. The calls are tapped (rule 7): the private copy of gen7/streams.mjs
// hands each call's arguments, cloned, to globalThis.LAND_TAP
// before it runs; the checker then runs the reference's own function and the port's on two copies of the same
// window and compares the windows byte for byte.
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

function check_piece(want, ctx, piece, cell) {
  const same = want.fid === ID_WORDS[FK_STREAM] + '-' + ctx.sp_fid[piece] && want.c === ctx.sp_c[piece] && want.wIn === ctx.sp_w_in[piece]
    && want.wOut === ctx.sp_w_out[piece]
    && want.bend[0] === ctx.sp_bend_x[piece] && want.bend[1] === ctx.sp_bend_y[piece] && want.mouth === (ctx.sp_mouth[piece] === 1)
      && want.fromRaised === (ctx.sp_from_raised[piece] === 1)
    && want.source === (ctx.sp_source[piece] === 1) && (want.drop ?? null) === DROP_WORDS[ctx.sp_drop[piece]];
  if (!same) return fail('streamPieces', cell);
  return check_port(want.in, ctx.sp_in_side[piece], ctx.sp_in_off[piece], 'streamPieces.in')
    || check_port(want.out, ctx.sp_out_side[piece], ctx.sp_out_off[piece], 'streamPieces.out');
}

export function check_pieces(ref, ref_ctx, ctx) {
  const fc = ref.streams.flowClasses(ref_ctx.re);
  if (!Object.is(fc.t1, ctx.fc_t1) || !Object.is(fc.t2, ctx.fc_t2)) return fail('flowClasses');
  const sp = ref.streams.streamPieces(ref_ctx);
  let total = 0;
  for (let cell = 0; cell < NR; cell++) {
    const want = sp.get(cell) || [];
    total += want.length;
    if (want.length !== ctx.sp_by_start[cell + 1] - ctx.sp_by_start[cell]) return fail('streamPieces.count', cell);
    for (let j = 0; j < want.length; j++) {
      const difference = check_piece(want[j], ctx, ctx.sp_by[ctx.sp_by_start[cell] + j], cell);
      if (difference) return difference;
    }
  }
  return total === ctx.sp_n ? null : fail('streamPieces.total', ctx.sp_n);
}

export function check_bridge_list(ref, ref_ctx, ctx) {
  const want = ref.streams.bridgeList(ref_ctx, (from, to) => ref.place.portOff(ref_ctx, from, to));
  if (want.length !== ctx.bl_n) return fail('bridgeList.count', ctx.bl_n);
  for (let bridge_index = 0; bridge_index < want.length; bridge_index++) {
    const want_bridge = want[bridge_index];
    const cells = want_bridge.cells.map((point) => point[1] * RW + point[0]);
    const same = cells.length === ctx.tr_br_n[bridge_index] && cells.every((cell, k) => cell === ctx.tr_br_cells[bridge_index * 2 + k])
      && (want_bridge.axis === 'x' ? 1 : 2) === ctx.tr_br_axis[bridge_index] && want_bridge.off === ctx.bl_off[bridge_index];
    if (!same) return fail('bridgeList', bridge_index);
  }
  return null;
}

// ---- the 12 cells the reference builds, and its calls tapped ----

// The cells to build: up to 4 where a stream comes out of a face (the falls), 3 of a bridge's span, up to 5 of
// other streams, then cells spread over the land.
function build_cells(ref, ref_ctx) {
  const sp = ref.streams.streamPieces(ref_ctx);
  const falls = [];
  const plain = [];
  for (const [cell, list] of sp) {
    if (list.some((piece) => piece.fromRaised && piece.drop === 'falls' && piece.in && piece.in.side === 'n')) falls.push(cell);
    else plain.push(cell);
  }
  const bridges = ref.streams.bridgeList(ref_ctx,
    (from, to) => ref.place.portOff(ref_ctx, from, to)).map((bridge) => bridge.cells[bridge.cells.length >> 1][1] * RW
    + bridge.cells[bridge.cells.length >> 1][0]);
  const cells = [];
  const add = (cell) => { if (cells.length < BUILD_CELLS && !cells.includes(cell)) cells.push(cell); };
  falls.slice(0, 4).forEach(add);
  bridges.slice(0, 3).forEach(add);
  plain.filter((cell, i) => i % 7 === 0).slice(0, 5).forEach(add);
  for (let cell = 1000; cells.length < BUILD_CELLS && cell < NR; cell += 211) if (ref_ctx.landC[cell] !== 4) add(cell);
  return cells;
}

const copy = (array) => array.slice();

function record_call(ref_ctx, calls, name, args) {
  if (name === 'drawStream') {
    const piece = args[9];
    calls.push({ name, t: copy(args[0]), raised: copy(args[1]), mask: copy(args[2]), W: args[3], H: args[4], ox: args[5], oy: args[6],
      gx0: args[7], gy0: args[8], piece: structuredClone(piece),
      pidx: ref_ctx.streamPieces.get(piece.c).indexOf(piece), nP: args[10], falls: args[11] ? args[11].slice() : null, up: args[12] });
  } else if (name === 'fallsSite') {
    calls.push({ name, raised: copy(args[0]), W: args[1], H: args[2], ox: args[3], oy: args[4], portCol: args[5],
      wayups: structuredClone(args[6]), gx0: args[7], gy0: args[8] });
  } else if (name === 'layBridge') {
    calls.push({ name, t: copy(args[0]), W: args[1], H: args[2], gx0: args[3], gy0: args[4], br: structuredClone(args[5]),
      bidx: ref_ctx.bridgeList.indexOf(args[5]) });
  }
}

export function tap_build(ref, ref_ctx, seed) {
  const calls = [];
  const errors = [];
  globalThis.LAND_TAP = (name, ...args) => record_call(ref_ctx, calls, name, args);
  for (const cell of build_cells(ref, ref_ctx)) {
    try {
      ref.place.cellTerrain(seed, cell % RW, (cell / RW) | 0);
    } catch (error) {
      errors.push(cell + ': ' + error.message);
    }
  }
  globalThis.LAND_TAP = null;
  return { calls, errors };
}

// ---- the replays ----

const window_of = (call, tiles) => ({ t: tiles, raised: Uint8Array.from(call.raised), mask: Uint8Array.from(call.mask), W: call.W,
  H: call.H, gx0: call.gx0, gy0: call.gy0 });

function replay_draw(ref, ctx, call, i) {
  const tR = copy(call.t);
  const mR = copy(call.mask);
  const tiles = ref.streams.drawStream(tR, copy(call.raised), mR, call.W, call.H, call.ox, call.oy, call.gx0, call.gy0,
    structuredClone(call.piece), call.nP, call.falls, call.up);
  const win = window_of(call, Uint8Array.from(call.t));
  const piece = ctx.sp_by[ctx.sp_by_start[call.piece.c] + call.pidx];
  const falls = call.falls;
  const count = land_draw_stream(ctx, win, call.ox, call.oy, piece, falls ? falls[0] : 0, falls ? falls[1] : 0, falls ? 1 : 0, call.up);
  const tag = `drawStream call ${i}`;
  if ((tiles === null ? 0 : tiles.length) !== count) return fail(tag + ' count', count);
  const flags = tiles === null ? [false, false, false] : [!!tiles.rIn, !!tiles.rOut, !!tiles.slope];
  if (tiles !== null && (flags[0] !== (ctx.dr_rin === 1) || flags[1] !== (ctx.dr_rout === 1) || flags[2] !== (ctx.dr_slope === 1)))
    return fail(tag + ' flags');
  return diff_typed(tiles || [], ctx.dr_tiles.subarray(0, count), tag + ' tiles') || diff_typed(tR, win.t, tag + ' t')
    || diff_typed(mR, win.mask, tag + ' mask');
}

// The windows of the drawStream calls are windows of the land too: fallsSite is also asked on them (the cell's port columns, with
// and without a way up), so a seed whose builds
// have no falls of their own still tries the search on raised land.
function probe_falls(ref, call, i, found) {
  const wayups = [[], [{ x: call.gx0 + call.ox + 12, y: call.gy0 + call.oy + 6, w: 2, h: 1 }]];
  for (const portCol of [call.ox + 8, call.ox + 14, call.ox + 20]) {
    for (const list of wayups) {
      const difference = replay_falls(ref, { ...call, portCol, wayups: list }, i, found);
      if (difference) return difference;
    }
  }
  return null;
}

function replay_falls(ref, call, i, found) {
  const want = ref.streams.fallsSite(copy(call.raised), call.W, call.H, call.ox, call.oy, call.portCol, call.wayups, call.gx0, call.gy0);
  const wl = { n: call.wayups.length, x: Int32Array.from(call.wayups, (wayup) => wayup.x),
    y: Int32Array.from(call.wayups, (wayup) => wayup.y), w: Int32Array.from(call.wayups, (wayup) => wayup.w) };
  const out = new Float64Array(7);
  const got = land_falls_site({ raised: Uint8Array.from(call.raised), W: call.W, H: call.H }, call.ox, call.oy, call.portCol, wl, call.gx0,
    call.gy0, out);
  if (want === null) return got === 0 ? null : fail(`fallsSite call ${i}`);
  found.n++;
  const same = got === 1 && want.x === out[0] && want.lip === out[1] && want.run === out[2] && want.held === (out[3] === 1)
    && want.tier === out[4] && Object.is(want.d, out[5]);
  return same ? null : fail(`fallsSite call ${i}`);
}

function replay_bridge(ref, ctx, call, i, laid) {
  const tR = copy(call.t);
  const want = ref.streams.layBridge(tR, call.W, call.H, call.gx0, call.gy0, structuredClone(call.br));
  const win = { t: Uint8Array.from(call.t), W: call.W, H: call.H, gx0: call.gx0, gy0: call.gy0 };
  const got = land_lay_bridge(ctx, win, call.bidx);
  laid.n += want;
  return want === got ? diff_typed(tR, win.t, `layBridge call ${i}`) : fail(`layBridge call ${i} count`, got);
}

export function check_taps(ref, ctx, tapped, stats) {
  if (tapped.errors.length) return fail('build: ' + tapped.errors[0]);
  const found = { n: 0 };
  const laid = { n: 0 };
  for (let i = 0; i < tapped.calls.length; i++) {
    const call = tapped.calls[i];
    const difference = call.name === 'drawStream' ? replay_draw(ref, ctx, call, i) : call.name === 'fallsSite'
      ? replay_falls(ref, call, i, found) : replay_bridge(ref, ctx, call, i, laid);
    if (difference) return difference;
    stats[call.name]++;
    const probe = call.name === 'drawStream' && i % 4 === 0 ? probe_falls(ref, call, i, found) : null;
    if (probe) return probe;
  }
  stats.found += found.n;
  stats.laid += laid.n;
  return ctx.rt.heap.refused === 0 ? null : fail('route heap refused a push', ctx.rt.heap.refused);
}

export function new_stats() {
  return { drawStream: 0, fallsSite: 0, layBridge: 0, found: 0, laid: 0 };
}

