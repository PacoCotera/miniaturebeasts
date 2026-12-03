// The stones, dew cups, strike marks and tufts of the places in the record and out of it (format 9). Like restore.mjs it assigns to the
// game record's fields (through state/pieces.mjs's writers) and goes through no rule. The record keeps a piece's state by the cell, the
// kind letter of its id and its number, as the bushes emptied are kept, so a place's list can be made again (a fit) without the save
// moving; a place the game does not hold keeps its entries in the record as they were. A fresh strike mark is told by its number, the turn
// it came (the reference's id `sf<turn>`).
import {
  FEAT_MARK, FEAT_STONE, FEAT_CUP, PK_STONE, PK_CUP, PK_MARK, PK_FRESH, PIECE_SAVE_MAX, FRESH_SAVE_MAX, TUFT_SAVE_MAX, WARM_MAX
} from '../data/pieces.mjs';
import { world_slot } from './world.mjs';
import { level_mark_add } from './level.mjs';
import {
  piece_set_ch, piece_set_wt, piece_set_ws, piece_set_wseen, piece_set_full, piece_set_at, piece_set_took, piece_set_read,
  piece_fresh_load, piece_tuft_load, piece_warm_add,
} from './pieces.mjs';
import { fruit_set_next } from './fruit.mjs';

// The place in the level's list of the piece the entry names, or -1.
function entry_place(lv, p, kind, n) {
  const want = kind === PK_STONE ? FEAT_STONE : kind === PK_CUP ? FEAT_CUP : FEAT_MARK;
  const fresh_kind = kind === PK_FRESH;
  for (let s = 0; s < lv.feat_n; s++) {
    const fresh = lv.feat_fresh[s];
    if (lv.feat_kind[s] !== want || (fresh > 0) !== fresh_kind) continue;
    if ((fresh > 0 ? p.fresh_born[fresh - 1] : lv.feat_id[s]) === n) return s;
  }
  return -1;
}

function load_entry(rec, i, p, s) {
  if (rec.pc_ch[i] >= 0) piece_set_ch(p, s, rec.pc_ch[i]);
  if (rec.pc_wt[i] >= 0) piece_set_wt(p, s, rec.pc_wt[i]);
  if (rec.pc_ws[i] >= 0) piece_set_ws(p, s, rec.pc_ws[i]);
  if (rec.pc_wseen[i] >= 0) piece_set_wseen(p, s, rec.pc_wseen[i]);
  if (rec.pc_full[i] >= 0) piece_set_full(p, s, rec.pc_full[i]);
  if (rec.pc_at[i] >= 0) piece_set_at(p, s, rec.pc_at[i]);
  piece_set_took(p, s, rec.pc_took[i]);
  if (rec.pc_read[i] >= 0) piece_set_read(p, s, rec.pc_read[i]);
}

function load_fresh(rec, g, w) {
  for (let i = 0; i < rec.pf_count; i++) {
    const cell = world_slot(w, rec.pf_cell[i]);
    if (cell < 0) continue;
    const at = piece_fresh_load(g.place[cell].piece, rec.pf_x[i], rec.pf_y[i], rec.pf_born[i]);
    if (at >= 0) level_mark_add(w.lv[cell], at, rec.pf_x[i], rec.pf_y[i]);
  }
}

function load_tufts(rec, g, w) {
  for (let i = 0; i < rec.tf_count; i++) {
    const cell = world_slot(w, rec.tf_cell[i]);
    if (cell < 0) continue;
    const pl = g.place[cell];
    if (piece_tuft_load(pl.piece, rec.tf_x[i], rec.tf_y[i], rec.tf_id[i]) && rec.tf_id[i] >= pl.fruit.next)
      fruit_set_next(pl.fruit, rec.tf_id[i] + 1);
  }
}

