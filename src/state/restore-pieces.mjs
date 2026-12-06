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
import { far_has_id, far_ch, far_ch_set, far_hold } from './far.mjs';

// The place in the level's list of the piece the entry names, or -1.
function entry_place(lv, pieces, kind, number) {
  const want = kind === PK_STONE ? FEAT_STONE : kind === PK_CUP ? FEAT_CUP : FEAT_MARK;
  const fresh_kind = kind === PK_FRESH;
  for (let feature = 0; feature < lv.feat_n; feature++) {
    const fresh = lv.feat_fresh[feature];
    if (lv.feat_kind[feature] !== want || (fresh > 0) !== fresh_kind) continue;
    if ((fresh > 0 ? pieces.fresh_born[fresh - 1] : lv.feat_id[feature]) === number) return feature;
  }
  return -1;
}

function load_entry(rec, i, pieces, feature) {
  if (rec.pc_ch[i] >= 0) piece_set_ch(pieces, feature, rec.pc_ch[i]);
  if (rec.pc_wt[i] >= 0) piece_set_wt(pieces, feature, rec.pc_wt[i]);
  if (rec.pc_ws[i] >= 0) piece_set_ws(pieces, feature, rec.pc_ws[i]);
  if (rec.pc_wseen[i] >= 0) piece_set_wseen(pieces, feature, rec.pc_wseen[i]);
  if (rec.pc_full[i] >= 0) piece_set_full(pieces, feature, rec.pc_full[i]);
  if (rec.pc_at[i] >= 0) piece_set_at(pieces, feature, rec.pc_at[i]);
  piece_set_took(pieces, feature, rec.pc_took[i]);
  if (rec.pc_read[i] >= 0) piece_set_read(pieces, feature, rec.pc_read[i]);
}

function load_fresh(rec, game, world) {
  for (let i = 0; i < rec.pf_count; i++) {
    const cell = world_slot(world, rec.pf_cell[i]);
    if (cell < 0) continue;
    const at = piece_fresh_load(game.place[cell].piece, rec.pf_x[i], rec.pf_y[i], rec.pf_born[i]);
    if (at >= 0) level_mark_add(world.lv[cell], at, rec.pf_x[i], rec.pf_y[i]);
  }
}

function load_tufts(rec, game, world) {
  for (let i = 0; i < rec.tf_count; i++) {
    const cell = world_slot(world, rec.tf_cell[i]);
    if (cell < 0) continue;
    const pl = game.place[cell];
    if (piece_tuft_load(pl.piece, rec.tf_x[i], rec.tf_y[i], rec.tf_id[i]) && rec.tf_id[i] >= pl.fruit.next)
      fruit_set_next(pl.fruit, rec.tf_id[i] + 1);
  }
}

// The charge of a stone in a place the game does not hold moves from its entry into the far-place record, which the storm's turn reads and
// writes there (state/far.mjs); the entry keeps what else it holds. What the record kept itself is the later word and stays.
function load_far(rec, game, world) {
  game.far.ch.set(rec.fp_ch);
  game.far.cup.set(rec.fp_cup);
  game.far.strike_n = rec.fp_sk_count;
  game.far.strike_cell.set(rec.fp_sk_cell);
  game.far.strike_born.set(rec.fp_sk_born);
  game.far.strike_draw.set(rec.fp_sk_draw);
  for (let i = 0; i < rec.pc_count; i++) {
    if (rec.pc_kind[i] !== PK_STONE || rec.pc_ch[i] < 0 || world_slot(world, rec.pc_cell[i]) >= 0 || !far_has_id(rec.pc_n[i])) continue;
    if (far_ch(game.far, rec.pc_cell[i], rec.pc_n[i]) < 0) far_ch_set(game.far, rec.pc_cell[i], rec.pc_n[i], rec.pc_ch[i]);
    rec.pc_ch[i] = -1;
  }
}

