// The realm's creatures (the reference's S.cr): every wild creature of the region as fixed arrays, slot i of each array is one creature, in
// the list's order (the world turn's draws follow it). The place's Loikas (state/creature.mjs) are another thing: they are made from this
// list when a place is first entered. Writers: roster_move, roster_cave, roster_add, roster_young, roster_set (the save's load),
// roster_from_realm (a new game). The
// fields are the save's own (store/save/record.mjs cr_*), so the record's format does not change; the save reads and writes them here.
import { CR_MAX as ROSTER_MAX } from '../data/save-limits.mjs';
import { ID_MAX } from '../data/night.mjs';

export function roster_new() {
  return {
    count: 0,                                  // writer: roster_set, roster_add. How many creatures the realm lists.
    id: new Int32Array(ROSTER_MAX),        // writer: roster_set, roster_add. The realm's id.
    sp: new Uint8Array(ROSTER_MAX),        // writer: roster_set, roster_add. The kind.
    cell: new Int16Array(ROSTER_MAX),      // writer: roster_set, roster_move, roster_add. The map cell she is in.
    cv: new Uint8Array(ROSTER_MAX),        // writer: roster_set, roster_cave, roster_add. 1 while she is in the cell's cave.
    bold: new Int32Array(ROSTER_MAX),         // writer: roster_set, roster_add. Her bold, in hundredths (the record's, kept whole).
    shed_exp: new Int32Array(ROSTER_MAX),        // writer: roster_set, roster_shed, roster_add. The expedition she last dropped a pod on.
    young: new Uint8Array(ROSTER_MAX),     // writer: roster_set, roster_from_realm, roster_add, roster_young. 1 for a young one of a turn.
  };
}

// The list taken from the save's record (its cr_* fields).
export function roster_set(roster, rec) {
  roster.count = rec.cr_count;
  for (let i = 0; i < roster.count; i++) {
    roster.id[i] = rec.cr_id[i];
    roster.sp[i] = rec.cr_sp[i];
    roster.cell[i] = rec.cr_cell[i];
    roster.cv[i] = rec.cr_cv[i] !== 0 ? 1 : 0;
    roster.bold[i] = rec.cr_b[i];
    roster.shed_exp[i] = rec.cr_s[i];
    roster.young[i] = rec.cr_young[i];
  }
}

// The list of a new game: the realm's own (store/roam.mjs roam_load put it in the realm record, fields in the order of ROAM_FIELDS: id,
// kind, cell, in a cave, bold, s, young).
export function roster_from_realm(roster, realm) {
  roster.count = realm.roam_n;
  for (let i = 0; i < roster.count; i++) {
    const k = i * 7;
    roster.id[i] = realm.roam_cr[k];
    roster.sp[i] = realm.roam_cr[k + 1];
    roster.cell[i] = realm.roam_cr[k + 2];
    roster.cv[i] = realm.roam_cr[k + 3];
    roster.bold[i] = realm.roam_cr[k + 4];
    roster.shed_exp[i] = realm.roam_cr[k + 5];
    roster.young[i] = realm.roam_cr[k + 6];
  }
}

// The kind of each creature the realm lists, by its id, into `kinds` (ID_MAX of them): what a sample of hers is the kind of.
// An id the list does not hold keeps what `kinds` had.
export function roster_kinds(roster, kinds) {
  for (let i = 0; i < roster.count; i++) if (roster.id[i] < ID_MAX) kinds[roster.id[i]] = roster.sp[i];
}

// The list written into the save's record.
export function roster_write(rec, roster) {
  rec.cr_count = roster.count;
  for (let i = 0; i < roster.count; i++) {
    rec.cr_id[i] = roster.id[i];
    rec.cr_sp[i] = roster.sp[i];
    rec.cr_cell[i] = roster.cell[i];
    rec.cr_cv[i] = roster.cv[i];
    rec.cr_b[i] = roster.bold[i];
    rec.cr_s[i] = roster.shed_exp[i];
    rec.cr_young[i] = roster.young[i];
  }
}

// The kind of the creature with this id, or 0 for one the list does not hold.
export function roster_sp(roster, id) {
  const at = roster_index(roster, id);
  return at < 0 ? 0 : roster.sp[at];
}

// The place in the list of the creature with this id, or -1.
export function roster_index(roster, id) {
  for (let i = 0; i < roster.count; i++) if (roster.id[i] === id) return i;
  return -1;
}

// Creature i dropped a pod on expedition `exp` (the reference's `w.s`).
export function roster_shed(roster, i, exp) {
  roster.shed_exp[i] = exp;
}

// A creature arrives at the end of the list, out of the cave, with `bold` in hundredths (the reference's `S.cr.push`). Returns its place
// in the list, or -1 when the list is full (the reference's has no limit; the save's has CR_MAX).
export function roster_add(roster, id, sp, cell, bold) {
  if (roster.count >= ROSTER_MAX) return -1;
  const i = roster.count++;
  roster.id[i] = id;
  roster.sp[i] = sp;
  roster.cell[i] = cell;
  roster.cv[i] = 0;
  roster.bold[i] = bold;
  roster.shed_exp[i] = 0;
  roster.young[i] = 0;
  return i;
}

// Creature i is a young one that came in a turn.
export function roster_young(roster, i) {
  roster.young[i] = 1;
}

// Creature i roams to `cell` (the reference's `w.c = pick`).
export function roster_move(roster, i, cell) {
  roster.cell[i] = cell;
}

// Creature i goes into the cell's cave (1) or comes out (0).
export function roster_cave(roster, i, cv) {
  roster.cv[i] = cv;
}
