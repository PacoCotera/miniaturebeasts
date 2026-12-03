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

function list_copy(a) {
  return a.map((o) => ({ ...o, held: o.held === undefined ? 0 : Number(o.held) }));
}

// One tap payload cloned: the arrays by copy, the lists as plain records.
export function copy_payload(payload) {
  const a = {};
  for (const [k, v] of Object.entries(payload)) {
    if (k === 'wayups' || k === 'fallsSlots') a[k] = list_copy(v);
    else if (k === 'streamRuns') a[k] = v.map((r) => ({ c: r.p.c, fid: stream_number(r.p.fid), tiles: Int32Array.from(r.tiles) }));
    else a[k] = v.slice();
  }
  return a;
}

function list_lay(L, src) {
  L.n = src.length;
  src.forEach((o, i) => {
    for (const k of Object.keys(L)) if (k !== 'n' && o[k] !== undefined) L[k][i] = Number(o[k]);
  });
}

function runs_lay(win, C, src) {
  const R = win.runs;
  R.n = src.length;
  R.ntiles = 0;
  src.forEach((r, k) => {
    R.p[k] = -1;
    for (let p = 0; p < C.sp_n; p++) if (C.sp_c[p] === r.c && C.sp_fid[p] === r.fid && R.p[k] < 0) R.p[k] = p;
    R.start[k] = R.ntiles;
    R.len[k] = r.tiles.length;
    R.tiles.set(r.tiles, R.ntiles);
    R.ntiles += r.tiles.length;
  });
}

// Lays the payload of one mark into the window record.
function lay_one(win, C, a) {
  for (const [k, v] of Object.entries(a)) {
    if (FIELDS[k]) win[FIELDS[k]].set(v);
    else if (MASKS[k]) win[MASKS[k]].set(v);
    else if (GATED[k]) win.K[GATED[k]].set(v);
    else if (k === 'wayups') list_lay(win.wayups, v);
    else if (k === 'fallsSlots') list_lay(win.falls, v);
    else if (k === 'streamRuns') runs_lay(win, C, v);
  }
}

// Lays every mark up to and including index `upto` in order, so each array is as the reference last had it.
export function lay_marks(win, C, marks, upto) {
  for (let m = 0; m <= upto; m++) lay_one(win, C, marks[m].a);
}

function typed_diff(label, key, a, b, W, gx0, gy0) {
  for (let i = 0; i < a.length; i++) {
    if (Object.is(a[i], b[i])) continue;
    const at = `tile ${gx0 + (i % W)},${gy0 + ((i / W) | 0)}`;
    return fail(`${label}.${key} at ${at}: reference ${b[i]}, port ${a[i]}`, i);
  }
  return null;
}

function list_diff(label, key, L, want, fields) {
  if (L.n !== want.length) return fail(`${label}.${key} count: reference ${want.length}, port ${L.n}`, -1);
  for (let i = 0; i < L.n; i++) {
    for (const f of fields) {
      if (L[f][i] !== Number(want[i][f])) return fail(`${label}.${key}[${i}].${f}: reference ${want[i][f]}, port ${L[f][i]}`, i);
    }
  }
  return null;
}

function runs_diff(label, win, C, want) {
  const R = win.runs;
  if (R.n !== want.length) return fail(`${label}.runs count: reference ${want.length}, port ${R.n}`, -1);
  for (let k = 0; k < R.n; k++) {
    const p = R.p[k];
    if (p < 0 || C.sp_c[p] !== want[k].c || C.sp_fid[p] !== want[k].fid) return fail(`${label}.runs[${k}] piece`, k);
    if (R.len[k] !== want[k].tiles.length) {
      return fail(`${label}.runs[${k}] length: reference ${want[k].tiles.length}, port ${R.len[k]}`, k);
    }
    for (let i = 0; i < R.len[k]; i++) {
      if (R.tiles[R.start[k] + i] !== want[k].tiles[i]) return fail(`${label}.runs[${k}].tiles[${i}]`, k);
    }
  }
  return null;
}

// The window record against the payload of a mark: every key the payload names; null when equal, else { key, index } with the first tile.
export function diff_marks(win, C, label, a) {
  for (const [k, v] of Object.entries(a)) {
    let d = null;
    if (FIELDS[k]) d = typed_diff(label, k, win[FIELDS[k]], v, win.W, win.gx0, win.gy0);
    else if (MASKS[k]) d = typed_diff(label, k, win[MASKS[k]], v, win.W, win.gx0, win.gy0);
    else if (GATED[k]) d = typed_diff(label, k, win.K[GATED[k]], v, win.W, win.gx0, win.gy0);
    else if (k === 'wayups') d = list_diff(label, k, win.wayups, v, ['x', 'y', 'w', 'h']);
    else if (k === 'fallsSlots') d = list_diff(label, k, win.falls, v, ['x', 'y', 'w', 'h', 'held', 'run']);
    else if (k === 'streamRuns') d = runs_diff(label, win, C, v);
    if (d) return d;
  }
  return null;
}

// The final answer of windowGaps (t, gaps, wayups, falls, banks) against the record.
export function diff_result(win, C, res) {
  const a = { t: res.t, gaps: res.gaps, wayups: res.wayups, fallsSlots: res.falls };
  const d = diff_marks(win, C, 'result', a);
  return d || list_diff('result', 'banks', win.banks, res.banks, ['x', 'y', 'w', 'h']);
}