// rec into game, over the places of world. The fresh marks come first: an entry may name one. A held place then takes what the far-place
// record holds for it, after its own entries, as it is the later word.
export function load_pieces(rec, game, world) {
  load_far(rec, game, world);
  load_fresh(rec, game, world);
  for (let i = 0; i < rec.pc_count; i++) {
    const cell = world_slot(world, rec.pc_cell[i]);
    if (cell < 0) continue;
    const pieces = game.place[cell].piece;
    const feature = entry_place(world.lv[cell], pieces, rec.pc_kind[i], rec.pc_n[i]);
    if (feature >= 0) load_entry(rec, i, pieces, feature);
  }
  for (let k = 0; k < world.count; k++) far_hold(game.far, world.cell[k], world.lv[world.cell[k]], game.place[world.cell[k]].piece);
  load_tufts(rec, game, world);
  for (let i = 0; i < rec.wm_count; i++) {
    const cell = world_slot(world, rec.wm_cell[i]);
    if (cell >= 0) piece_warm_add(game.place[cell].piece, rec.wm_id[i]);
  }
}


// ---------------------------------------------------------------- the other way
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

// Has entry i nothing left to say (its charge moved to the far-place record and no other field was ever set)?
function entry_empty(rec, i) {
  return rec.pc_ch[i] < 0 && rec.pc_wt[i] < 0 && rec.pc_ws[i] < 0 && rec.pc_wseen[i] < 0 && rec.pc_full[i] < 0 && rec.pc_at[i] < 0 &&
    rec.pc_took[i] === 0 && rec.pc_read[i] < 0;
}

// The entries of the places the game does not hold stay; the ones of the places it holds are made again from the game.
// Each returns how many it kept.
function pc_keep(rec, world) {
  let kept = 0;
  for (let i = 0; i < rec.pc_count; i++) {
    if (world_slot(world, rec.pc_cell[i]) >= 0 || entry_empty(rec, i)) continue;
    pc_copy(rec, kept, i);
    kept += 1;
  }
  return kept;
}

function pf_keep(rec, world) {
  let kept = 0;
  for (let i = 0; i < rec.pf_count; i++) {
    if (world_slot(world, rec.pf_cell[i]) >= 0) continue;
    rec.pf_cell[kept] = rec.pf_cell[i];
    rec.pf_x[kept] = rec.pf_x[i];
    rec.pf_y[kept] = rec.pf_y[i];
    rec.pf_born[kept] = rec.pf_born[i];
    kept += 1;
  }
  return kept;
}

function tf_keep(rec, world) {
  let kept = 0;
  for (let i = 0; i < rec.tf_count; i++) {
    if (world_slot(world, rec.tf_cell[i]) >= 0) continue;
    rec.tf_cell[kept] = rec.tf_cell[i];
    rec.tf_id[kept] = rec.tf_id[i];
    rec.tf_x[kept] = rec.tf_x[i];
    rec.tf_y[kept] = rec.tf_y[i];
    kept += 1;
  }
  return kept;
}

function wm_keep(rec, world) {
  let kept = 0;
  for (let i = 0; i < rec.wm_count; i++) {
    if (world_slot(world, rec.wm_cell[i]) >= 0) continue;
    rec.wm_cell[kept] = rec.wm_cell[i];
    rec.wm_id[kept] = rec.wm_id[i];
    kept += 1;
  }
  return kept;
}

function keep_others(rec, world) {
  rec.pc_count = pc_keep(rec, world);
  rec.pf_count = pf_keep(rec, world);
  rec.tf_count = tf_keep(rec, world);
  rec.wm_count = wm_keep(rec, world);
}

// Is anything of the piece at place `feature` not as made?
function piece_kept(pieces, feature) {
  return pieces.ch[feature] >= 0 || pieces.wt[feature] >= 0 || pieces.ws[feature] >= 0 || pieces.wseen[feature] >= 0 ||
    pieces.full[feature] >= 0 || pieces.at[feature] >= 0 || pieces.took[feature] !== 0 || pieces.read[feature] >= 0;
}

