// The map half of the converter: one region's map (what is seen, the wild creatures, what was changed in a place) written into the record. Each function reads one field group of the old
// save, writes fixed fields of the record, and accounts for what it leaves (scan.mjs). An entry of the wrong kind sets the scan's error; the record is then thrown away by the caller.
import { MAP_CELLS, ROWS_MAX, CR_MAX, BARE_MAX, LIVE_CR_MAX, SAVE_ERR_FIELD, SAVE_ERR_SIZE } from '../data/save-limits.mjs';
import { ST_WORDS, ST_IDLE } from '../data/creatures.mjs';
import { scan_int, scan_hundredths, scan_len, scan_fail, scan_add, scan_elems, scan_keys } from './scan.mjs';
import { piece_id_kind, pieces_entry } from './convert_pieces.mjs';

const U32 = 4294967295;
const I32_MIN = -2147483648;
const I32_MAX = 2147483647;

// A place key of the old save: the cell number as a string, or -1 when it is not a cell of the map.
function cell_of_key(k) {
  if (!/^[0-9]+$/.test(k)) return -1;
  const c = +k;
  return c < MAP_CELLS ? c : -1;
}

// The cell flags of the seen record: rev, been and into are lists of 0 and 1 by cell; walked is an object keyed by cell.
function map_flags(sc, rec, seen) {
  const n = scan_len(sc, seen.rev, MAP_CELLS);
  for (let c = 0; c < n; c++) rec.rev[c] = scan_int(sc, seen.rev[c], 0, 1, 0);
  const nb = scan_len(sc, seen.been, MAP_CELLS);
  for (let c = 0; c < nb; c++) rec.been[c] = scan_int(sc, seen.been[c], 0, 1, 0);
  const ni = scan_len(sc, seen.into, MAP_CELLS);
  for (let c = 0; c < ni; c++) rec.into[c] = scan_int(sc, seen.into[c], 0, 1, 0);
  const wk = Object.keys(seen.walked || {});
  for (let i = 0; i < wk.length; i++) {
    const c = cell_of_key(wk[i]);
    if (c < 0) scan_add(sc, 'seen.walked{} (a key that is not a place cell)', 1);
    else rec.walked[c] = seen.walked[wk[i]] ? 1 : 0;
  }
}

// The veil's rows of each place: one bit a tile. A key that is not a cell of the map is a cave's and is dropped, counted.
function map_tiles(sc, rec, seen) {
  const keys = Object.keys(seen.tile || {});
  for (let i = 0; i < keys.length; i++) {
    const c = cell_of_key(keys[i]), rows = seen.tile[keys[i]];
    if (c < 0) { scan_add(sc, 'seen.tile{} (a key that is not a place cell)', 1); continue; }
    const n = scan_len(sc, rows, ROWS_MAX);
    const t = rec.tile_count;
    rec.tile_cell[t] = c;
    rec.tile_h[t] = n;
    for (let y = 0; y < n; y++) rec.tile_rows[t * ROWS_MAX + y] = scan_int(sc, rows[y], 0, U32, 0);
    rec.tile_count += 1;
  }
}

// The seen record in, the flags and the rows out.
export function map_seen(sc, rec, seen) {
  map_flags(sc, rec, seen);
  map_tiles(sc, rec, seen);
}

// The wild creatures of the region: one record each. b is the reference's own percent over 100 (a draw of pct(), two decimals), kept as whole hundredths, 0 to 100, with no rounding;
// s and cv are carried as they are; step 5 names them.
export function map_creatures(sc, rec, cr) {
  const n = scan_len(sc, cr, CR_MAX);
  for (let i = 0; i < n; i++) {
    const c = cr[i];
    rec.cr_id[i] = scan_int(sc, c.id, I32_MIN, I32_MAX, 0);
    rec.cr_sp[i] = scan_int(sc, c.sp, 0, 255, 0);
    rec.cr_cell[i] = scan_int(sc, c.c, 0, MAP_CELLS - 1, 0);
    rec.cr_b[i] = scan_hundredths(sc, c.b, 0, 100, 0);
    rec.cr_s[i] = scan_int(sc, c.s, I32_MIN, I32_MAX, 0);
    rec.cr_cv[i] = scan_int(sc, c.cv, I32_MIN, I32_MAX, 0);
    rec.cr_young[i] = scan_int(sc, c.young, 0, 1, 0);
  }
  rec.cr_count = n;
  scan_elems(sc, 'regions[].map.cr[]', cr, ['id', 'sp', 'c', 'b', 's', 'cv', 'young']);
}

