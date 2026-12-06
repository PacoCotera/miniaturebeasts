// The old save's weather into the record (format 7): the band (exp.storm), the bank (exp.fog), whether the expedition had a storm and the
// trip's flag, the cells marked for the turn (exp.stormCells and day.pend.storm, one list of cells: the world turn reads both and spends
// both), the cell the last expedition ended on (the map's lastPos, the reference's ui.lastPos) and where the last turn said the storm was
// (lastStorm). The reference's constants are the rewrite's (data/weather.mjs): a band of another speed or width, or a bank of another
// radius, goes to the left-out list. Pure; no throw.
import { MAP_CELLS, SAVE_ERR_FIELD } from '../data/save-limits.mjs';
import {
  BAND_W, BAND_SPEED, BANK_RADIUS, WD_BAND_X, WD_BANK_X, WD_BANK_Y, WD_BANK_DX, WD_BANK_DY, TRAIL_THIS, TRAIL_KEPT,
} from '../data/weather.mjs';
import { WORD_TURN_PLACE } from '../data/words.mjs';
import { scan_int, scan_add, scan_fail, scan_keys } from './scan.mjs';

const BIG = Number.MAX_SAFE_INTEGER;

function is_obj(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// A number of the old save that the record keeps as a double: any finite number; anything else is an error.
function scan_double(sc, value, dflt) {
  if (value === undefined || value === null) return dflt;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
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
function conv_bank(sc, rec, bank) {
  if (bank === null || bank === undefined) return;
  if (!is_obj(bank)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  rec.wx_bank_on = 1;
  rec.wx_d[WD_BANK_X] = scan_double(sc, bank.x, 0);
  rec.wx_d[WD_BANK_Y] = scan_double(sc, bank.y, 0);
  rec.wx_d[WD_BANK_DX] = scan_double(sc, bank.dx, 0);
  rec.wx_d[WD_BANK_DY] = scan_double(sc, bank.dy, 0);
  rec.wx_bank_at = scan_int(sc, bank.at, 0, BIG, 0);
  if (bank.r !== BANK_RADIUS) scan_add(sc, 'exp.fog.r', 1);
  scan_keys(sc, 'exp.fog', bank, ['x', 'y', 'dx', 'dy', 'r', 'at']);
}

// A cell of a mark: a whole number in the map. Keys of an object (exp.stormCells) or a list (day.pend.storm).
function mark_cell(sc, rec, value, field) {
  const cell = typeof value === 'string' && /^[0-9]+$/.test(value) ? +value : value;
  if (typeof cell === 'number' && Number.isInteger(cell) && cell >= 0 && cell < MAP_CELLS) {
    rec.wx_marks[cell] = 1;
    return cell;
  }
  scan_add(sc, field, 1);
  return -1;
}

// A cell of the day's pending list: marked, and kept in the order the list has it (once).
function kept_cell(sc, rec, value) {
  const cell = mark_cell(sc, rec, value, 'day.pend.storm (an entry that is not a cell)');
  if (cell < 0) return;
  for (let i = 0; i < rec.wx_kept_n; i++) if (rec.wx_kept[i] === cell) return;
  rec.wx_kept[rec.wx_kept_n] = cell;
  rec.wx_kept_n += 1;
}

// The cells the expedition's flashes marked: the keys of exp.stormCells.
function conv_flashes(sc, rec, ex) {
  const cells = ex ? ex.stormCells : undefined;
  if (is_obj(cells)) for (const key of Object.keys(cells)) mark_cell(sc, rec, key, 'exp.stormCells (a key that is not a cell)');
  else if (cells !== undefined && cells !== null) scan_fail(sc, SAVE_ERR_FIELD);
}

// The cells he walked: a list of cells (exp.trail, day.pend.trail), each a bit of the trail. An entry that is not a cell is counted.
function conv_trail(sc, rec, list, bit, field) {
  if (list === undefined || list === null) return;
  if (!Array.isArray(list)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  for (const cell of list) {
    if (Number.isInteger(cell) && cell >= 0 && cell < MAP_CELLS) rec.wx_trail[cell] |= bit;
    else scan_add(sc, field, 1);
  }
}

// The day's pending list of marks: day.pend.storm.
function conv_pending(sc, rec, day) {
  const pend = day && is_obj(day.pend) ? day.pend : null;
  if (!pend) return;
  if (Array.isArray(pend.storm)) for (const cell of pend.storm) kept_cell(sc, rec, cell);
  else if (pend.storm !== undefined && pend.storm !== null) scan_fail(sc, SAVE_ERR_FIELD);
  conv_trail(sc, rec, pend.trail, TRAIL_KEPT, 'day.pend.trail (an entry that is not a cell)');
  scan_keys(sc, 'day.pend', pend, ['storm', 'trail']);
}

// Where the last turn said the storm was (map.lastStorm: the words of the line, "in the meadows"): the place's code plus one. A phrase
// that no word of the rewrite names is counted.
function conv_last_storm(sc, rec, said) {
  if (said === undefined || said === null) return;
  const place = WORD_TURN_PLACE.indexOf(said);
  if (place >= 0) rec.wx_last_storm = place + 1;
  else scan_add(sc, 'regions[].map.lastStorm (a place the words do not name)', 1);
}

// The marks of the expedition's flashes and the day's pending list of them.
function conv_marks(sc, rec, ex, day) {
  conv_flashes(sc, rec, ex);
  conv_pending(sc, rec, day);
}

// s: the old save after the chain. The keys it takes are named in convert.mjs (exp, day) and map keys of the one region.
export function conv_weather(sc, rec, save) {
  const ex = is_obj(save.exp) ? save.exp : null;
  if (ex) {
    conv_band(sc, rec, ex.storm);
    conv_bank(sc, rec, ex.fog);
    rec.wx_had = ex.hadStorm ? 1 : 0;
    rec.wx_trip = ex.tripStorm ? 1 : 0;
    conv_trail(sc, rec, ex.trail, TRAIL_THIS, 'exp.trail (an entry that is not a cell)');
  }
  conv_marks(sc, rec, ex, is_obj(save.day) ? save.day : null);
  const map = save.regions[0].map;
  rec.wx_anchor = scan_int(sc, map.lastPos, 0, MAP_CELLS - 1, -1);
  conv_last_storm(sc, rec, map.lastStorm);
}
