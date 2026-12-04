// The realm's creatures (the reference's S.cr): every wild creature of the region as fixed arrays, slot i of each array is one creature, in
// the list's order (the world turn's draws follow it). The place's Loikas (state/creature.mjs) are another thing: they are made from this
// list when a place is first entered. Writers: roster_move, roster_cave, roster_set (the save's load), roster_from_realm (a new game). The
// fields are the save's own (store/save/record.mjs cr_*), so the record's format does not change; the save reads and writes them here.
import { CR_MAX as ROSTER_MAX } from '../data/save-limits.mjs';
import { ID_MAX } from '../data/night.mjs';

export function roster_new() {
  return {
    n: 0,                                  // writer: roster_set. How many creatures the realm lists.
    id: new Int32Array(ROSTER_MAX),        // writer: roster_set. The realm's id.
    sp: new Uint8Array(ROSTER_MAX),        // writer: roster_set. The kind.
    cell: new Int16Array(ROSTER_MAX),      // writer: roster_set, roster_move. The map cell she is in.
    cv: new Uint8Array(ROSTER_MAX),        // writer: roster_set, roster_cave. 1 while she is in the cell's cave.
    b: new Int32Array(ROSTER_MAX),         // writer: roster_set. Her bold, in hundredths (the record's, kept whole).
    s: new Int32Array(ROSTER_MAX),         // writer: roster_set. The record's unnamed field, carried as it is.
    young: new Uint8Array(ROSTER_MAX),     // writer: roster_set, roster_from_realm. 1 for a young one that came in a turn.
  };
}

// The list taken from the save's record (its cr_* fields).
export function roster_set(r, rec) {
  r.n = rec.cr_count;
  for (let i = 0; i < r.n; i++) {
    r.id[i] = rec.cr_id[i];
    r.sp[i] = rec.cr_sp[i];
    r.cell[i] = rec.cr_cell[i];
    r.cv[i] = rec.cr_cv[i] !== 0 ? 1 : 0;
    r.b[i] = rec.cr_b[i];
    r.s[i] = rec.cr_s[i];
    r.young[i] = rec.cr_young[i];
  }
}

// The list of a new game: the realm's own (store/roam.mjs roam_load put it in the realm record, fields in the order of ROAM_FIELDS: id,
// kind, cell, in a cave, bold, s, young).
export function roster_from_realm(r, realm) {
  r.n = realm.roam_n;
  for (let i = 0; i < r.n; i++) {
    const k = i * 7;
    r.id[i] = realm.roam_cr[k];
    r.sp[i] = realm.roam_cr[k + 1];
    r.cell[i] = realm.roam_cr[k + 2];
    r.cv[i] = realm.roam_cr[k + 3];
    r.b[i] = realm.roam_cr[k + 4];
    r.s[i] = realm.roam_cr[k + 5];
    r.young[i] = realm.roam_cr[k + 6];
  }
}

// The kind of each creature the realm lists, by its id, into `kinds` (ID_MAX of them): what a sample of hers is the kind of.
// An id the list does not hold keeps what `kinds` had.
export function roster_kinds(r, kinds) {
  for (let i = 0; i < r.n; i++) if (r.id[i] < ID_MAX) kinds[r.id[i]] = r.sp[i];
}

// The list written into the save's record.
export function roster_write(rec, r) {
  rec.cr_count = r.n;
  for (let i = 0; i < r.n; i++) {
    rec.cr_id[i] = r.id[i];
    rec.cr_sp[i] = r.sp[i];
    rec.cr_cell[i] = r.cell[i];
    rec.cr_cv[i] = r.cv[i];
    rec.cr_b[i] = r.b[i];
    rec.cr_s[i] = r.s[i];
    rec.cr_young[i] = r.young[i];
  }
}

// The place in the list of the creature with this id, or -1.
export function roster_index(roster, id) {
  for (let i = 0; i < roster.n; i++) if (roster.id[i] === id) return i;
  return -1;
}

// Creature i dropped a pod on expedition `exp` (the reference's `w.s`).
export function roster_shed(roster, i, exp) {
  roster.s[i] = exp;
}

// Creature i roams to `cell` (the reference's `w.c = pick`).
export function roster_move(r, i, cell) {
  r.cell[i] = cell;
}

// Creature i goes into the cell's cave (1) or comes out (0).
export function roster_cave(r, i, cv) {
  r.cv[i] = cv;
}