// The code of the kind letter of the piece at place `feature` of the level's list, 0 for a piece that has no state (a bush, a slab, the
// cave's) or that a line holds out.
function kind_code(lv, feature) {
  const k = lv.feat_kind[feature] === 0 ? lv.feat_held[feature] : lv.feat_kind[feature];
  if (k === FEAT_STONE) return PK_STONE;
  if (k === FEAT_CUP) return PK_CUP;
  return k === FEAT_MARK ? (lv.feat_fresh[feature] > 0 ? PK_FRESH : PK_MARK) : 0;
}

// The state of the piece at place `feature` into entry `at` of the record.
function write_entry_state(rec, at, pieces, feature) {
  rec.pc_ch[at] = pieces.ch[feature];
  rec.pc_wt[at] = pieces.wt[feature];
  rec.pc_ws[at] = pieces.ws[feature];
  rec.pc_wseen[at] = pieces.wseen[feature];
  rec.pc_full[at] = pieces.full[feature];
  rec.pc_at[at] = pieces.at[feature];
  rec.pc_took[at] = pieces.took[feature];
  rec.pc_read[at] = pieces.read[feature];
}

function write_place_entries(rec, game, world, cell) {
  const lv = world.lv[cell];
  const pieces = game.place[cell].piece;
  for (let feature = 0; feature < lv.feat_n && rec.pc_count < PIECE_SAVE_MAX; feature++) {
    const kind = kind_code(lv, feature);
    if (kind === 0 || !piece_kept(pieces, feature)) continue;
    const at = rec.pc_count;
    rec.pc_cell[at] = cell;
    rec.pc_kind[at] = kind;
    rec.pc_n[at] = kind === PK_FRESH ? pieces.fresh_born[lv.feat_fresh[feature] - 1] : lv.feat_id[feature];
    write_entry_state(rec, at, pieces, feature);
    rec.pc_count += 1;
  }
}

function write_place_lists(rec, game, cell) {
  const pieces = game.place[cell].piece;
  for (let i = 0; i < pieces.fresh_n && rec.pf_count < FRESH_SAVE_MAX; i++) {
    rec.pf_cell[rec.pf_count] = cell;
    rec.pf_x[rec.pf_count] = pieces.fresh_x[i];
    rec.pf_y[rec.pf_count] = pieces.fresh_y[i];
    rec.pf_born[rec.pf_count] = pieces.fresh_born[i];
    rec.pf_count += 1;
  }
  for (let i = 0; i < pieces.tuft_n && rec.tf_count < TUFT_SAVE_MAX; i++) {
    rec.tf_cell[rec.tf_count] = cell;
    rec.tf_id[rec.tf_count] = pieces.tuft_id[i];
    rec.tf_x[rec.tf_count] = pieces.tuft_x[i];
    rec.tf_y[rec.tf_count] = pieces.tuft_y[i];
    rec.tf_count += 1;
  }
  for (let i = 0; i < pieces.warm_n && rec.wm_count < WARM_MAX; i++) {
    rec.wm_cell[rec.wm_count] = cell;
    rec.wm_id[rec.wm_count] = pieces.warm_id[i];
    rec.wm_count += 1;
  }
}

// The entries past each list's count go back to their start values, so two records of the same game are the same bytes.
function clear_entries(rec) {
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
}

function clear_lists(rec) {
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

// game into rec, in place.
export function write_pieces(rec, game, world) {
  rec.fp_ch.set(game.far.ch);
  rec.fp_cup.set(game.far.cup);
  rec.fp_sk_count = game.far.strike_n;
  rec.fp_sk_cell.set(game.far.strike_cell);
  rec.fp_sk_born.set(game.far.strike_born);
  rec.fp_sk_draw.set(game.far.strike_draw);
  keep_others(rec, world);
  for (let k = 0; k < world.count; k++) {
    write_place_entries(rec, game, world, world.cell[k]);
    write_place_lists(rec, game, world.cell[k]);
  }
  clear_entries(rec);
  clear_lists(rec);
}
