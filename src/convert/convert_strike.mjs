// The old save's strikes into the record (format 12): the stray strike (exp.stray: { at, scope, cell, x, y }), the map's warned strike
// (exp.mstrike: { c, at }), the pass's flag (exp.passWarned), the action
// of the last hit (exp.hitAt, -99 before any), the hits of the expedition (exp.stats.hits), the place's warned strike (exp.live{}.strike: {
// x, y, at, peak }) and the stones struck on this expedition
// (exp.live{}.struck: { <stone id>: 1 }). Pure; no throw: what does not fit comes back as an error code or a dropped name through the scan.
// The record holds one warned strike of a place (docs/differences.md): the one in the place he stands in, else the first by cell; the
// others are listed.
import { MAP_CELLS, SAVE_ERR_FIELD, SAVE_ERR_SIZE } from '../data/save-limits.mjs';
import { STRUCK_SAVE_MAX, SCOPE_MAP, SCOPE_PLACE, HIT_NEVER } from '../data/strike.mjs';
import { scan_int, scan_add, scan_fail, scan_keys } from './scan.mjs';

const I32_MAX = 2147483647;
const I32_MIN = -2147483648;

function is_obj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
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
function conv_mstrike(sc, rec, m) {
  if (m === null || m === undefined) return;
  if (!is_obj(m)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  rec.sk_ms_on = 1;
  rec.sk_ms_cell = scan_int(sc, m.c, 0, MAP_CELLS - 1, 0);
  rec.sk_ms_at = scan_int(sc, m.at, 0, I32_MAX, 0);
  scan_keys(sc, 'exp.mstrike', m, ['c', 'at']);
}

// The stones of one place struck on this expedition: the keys are stone ids (k<number>).
function conv_struck(sc, rec, cell, struck) {
  if (!is_obj(struck)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  for (const id of Object.keys(struck)) {
    const m = /^k([0-9]+)$/.exec(id);
    if (m === null) { scan_add(sc, 'exp.live{}.struck (an id that is not a stone)', 1); continue; }
    if (!struck[id]) continue;
    if (rec.ss_count >= STRUCK_SAVE_MAX) { scan_fail(sc, SAVE_ERR_SIZE); return; }
    rec.ss_cell[rec.ss_count] = cell;
    rec.ss_n[rec.ss_count] = +m[1];
    rec.ss_count += 1;
  }
}

// A place's warned strike { x, y, at, peak }: kept as the record's one.
function conv_place_strike(sc, rec, cell, st) {
  if (!is_obj(st)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  rec.sk_ps_on = 1;
  rec.sk_ps_cell = cell;
  rec.sk_ps_x = scan_int(sc, st.x, 0, 255, 0);
  rec.sk_ps_y = scan_int(sc, st.y, 0, 255, 0);
  rec.sk_ps_at = scan_int(sc, st.at, 0, I32_MAX, 0);
  rec.sk_ps_peak = st.peak ? 1 : 0;
  scan_keys(sc, 'exp.live{}.strike', st, ['x', 'y', 'at', 'peak']);
}

// The place cell of a live key, or -1.
function live_cell(key) {
  return /^[0-9]+$/.test(key) && +key < MAP_CELLS ? +key : -1;
}

// The cell the place's strike of the record is kept for: the place he stands in (exp.patch.key), else the first pending one in key order.
function strike_keys(live, here) {
  const pending = (k) => live_cell(k) >= 0 && is_obj(live[k]) && live[k].strike !== undefined && live[k].strike !== null;
  const keys = Object.keys(live).filter(pending);
  if (here !== null && keys.includes(here)) return [here, keys.filter((k) => k !== here)];
  return [keys.length > 0 ? keys[0] : null, keys.slice(1)];
}

function conv_live_strikes(sc, rec, live, here) {
  for (const key of Object.keys(live)) {
    const cell = live_cell(key);
    if (cell < 0 || !is_obj(live[key])) continue;
    if (live[key].struck !== undefined && live[key].struck !== null) conv_struck(sc, rec, cell, live[key].struck);
  }
  const [keep, others] = strike_keys(live, here);
  if (keep !== null) conv_place_strike(sc, rec, live_cell(keep), live[keep].strike);
  if (others.length > 0) scan_add(sc, 'exp.live{}.strike (a second place\'s)', others.length);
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

// s: the old save after the chain. The keys it takes are named in convert.mjs (exp.live's strike and struck, exp's stray, mstrike,
// passWarned, hitAt and stats).
export function conv_strike(sc, rec, s) {
  const ex = is_obj(s.exp) ? s.exp : null;
  if (ex === null) return;
  conv_stray(sc, rec, ex.stray);
  conv_mstrike(sc, rec, ex.mstrike);
  conv_hits(sc, rec, ex);
  const here = is_obj(ex.patch) && ex.patch.key !== undefined ? String(ex.patch.key) : null;
  conv_live_strikes(sc, rec, is_obj(ex.live) ? ex.live : {}, here);
}
