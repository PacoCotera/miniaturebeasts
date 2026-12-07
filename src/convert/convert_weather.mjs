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
import { BIG, scan_int, scan_add, scan_fail, scan_keys, scan_record, scan_list, scan_index, is_record, is_absent } from './scan.mjs';

// A number of the old save that the record keeps as a double: any finite number; anything else is an error.
function scan_double(sc, value, dflt) {
  if (is_absent(value)) return dflt;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  scan_fail(sc, SAVE_ERR_FIELD);
  return dflt;
}

// exp.storm { x, dir, w, v, t } or null.
function conv_band(sc, rec, storm) {
  const st = scan_record(sc, storm);
  if (st === null) return;
  rec.wx_band_on = 1;
  rec.wx_d[WD_BAND_X] = scan_double(sc, st.x, 0);
  rec.wx_band_dir = st.dir === -1 ? -1 : 1;
  if (st.dir !== -1 && st.dir !== 1) scan_fail(sc, SAVE_ERR_FIELD);
  rec.wx_band_t = scan_int(sc, st.t, 0, BIG, 0);
  if (st.w !== BAND_W) scan_add(sc, 'exp.storm.w', 1);
  if (st.v !== BAND_SPEED) scan_add(sc, 'exp.storm.v', 1);
  scan_keys(sc, 'exp.storm', st, ['x', 'dir', 'w', 'v', 't']);
}

// exp.fog { x, y, r, dx, dy, at } or null.
function conv_bank(sc, rec, fog) {
  const bank = scan_record(sc, fog);
  if (bank === null) return;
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
  const cell = scan_index(value, MAP_CELLS);
  if (cell < 0) scan_add(sc, field, 1);
  else rec.wx_marks[cell] = 1;
  return cell;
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
  const cells = scan_record(sc, ex ? ex.stormCells : undefined);
  if (cells === null) return;
  for (const key of Object.keys(cells)) mark_cell(sc, rec, key, 'exp.stormCells (a key that is not a cell)');
}

// The cells he walked: a list of cells (exp.trail, day.pend.trail), each a bit of the trail. An entry that is not a cell is counted.
function conv_trail(sc, rec, trail, bit, field) {
  const list = scan_list(sc, trail);
  if (list === null) return;
  for (const cell of list) {
    if (Number.isInteger(cell) && cell >= 0 && cell < MAP_CELLS) rec.wx_trail[cell] |= bit;
    else scan_add(sc, field, 1);
  }
}

// The day's pending list of marks: day.pend.storm.
function conv_pending(sc, rec, day) {
  const pend = day && is_record(day.pend) ? day.pend : null;
  if (!pend) return;
  const storm = scan_list(sc, pend.storm);
  if (storm !== null) for (const cell of storm) kept_cell(sc, rec, cell);
  conv_trail(sc, rec, pend.trail, TRAIL_KEPT, 'day.pend.trail (an entry that is not a cell)');
  scan_keys(sc, 'day.pend', pend, ['storm', 'trail']);
}

// Where the last turn said the storm was (map.lastStorm: the words of the line, "in the meadows"): the place's code plus one. A phrase
// that no word of the rewrite names is counted.
function conv_last_storm(sc, rec, said) {
  if (is_absent(said)) return;
  const place = WORD_TURN_PLACE.indexOf(said);
  if (place >= 0) rec.wx_last_storm = place + 1;
  else scan_add(sc, 'regions[].map.lastStorm (a place the words do not name)', 1);
}

// s: the old save after the chain. The keys it takes are named in convert.mjs (exp, day) and map keys of the one region. The marks are
// the expedition's flashes, then the day's pending list of them.
export function conv_weather(sc, rec, save) {
  const ex = is_record(save.exp) ? save.exp : null;
  if (ex) {
    conv_band(sc, rec, ex.storm);
    conv_bank(sc, rec, ex.fog);
    rec.wx_had = ex.hadStorm ? 1 : 0;
    rec.wx_trip = ex.tripStorm ? 1 : 0;
    conv_trail(sc, rec, ex.trail, TRAIL_THIS, 'exp.trail (an entry that is not a cell)');
  }
  conv_flashes(sc, rec, ex);
  conv_pending(sc, rec, is_record(save.day) ? save.day : null);
  const map = save.regions[0].map;
  rec.wx_anchor = scan_int(sc, map.lastPos, 0, MAP_CELLS - 1, -1);
  conv_last_storm(sc, rec, map.lastStorm);
}
