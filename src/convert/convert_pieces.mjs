// The old save's stones, dew cups, strike marks, tufts and warm stones into the record (format 9). The reference keeps a feature's
// state in S.cells[place][id] (a stone `k3`: ch, wt, ws, wseen; a cup `u2`: full, at; a strike mark `m0` of the layout: took, read;
// a fresh one `sf12`: x, y, born, fresh, took, read), the stones warm this turn in exp.warm ("<place>:<id>") and the tufts of a
// place in exp.live[place].tf ({ id, x, y }, the id from the fruit's). Pure; no throw: what does not fit comes back as an error code
// or a dropped name through the scan.
import { MAP_CELLS, SAVE_ERR_SIZE, SAVE_ERR_FIELD } from '../data/save-limits.mjs';
import { PK_STONE, PK_CUP, PK_MARK, PK_FRESH, PIECE_SAVE_MAX, FRESH_SAVE_MAX, TUFT_SAVE_MAX, WARM_MAX } from '../data/pieces.mjs';
import { scan_int, scan_add, scan_fail, scan_len, scan_keys, scan_elems } from './scan.mjs';

const I32_MAX = 2147483647;
const PIECE_KEYS = ['ch', 'wt', 'ws', 'wseen', 'full', 'at', 'took', 'read', 'x', 'y', 'born', 'fresh'];

// The kind code of a feature's id, or 0 when the id is not a stone's, a cup's or a mark's. A fresh mark is `sf` and a number; a slab `s`
// and a number is not one of these.
export function piece_id_kind(id) {
  const match = /^(k|u|m|sf)([0-9]+)$/.exec(id);
  if (!match) return 0;
  return match[1] === 'k' ? PK_STONE : match[1] === 'u' ? PK_CUP : match[1] === 'm' ? PK_MARK : PK_FRESH;
}

function turn_of(sc, value) {
  return value === undefined || value === null ? -1 : scan_int(sc, value, 0, I32_MAX, -1);
}

function has_state(st) {
  return st.ch !== undefined || st.wt !== undefined || st.ws !== undefined || st.wseen !== undefined || st.full !== undefined ||
    st.at !== undefined || st.took !== undefined || (st.read !== undefined && st.read !== null);
}

function fresh_one(sc, rec, cell, st) {
  if (rec.pf_count >= FRESH_SAVE_MAX) { scan_fail(sc, SAVE_ERR_SIZE); return; }
  const i = rec.pf_count;
  rec.pf_cell[i] = cell;
  rec.pf_x[i] = scan_int(sc, st.x, 0, 255, 0);
  rec.pf_y[i] = scan_int(sc, st.y, 0, 255, 0);
  rec.pf_born[i] = scan_int(sc, st.born, 0, I32_MAX, 0);
  rec.pf_count += 1;
}

// One feature's state: `cell`, its id (`id`, a stone's, cup's or mark's) and the old save's object.
export function pieces_entry(sc, rec, cell, id, st) {
  const kind = piece_id_kind(id);
  if (st === null || typeof st !== 'object' || Array.isArray(st)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  if (kind === PK_FRESH && st.fresh) fresh_one(sc, rec, cell, st);
  if (has_state(st)) state_one(sc, rec, { cell, kind, id }, st);
  scan_keys(sc, 'cells{}{}', st, PIECE_KEYS.concat(['bare']));
}

// `piece` names the feature: its place `cell`, its `kind` and its `id` (the number in it is the feature's).
function state_one(sc, rec, piece, st) {
  if (rec.pc_count >= PIECE_SAVE_MAX) { scan_fail(sc, SAVE_ERR_SIZE); return; }
  const i = rec.pc_count;
  rec.pc_cell[i] = piece.cell;
  rec.pc_kind[i] = piece.kind;
  rec.pc_n[i] = +/[0-9]+$/.exec(piece.id)[0];
  rec.pc_ch[i] = turn_of(sc, st.ch);
  rec.pc_wt[i] = turn_of(sc, st.wt);
  rec.pc_ws[i] = turn_of(sc, st.ws);
  rec.pc_wseen[i] = turn_of(sc, st.wseen);
  rec.pc_full[i] = st.full === undefined || st.full === null ? -1 : st.full ? 1 : 0;
  rec.pc_at[i] = turn_of(sc, st.at);
  rec.pc_took[i] = st.took === undefined ? 0 : scan_int(sc, st.took, 0, I32_MAX, 0);
  rec.pc_read[i] = turn_of(sc, st.read);
  rec.pc_count += 1;
}

// exp.warm: a list of "<place>:<id>"; one that is not a place of the map or not a stone is dropped.
export function pieces_warm(sc, rec, warm) {
  if (warm === undefined || warm === null) return;
  if (!Array.isArray(warm)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  const count = scan_len(sc, warm, WARM_MAX);
  for (let i = 0; i < count; i++) {
    const match = /^([0-9]+):k([0-9]+)$/.exec(String(warm[i]));
    if (!match || +match[1] >= MAP_CELLS) { scan_add(sc, 'exp.warm (an entry that is not a stone of a place)', 1); continue; }
    rec.wm_cell[rec.wm_count] = +match[1];
    rec.wm_id[rec.wm_count] = +match[2];
    rec.wm_count += 1;
  }
}

// The tufts of one place's live entry, as [cell, tuft] pairs added to `tfs`.
export function pieces_gather(tfs, cell, entry) {
  for (const tuft of entry.tf || []) tfs.push([cell, tuft]);
}

// exp.live{}.tf of every place: [cell, tuft] pairs the caller gathered.
export function pieces_tufts(sc, rec, tfs) {
  const count = scan_len(sc, tfs, TUFT_SAVE_MAX);
  for (let i = 0; i < count; i++) {
    const tuft = tfs[i][1];
    rec.tf_cell[i] = tfs[i][0];
    rec.tf_id[i] = scan_int(sc, tuft.id, 0, I32_MAX, 0);
    rec.tf_x[i] = scan_int(sc, tuft.x, 0, 255, 0);
    rec.tf_y[i] = scan_int(sc, tuft.y, 0, 255, 0);
  }
  rec.tf_count = count;
  scan_elems(sc, 'exp.live{}.tf[]', tfs.map((tuft) => tuft[1]), ['id', 'x', 'y']);
}