// rec into g, over the places of w. The fresh marks come first: an entry may name one.
export function load_pieces(rec, g, w) {
  load_fresh(rec, g, w);
  for (let i = 0; i < rec.pc_count; i++) {
    const cell = world_slot(w, rec.pc_cell[i]);
    if (cell < 0) continue;
    const p = g.place[cell].piece;
    const s = entry_place(w.lv[cell], p, rec.pc_kind[i], rec.pc_n[i]);
    if (s >= 0) load_entry(rec, i, p, s);
  }
  load_tufts(rec, g, w);
  for (let i = 0; i < rec.wm_count; i++) {
    const cell = world_slot(w, rec.wm_cell[i]);
    if (cell >= 0) piece_warm_add(g.place[cell].piece, rec.wm_id[i]);
  }
}

// ---------------------------------------------------------------- the other way
// The entries of the places the game does not hold stay; the ones of the places it holds are made again from the game.
function keep_others(rec, w) {
  let pc = 0;
  let pf = 0;
  let tf = 0;
  let wm = 0;
  for (let i = 0; i < rec.pc_count; i++) if (world_slot(w, rec.pc_cell[i]) < 0) { pc_copy(rec, pc, i); pc += 1; }
  for (let i = 0; i < rec.pf_count; i++) {
    if (world_slot(w, rec.pf_cell[i]) >= 0) continue;
    rec.pf_cell[pf] = rec.pf_cell[i];
    rec.pf_x[pf] = rec.pf_x[i];
    rec.pf_y[pf] = rec.pf_y[i];
    rec.pf_born[pf] = rec.pf_born[i];
    pf += 1;
  }
  for (let i = 0; i < rec.tf_count; i++) {
    if (world_slot(w, rec.tf_cell[i]) >= 0) continue;
    rec.tf_cell[tf] = rec.tf_cell[i];
    rec.tf_id[tf] = rec.tf_id[i];
    rec.tf_x[tf] = rec.tf_x[i];
    rec.tf_y[tf] = rec.tf_y[i];
    tf += 1;
  }
  for (let i = 0; i < rec.wm_count; i++) {
    if (world_slot(w, rec.wm_cell[i]) >= 0) continue;
    rec.wm_cell[wm] = rec.wm_cell[i];
    rec.wm_id[wm] = rec.wm_id[i];
    wm += 1;
  }
  rec.pc_count = pc;
  rec.pf_count = pf;
  rec.tf_count = tf;
  rec.wm_count = wm;
}

function pc_copy(rec, to, from) {
  rec.pc_cell[to] = rec.pc_cell[from];
  rec.pc_kind[to] = rec.pc_kind[from];
  rec.pc_n[to] = rec.pc_n[from];
  rec.pc_ch[to] = rec.pc_ch[from];
  rec.pc_wt[to] = rec.pc_wt[from];
  rec.pc_ws[to] = rec.pc_ws[from];
  rec.pc_wseen[to] = rec.pc_wseen[from];
  rec.pc_full[to] = rec.pc_full[from];
  rec.pc_at[to] = rec.pc_at[from];
  rec.pc_took[to] = rec.pc_took[from];
  rec.pc_read[to] = rec.pc_read[from];
}

// Is anything of the piece at place s not as made?
function piece_kept(p, s) {
  return p.ch[s] >= 0 || p.wt[s] >= 0 || p.ws[s] >= 0 || p.wseen[s] >= 0 || p.full[s] >= 0 || p.at[s] >= 0 || p.took[s] !== 0 ||
    p.read[s] >= 0;
}

// The code of the kind letter of the piece at place s of the level's list, 0 for a piece that has no state (a bush, a slab, the cave's) or
// that a line holds out.
function kind_code(lv, s) {
  const k = lv.feat_kind[s] === 0 ? lv.feat_held[s] : lv.feat_kind[s];
  if (k === FEAT_STONE) return PK_STONE;
  if (k === FEAT_CUP) return PK_CUP;
  return k === FEAT_MARK ? (lv.feat_fresh[s] > 0 ? PK_FRESH : PK_MARK) : 0;
}