// What a token's `st` word is as a code (data/creatures.mjs ST_WORDS); a word no code names is idle, counted as left out.
function token_st(sc, word) {
  const k = ST_WORDS.indexOf(word);
  if (k >= 0) return k;
  scan_add(sc, 'exp.live{}.cr[].st (a word the rewrite has no code for)', 1);
  return ST_IDLE;
}

// The creatures standing in the places of the expedition: place, id, kind, tile, and what she is doing (state, timer, hiding, facing, gone). `gone` is the reference's record of a bolt (where she went to
// and when); it is kept as a flag, the routine makes the rest again. The ways of her habits, ease and cues are step 5's and stay in `dropped`.
export function map_tokens(sc, rec, toks) {
  const n = scan_len(sc, toks, LIVE_CR_MAX);
  for (let i = 0; i < n; i++) {
    const t = toks[i][1];
    rec.lc_cell[i] = toks[i][0];
    rec.lc_id[i] = scan_int(sc, t.id, I32_MIN, I32_MAX, 0);
    rec.lc_sp[i] = scan_int(sc, t.sp, 0, 255, 0);
    rec.lc_x[i] = scan_int(sc, t.x, -1, 255, 0);
    rec.lc_y[i] = scan_int(sc, t.y, -1, 255, 0);
    rec.lc_st[i] = token_st(sc, t.st);
    rec.lc_t[i] = scan_int(sc, t.t, 0, 32767, 0);
    rec.lc_hide[i] = scan_int(sc, t.hide, 0, 255, 0);
    rec.lc_face[i] = t.face < 0 ? -1 : 1;
    rec.lc_gone[i] = t.gone ? 1 : 0;
  }
  rec.lc_count = n;
  scan_elems(sc, 'exp.live{}.cr[]', toks.map((t) => t[1]), ['id', 'sp', 'x', 'y', 'st', 't', 'hide', 'face', 'gone']);
}

// A feature's id is a letter or two and a number: b3 (a bush), k5, m2, sf7 (a strike mark). The first letter's code and the number are kept; a bush emptied is a feature with `bare` set.
function map_bare_one(sc, rec, cell, id) {
  const m = /^([a-z]+)([0-9]+)$/.exec(id);
  if (!m) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  if (rec.bare_count >= BARE_MAX) { scan_fail(sc, SAVE_ERR_SIZE); return; }
  const i = rec.bare_count;
  rec.bare_cell[i] = cell;
  rec.bare_kind[i] = m[1].charCodeAt(0);
  rec.bare_n[i] = +m[2];
  rec.bare_count += 1;
}

// What the player changed in each place: S.cells[place][feature] = { bare, took, ... }. The bushes emptied are kept; the rest of each state is dropped, by field name.
export function map_cells(sc, rec, cells) {
  const places = Object.keys(cells);
  for (let i = 0; i < places.length; i++) {
    const cell = cell_of_key(places[i]);
    if (cell < 0) { scan_add(sc, 'cells{} (a key that is not a place cell)', 1); continue; }
    const feats = cells[places[i]], ids = Object.keys(feats);
    for (let j = 0; j < ids.length; j++) {
      const st = feats[ids[j]];
      if (st && st.bare) map_bare_one(sc, rec, cell, ids[j]);
      if (piece_id_kind(ids[j]) !== 0) pieces_entry(sc, rec, cell, ids[j], st);   // a stone's, a cup's or a mark's state (convert_pieces.mjs)
      else if (st !== null && typeof st === 'object') scan_keys(sc, 'cells{}{}', st, ['bare']);
    }
  }
}
