// The old save's strikes into the record (format 12): the stray strike (exp.stray: { at, scope, cell, x, y }), the map's warned strike
// (exp.mstrike: { c, at }), the pass's flag (exp.passWarned), the action
// of the last hit (exp.hitAt, -99 before any), the hits of the expedition (exp.stats.hits), the place's warned strike (exp.live{}.strike: {
// x, y, at, peak }) and the stones struck on this expedition
// (exp.live{}.struck: { <stone id>: 1 }). Pure; no throw: what does not fit comes back as an error code or a dropped name through the scan.
import { MAP_CELLS, SAVE_ERR_FIELD, SAVE_ERR_SIZE } from '../data/save-limits.mjs';
import { STRUCK_SAVE_MAX, PS_SAVE_MAX, SCOPE_MAP, SCOPE_PLACE, HIT_NEVER } from '../data/strike.mjs';
import { scan_int, scan_add, scan_fail, scan_keys } from './scan.mjs';

const I32_MAX = 2147483647;
const I32_MIN = -2147483648;

function is_obj(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// exp.stray { at, scope, cell, x, y } or null.
function conv_stray(sc, rec, st) {
  if (st === null || st === undefined) return;
  if (!is_obj(st) || (st.scope !== 'patch' && st.scope !== 'map')) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  rec.sk_stray_on = 1;
  rec.sk_stray_at = scan_int(sc, st.at, 0, I32_MAX, 0);
  rec.sk_stray_scope = st.scope === 'patch' ? SCOPE_PLACE : SCOPE_MAP;
  rec.sk_stray_cell = scan_int(sc, st.cell, 0, MAP_CELLS - 1, 0);
  rec.sk_stray_x = scan_int(sc, st.x, 0, 255, 0);
  rec.sk_stray_y = scan_int(sc, st.y, 0, 255, 0);
  scan_keys(sc, 'exp.stray', st, ['at', 'scope', 'cell', 'x', 'y']);
}

// exp.mstrike { c, at } or null.
function conv_mstrike(sc, rec, strike) {
  if (strike === null || strike === undefined) return;
  if (!is_obj(strike)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  rec.sk_ms_on = 1;
  rec.sk_ms_cell = scan_int(sc, strike.c, 0, MAP_CELLS - 1, 0);
  rec.sk_ms_at = scan_int(sc, strike.at, 0, I32_MAX, 0);
  scan_keys(sc, 'exp.mstrike', strike, ['c', 'at']);
}

// The stones of one place struck on this expedition: the keys are stone ids (k<number>).
function conv_struck(sc, rec, cell, struck) {
  if (!is_obj(struck)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  for (const id of Object.keys(struck)) {
    const match = /^k([0-9]+)$/.exec(id);
    if (match === null) { scan_add(sc, 'exp.live{}.struck (an id that is not a stone)', 1); continue; }
    if (!struck[id]) continue;
    if (rec.ss_count >= STRUCK_SAVE_MAX) { scan_fail(sc, SAVE_ERR_SIZE); return; }
    rec.ss_cell[rec.ss_count] = cell;
    rec.ss_n[rec.ss_count] = +match[1];
    rec.ss_count += 1;
  }
}

// A place's warned strike { x, y, at, peak }: one entry of the record's list, by the place's cell.
function conv_place_strike(sc, rec, cell, st) {
  if (!is_obj(st)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  const count = rec.sk_ps_count;
  if (count >= PS_SAVE_MAX) { scan_fail(sc, SAVE_ERR_SIZE); return; }
  rec.sk_ps_cell[count] = cell;
  rec.sk_ps_x[count] = scan_int(sc, st.x, 0, 255, 0);
  rec.sk_ps_y[count] = scan_int(sc, st.y, 0, 255, 0);
  rec.sk_ps_at[count] = scan_int(sc, st.at, 0, I32_MAX, 0);
  rec.sk_ps_peak[count] = st.peak ? 1 : 0;
  rec.sk_ps_count = count + 1;
  scan_keys(sc, 'exp.live{}.strike', st, ['x', 'y', 'at', 'peak']);
}

// The place cell of a live key, or -1.
function live_cell(key) {
  return /^[0-9]+$/.test(key) && +key < MAP_CELLS ? +key : -1;
}

// Every place of exp.live holds its stones struck and its warned strike apart: all of them are taken, in the order of the cells.
function conv_live_strikes(sc, rec, live) {
  const keys = Object.keys(live).filter((k) => live_cell(k) >= 0 && is_obj(live[k])).sort((first, second) => +first - +second);
  for (const key of keys) {
    const cell = live_cell(key);
    if (live[key].struck !== undefined && live[key].struck !== null) conv_struck(sc, rec, cell, live[key].struck);
    if (live[key].strike !== undefined && live[key].strike !== null) conv_place_strike(sc, rec, cell, live[key].strike);
  }
}

// The pass's flag, the action of the last hit (-99 before any) and the hits of exp.stats; the other counters of exp.stats are left out.
function conv_hits(sc, rec, ex) {
  rec.sk_pass = ex.passWarned ? 1 : 0;
  rec.sk_hit_at = ex.hitAt === undefined || ex.hitAt === null ? HIT_NEVER : scan_int(sc, ex.hitAt, I32_MIN, I32_MAX, HIT_NEVER);
  if (!is_obj(ex.stats)) return;
  rec.sk_hits = ex.stats.hits === undefined ? 0 : scan_int(sc, ex.stats.hits, 0, I32_MAX, 0);
  const others = Object.keys(ex.stats).filter((k) => k !== 'hits').length;
  if (others > 0) scan_add(sc, 'exp.stats (all but hits)', others);
}

const MAT_AT = { e: 0, d: 1, s: 2 };   // the reference's supply keys in the record's order (MAT_E, MAT_D, MAT_S)
const MAT_FIELD = ['sk_dark_e', 'sk_dark_d', 'sk_dark_s'];

// exp.dark (1 while the Probe is dark) and exp.darkRep ({ dropped, lost: [{ k, text: '<n> <supply>' }] }): the dark flag, the
// pods that fell and each supply lost.
function conv_dark(sc, rec, ex) {
  rec.sk_dark = ex.dark ? 1 : 0;
  if (ex.darkRep === undefined || ex.darkRep === null) return;
  const dark = ex.darkRep;
  if (!is_obj(dark) || !Array.isArray(dark.lost)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  rec.sk_dark_pods = scan_int(sc, dark.dropped, 0, 255, 0);
  for (const lost of dark.lost) if (!conv_lost(sc, rec, lost)) return;
  scan_keys(sc, 'exp.darkRep', dark, ['dropped', 'lost']);
}

// One supply lost: { k: 'e' | 'd' | 's', text: '<n> <supply>' }. Returns 0 when it is not one (the save is refused).
function conv_lost(sc, rec, lost) {
  const match = is_obj(lost) && typeof lost.text === 'string' ? /^([0-9]+) /.exec(lost.text) : null;
  if (!is_obj(lost) || MAT_AT[lost.k] === undefined || match === null) { scan_fail(sc, SAVE_ERR_FIELD); return 0; }
  rec[MAT_FIELD[MAT_AT[lost.k]]] = scan_int(sc, +match[1], 0, 255, 0);
  return 1;
}

// regions[].map.skulls: { <cell>: <the key of the place that holds the pods> } (the key is the cell's own, or 1 in an old save; a
// cave's key is its own): a skull on a cell whose place holds the pods is a byte on the cell.
// A skull under a cave stays left out.
export function conv_skulls(sc, rec, skulls) {
  if (skulls === undefined || skulls === null) return;
  if (!is_obj(skulls)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  for (const k of Object.keys(skulls)) {
    const own = skulls[k] === 1 || String(skulls[k]) === k;
    if (!/^[0-9]+$/.test(k) || +k >= MAP_CELLS || !own) { scan_add(sc, 'regions[].map.skulls (a skull under a cave)', 1); continue; }
    rec.sk_skull[+k] = 1;
  }
}

// s: the old save after the chain. The keys it takes are named in convert.mjs (exp.live's strike and struck, exp's stray, mstrike,
// passWarned, hitAt, stats, dark and darkRep).
export function conv_strike(sc, rec, save) {
  const ex = is_obj(save.exp) ? save.exp : null;
  if (ex === null) return;
  conv_dark(sc, rec, ex);
  conv_stray(sc, rec, ex.stray);
  conv_mstrike(sc, rec, ex.mstrike);
  conv_hits(sc, rec, ex);
  conv_live_strikes(sc, rec, is_obj(ex.live) ? ex.live : {});
}