function write_entry(rec, n, cell, kind, num, p, s) {
  rec.pc_cell[n] = cell;
  rec.pc_kind[n] = kind;
  rec.pc_n[n] = num;
  rec.pc_ch[n] = p.ch[s];
  rec.pc_wt[n] = p.wt[s];
  rec.pc_ws[n] = p.ws[s];
  rec.pc_wseen[n] = p.wseen[s];
  rec.pc_full[n] = p.full[s];
  rec.pc_at[n] = p.at[s];
  rec.pc_took[n] = p.took[s];
  rec.pc_read[n] = p.read[s];
}

function write_place_entries(rec, g, w, cell) {
  const lv = w.lv[cell];
  const p = g.place[cell].piece;
  for (let s = 0; s < lv.feat_n && rec.pc_count < PIECE_SAVE_MAX; s++) {
    const kind = kind_code(lv, s);
    if (kind === 0 || !piece_kept(p, s)) continue;
    const num = kind === PK_FRESH ? p.fresh_born[lv.feat_fresh[s] - 1] : lv.feat_id[s];
    write_entry(rec, rec.pc_count, cell, kind, num, p, s);
    rec.pc_count += 1;
  }
}

function write_place_lists(rec, g, cell) {
  const p = g.place[cell].piece;
  for (let i = 0; i < p.fresh_n && rec.pf_count < FRESH_SAVE_MAX; i++) {
    rec.pf_cell[rec.pf_count] = cell;
    rec.pf_x[rec.pf_count] = p.fresh_x[i];
    rec.pf_y[rec.pf_count] = p.fresh_y[i];
    rec.pf_born[rec.pf_count] = p.fresh_born[i];
    rec.pf_count += 1;
  }
  for (let i = 0; i < p.tuft_n && rec.tf_count < TUFT_SAVE_MAX; i++) {
    rec.tf_cell[rec.tf_count] = cell;
    rec.tf_id[rec.tf_count] = p.tuft_id[i];
    rec.tf_x[rec.tf_count] = p.tuft_x[i];
    rec.tf_y[rec.tf_count] = p.tuft_y[i];
    rec.tf_count += 1;
  }
  for (let i = 0; i < p.warm_n && rec.wm_count < WARM_MAX; i++) {
    rec.wm_cell[rec.wm_count] = cell;
    rec.wm_id[rec.wm_count] = p.warm_id[i];
    rec.wm_count += 1;
  }
}

// g into rec, in place. The lists are cleared past their count, so two records of the same game are the same bytes.
export function write_pieces(rec, g, w) {
  keep_others(rec, w);
  for (let k = 0; k < w.n; k++) {
    write_place_entries(rec, g, w, w.cell[k]);
    write_place_lists(rec, g, w.cell[k]);
  }
  clear_past(rec);
}

function clear_past(rec) {
  for (let i = rec.pc_count; i < PIECE_SAVE_MAX; i++) {
    rec.pc_cell[i] = 0;
    rec.pc_kind[i] = 0;
    rec.pc_n[i] = 0;
    rec.pc_ch[i] = -1;
    rec.pc_wt[i] = -1;
    rec.pc_ws[i] = -1;
    rec.pc_wseen[i] = -1;
    rec.pc_full[i] = -1;
    rec.pc_at[i] = -1;
    rec.pc_took[i] = 0;
    rec.pc_read[i] = -1;
  }
  for (let i = rec.pf_count; i < FRESH_SAVE_MAX; i++) {
    rec.pf_cell[i] = 0;
    rec.pf_x[i] = 0;
    rec.pf_y[i] = 0;
    rec.pf_born[i] = 0;
  }
  for (let i = rec.tf_count; i < TUFT_SAVE_MAX; i++) {
    rec.tf_cell[i] = 0;
    rec.tf_id[i] = 0;
    rec.tf_x[i] = 0;
    rec.tf_y[i] = 0;
  }
  for (let i = rec.wm_count; i < WARM_MAX; i++) {
    rec.wm_cell[i] = 0;
    rec.wm_id[i] = 0;
  }
}
