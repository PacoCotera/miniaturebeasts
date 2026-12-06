// The far-place record: what the storm did to the stones and dew cups of a place the game does not hold. The game holds a place's pieces by
// their place in its level's list, which a place not held has none of, so the storm's work there is kept by the stone's number and the
// cell, and put into the place when it is first held (far_hold). The reference keeps both in S.cells[key] for every place of the realm
// (index.html f901589 :4056-4060); here a held place keeps them in state/pieces.mjs and this record holds the others. The writers are in
// this file; the save's load (state/restore-pieces.mjs) assigns the two lists whole.
import { FEAT_STONE, FEAT_CUP } from '../data/pieces.mjs';
import { FAR_STONE_IDS, FAR_CH_BYTES, FAR_CUP_BYTES, FAR_STRIKE_MAX } from '../data/far.mjs';
import { piece_set_ch, piece_set_full } from './pieces.mjs';

export function far_new() {
  return {
    // writer: far_ch_set, far_ch_clear. A nibble a stone, by cell and number: 0 none kept, else the charge it has left plus one.
    ch: new Uint8Array(FAR_CH_BYTES),
    // writer: far_cup_set. A bit a cell: the storm filled the cups of the place.
    cup: new Uint8Array(FAR_CUP_BYTES),
    // writer: far_strike_add, far_strike_take. The strike marks the storm drew for places not held, in the order they came: the cell, the
    // world turn and the stream's draw, which picks the mark's tile when the place is first held (rules/far-hold.mjs).
    strike_n: 0,
    strike_cell: new Int16Array(FAR_STRIKE_MAX),
    strike_born: new Int16Array(FAR_STRIKE_MAX),
    strike_draw: new Uint32Array(FAR_STRIKE_MAX),
  };
}

// Is the number a stone this record can keep a charge for.
export function far_has_id(id) {
  return id >= 0 && id < FAR_STONE_IDS;
}

// The charge kept for the stone, or -1 for none. The caller has checked far_has_id.
export function far_ch(far, cell, id) {
  const at = cell * FAR_STONE_IDS + id;
  const nibble = (far.ch[at >> 1] >> ((at & 1) * 4)) & 15;
  return nibble - 1;
}

// Keeps `value` (0 to 14) as the stone's charge; -1 keeps none.
export function far_ch_set(far, cell, id, value) {
  const at = cell * FAR_STONE_IDS + id;
  const shift = (at & 1) * 4;
  far.ch[at >> 1] = (far.ch[at >> 1] & ~(15 << shift)) | ((value + 1) << shift);
}

export function far_cup(far, cell) {
  return (far.cup[cell >> 3] >> (cell & 7)) & 1;
}

export function far_cup_set(far, cell, on) {
  far.cup[cell >> 3] = on === 1 ? far.cup[cell >> 3] | (1 << (cell & 7)) : far.cup[cell >> 3] & ~(1 << (cell & 7));
}

// The place of `cell` is held now (its level `lv` in force, its pieces `piece`): each stone takes the charge kept for its number, each cup
// is full when the storm filled them, and the record forgets both. A charge kept for a number the level's list does not hold, a stone of
// another fit of the place, stays in the record.
export function far_hold(far, cell, lv, piece) {
  const filled = far_cup(far, cell) === 1;
  for (let slot = 0; slot < lv.feat_n; slot++) {
    const kind = lv.feat_kind[slot];
    if (kind === FEAT_CUP && filled) piece_set_full(piece, slot, 1);
    if (kind !== FEAT_STONE || !far_has_id(lv.feat_id[slot])) continue;
    const kept = far_ch(far, cell, lv.feat_id[slot]);
    if (kept < 0) continue;
    piece_set_ch(piece, slot, kept);
    far_ch_set(far, cell, lv.feat_id[slot], -1);
  }
  far_cup_set(far, cell, 0);
}
