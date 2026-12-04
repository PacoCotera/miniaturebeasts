// The terrain-2 checker's marks (rewrite-land-terrain-2-3): what the reference's windowOf hands over at each stage mark
// (check-terrain-2-taps.mjs), laid into the port's
// window record, and compared with what a stage of the port made.
// A mark is { label, a } with a the payload of its tap line copied: a typed array is cloned, a list of ways up or falls slots becomes
// records of numbers, a stretch of a
// stream { c, fid, tiles }.
import { fail } from './check-terrain-1-util.mjs';

const FIELDS = { forest: 'forest', rock: 'rock', wet: 'wet', scrub: 'scrub', push: 'push', shoreOf: 'shore' };
const MASKS = {
  t: 't', raised: 'raised', recipe: 'recipe', streamMask: 'mask', portHold: 'hold', ground: 'ground', lane: 'lane',
  pathTop: 'pathtop', topFree: 'topfree',
};
const GATED = { gate: 'gate', gaps: 'gaps' };

// The reference names a stream 'stream-15'; the port numbers it.
function stream_number(fid) {
  return Number(String(fid).replace(/\D/g, ''));
}

function list_copy(list) {
  return list.map((row) => ({ ...row, held: row.held === undefined ? 0 : Number(row.held) }));
}

// One tap payload cloned: the arrays by copy, the lists as plain records.
export function copy_payload(payload) {
  const copy = {};
  for (const [k, value] of Object.entries(payload)) {
    if (k === 'wayups' || k === 'fallsSlots') copy[k] = list_copy(value);
    else if (k === 'streamRuns') copy[k] = value.map((run) => ({ c: run.p.c, fid: stream_number(run.p.fid), tiles
      : Int32Array.from(run.tiles) }));
    else copy[k] = value.slice();
  }
  return copy;
}

function list_lay(list, src) {
  list.n = src.length;
  src.forEach((row, i) => {
    for (const k of Object.keys(list)) if (k !== 'n' && row[k] !== undefined) list[k][i] = Number(row[k]);
  });
}

function runs_lay(win, ctx, src) {
  const runs = win.runs;
  runs.n = src.length;
  runs.ntiles = 0;
  src.forEach((run, k) => {
    runs.p[k] = -1;
    for (let piece = 0; piece < ctx.sp_n; piece++) if (ctx.sp_c[piece] === run.c && ctx.sp_fid[piece] === run.fid
      && runs.p[k] < 0) runs.p[k] = piece;
    runs.start[k] = runs.ntiles;
    runs.len[k] = run.tiles.length;
    runs.tiles.set(run.tiles, runs.ntiles);
    runs.ntiles += run.tiles.length;
  });
}

// Lays the payload of one mark into the window record.
function lay_one(win, ctx, payload) {
  for (const [k, value] of Object.entries(payload)) {
    if (FIELDS[k]) win[FIELDS[k]].set(value);
    else if (MASKS[k]) win[MASKS[k]].set(value);
    else if (GATED[k]) win.K[GATED[k]].set(value);
    else if (k === 'wayups') list_lay(win.wayups, value);
    else if (k === 'fallsSlots') list_lay(win.falls, value);
    else if (k === 'streamRuns') runs_lay(win, ctx, value);
  }
}

// Lays every mark up to and including index `upto` in order, so each array is as the reference last had it.
export function lay_marks(win, ctx, marks, upto) {
  for (let mark = 0; mark <= upto; mark++) lay_one(win, ctx, marks[mark].a);
}

function typed_diff(label, key, want, got, width, gx0, gy0) {
  for (let i = 0; i < want.length; i++) {
    if (Object.is(want[i], got[i])) continue;
    const at = `tile ${gx0 + (i % width)},${gy0 + ((i / width) | 0)}`;
    return fail(`${label}.${key} at ${at}: reference ${got[i]}, port ${want[i]}`, i);
  }
  return null;
}

function list_diff(label, key, list, want, fields) {
  if (list.n !== want.length) return fail(`${label}.${key} count: reference ${want.length}, port ${list.n}`, -1);
  for (let i = 0; i < list.n; i++) {
    for (const field of fields) {
      if (list[field][i] !== Number(want[i][field]))
        return fail(`${label}.${key}[${i}].${field}: reference ${want[i][field]}, port ${list[field][i]}`, i);
    }
  }
  return null;
}

function runs_diff(label, win, ctx, want) {
  const runs = win.runs;
  if (runs.n !== want.length) return fail(`${label}.runs count: reference ${want.length}, port ${runs.n}`, -1);
  for (let k = 0; k < runs.n; k++) {
    const piece = runs.p[k];
    if (piece < 0 || ctx.sp_c[piece] !== want[k].c || ctx.sp_fid[piece] !== want[k].fid) return fail(`${label}.runs[${k}] piece`, k);
    if (runs.len[k] !== want[k].tiles.length) {
      return fail(`${label}.runs[${k}] length: reference ${want[k].tiles.length}, port ${runs.len[k]}`, k);
    }
    for (let i = 0; i < runs.len[k]; i++) {
      if (runs.tiles[runs.start[k] + i] !== want[k].tiles[i]) return fail(`${label}.runs[${k}].tiles[${i}]`, k);
    }
  }
  return null;
}

// The window record against the payload of a mark: every key the payload names; null when equal, else { key, index } with the first tile.
export function diff_marks(win, ctx, label, payload) {
  for (const [k, value] of Object.entries(payload)) {
    let difference = null;
    if (FIELDS[k]) difference = typed_diff(label, k, win[FIELDS[k]], value, win.W, win.gx0, win.gy0);
    else if (MASKS[k]) difference = typed_diff(label, k, win[MASKS[k]], value, win.W, win.gx0, win.gy0);
    else if (GATED[k]) difference = typed_diff(label, k, win.K[GATED[k]], value, win.W, win.gx0, win.gy0);
    else if (k === 'wayups') difference = list_diff(label, k, win.wayups, value, ['x', 'y', 'w', 'h']);
    else if (k === 'fallsSlots') difference = list_diff(label, k, win.falls, value, ['x', 'y', 'w', 'h', 'held', 'run']);
    else if (k === 'streamRuns') difference = runs_diff(label, win, ctx, value);
    if (difference) return difference;
  }
  return null;
}

// The final answer of windowGaps (t, gaps, wayups, falls, banks) against the record.
export function diff_result(win, ctx, res) {
  const payload = { t: res.t, gaps: res.gaps, wayups: res.wayups, fallsSlots: res.falls };
  const difference = diff_marks(win, ctx, 'result', payload);
  return difference || list_diff('result', 'banks', win.banks, res.banks, ['x', 'y', 'w', 'h']);
}
