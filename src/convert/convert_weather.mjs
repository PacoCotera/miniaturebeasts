// The old save's weather into the record (format 7): the band (exp.storm), the bank (exp.fog), whether the expedition had a storm and the
// trip's flag, the cells marked for the turn (exp.stormCells and day.pend.storm, one list of cells: the world turn reads both and spends
// both), and the cell the last expedition ended on (the map's lastPos, the reference's ui.lastPos). The reference's constants are the
// rewrite's (data/weather.mjs): a band of another speed or width, or a bank of another radius, goes to the left-out list. Pure; no throw.
import { MAP_CELLS, SAVE_ERR_FIELD } from '../data/save-limits.mjs';
import { BAND_W, BAND_SPEED, BANK_RADIUS, WD_BAND_X, WD_BANK_X, WD_BANK_Y, WD_BANK_DX, WD_BANK_DY } from '../data/weather.mjs';
import { scan_int, scan_add, scan_fail, scan_keys } from './scan.mjs';

const BIG = Number.MAX_SAFE_INTEGER;

function is_obj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// A number of the old save that the record keeps as a double: any finite number; anything else is an error.
function scan_double(sc, v, dflt) {
  if (v === undefined || v === null) return dflt;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  scan_fail(sc, SAVE_ERR_FIELD);
  return dflt;
}

// exp.storm { x, dir, w, v, t } or null.
function conv_band(sc, rec, st) {
  if (st === null || st === undefined) return;
  if (!is_obj(st)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  rec.wx_band_on = 1;
  rec.wx_d[WD_BAND_X] = scan_double(sc, st.x, 0);
  rec.wx_band_dir = st.dir === -1 ? -1 : 1;
  if (st.dir !== -1 && st.dir !== 1) scan_fail(sc, SAVE_ERR_FIELD);
  rec.wx_band_t = scan_int(sc, st.t === undefined ? 0 : st.t, 0, BIG, 0);
  if (st.w !== BAND_W) scan_add(sc, 'exp.storm.w', 1);
  if (st.v !== BAND_SPEED) scan_add(sc, 'exp.storm.v', 1);
  scan_keys(sc, 'exp.storm', st, ['x', 'dir', 'w', 'v', 't']);
}

// exp.fog { x, y, r, dx, dy, at } or null.
function conv_bank(sc, rec, f) {
  if (f === null || f === undefined) return;
  if (!is_obj(f)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  rec.wx_bank_on = 1;
  rec.wx_d[WD_BANK_X] = scan_double(sc, f.x, 0);
  rec.wx_d[WD_BANK_Y] = scan_double(sc, f.y, 0);
  rec.wx_d[WD_BANK_DX] = scan_double(sc, f.dx, 0);
  rec.wx_d[WD_BANK_DY] = scan_double(sc, f.dy, 0);
  rec.wx_bank_at = scan_int(sc, f.at, 0, BIG, 0);
  if (f.r !== BANK_RADIUS) scan_add(sc, 'exp.fog.r', 1);
  scan_keys(sc, 'exp.fog', f, ['x', 'y', 'dx', 'dy', 'r', 'at']);
}

// A cell of a mark: a whole number in the map. Keys of an object (exp.stormCells) or a list (day.pend.storm).
function mark_cell(sc, rec, v, field) {
  const c = typeof v === 'string' && /^[0-9]+$/.test(v) ? +v : v;
  if (typeof c === 'number' && Number.isInteger(c) && c >= 0 && c < MAP_CELLS) {
    rec.wx_marks[c] = 1;
    return c;
  }
  scan_add(sc, field, 1);
  return -1;
}

// A cell of the day's pending list: marked, and kept in the order the list has it (once).
function kept_cell(sc, rec, v) {
  const c = mark_cell(sc, rec, v, 'day.pend.storm (an entry that is not a cell)');
  if (c < 0) return;
  for (let i = 0; i < rec.wx_kept_n; i++) if (rec.wx_kept[i] === c) return;
  rec.wx_kept[rec.wx_kept_n] = c;
  rec.wx_kept_n += 1;
}

// The marks of the expedition's flashes and the day's pending list of them.
function conv_marks(sc, rec, ex, day) {
  if (ex && is_obj(ex.stormCells))
    for (const k of Object.keys(ex.stormCells)) mark_cell(sc, rec, k, 'exp.stormCells (a key that is not a cell)');
  else if (ex && ex.stormCells !== undefined && ex.stormCells !== null) scan_fail(sc, SAVE_ERR_FIELD);
  const pend = day && is_obj(day.pend) ? day.pend : null;
  if (pend && Array.isArray(pend.storm)) for (const c of pend.storm) kept_cell(sc, rec, c);
  else if (pend && pend.storm !== undefined && pend.storm !== null) scan_fail(sc, SAVE_ERR_FIELD);
  if (pend) scan_keys(sc, 'day.pend', pend, ['storm']);
}

// s: the old save after the chain. The keys it takes are named in convert.mjs (exp, day) and map keys of the one region.
export function conv_weather(sc, rec, s) {
  const ex = is_obj(s.exp) ? s.exp : null;
  if (ex) {
    conv_band(sc, rec, ex.storm);
    conv_bank(sc, rec, ex.fog);
    rec.wx_had = ex.hadStorm ? 1 : 0;
    rec.wx_trip = ex.tripStorm ? 1 : 0;
  }
  conv_marks(sc, rec, ex, is_obj(s.day) ? s.day : null);
  const map = s.regions[0].map;
  rec.wx_anchor = scan_int(sc, map.lastPos, 0, MAP_CELLS - 1, -1);
}
