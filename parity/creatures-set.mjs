// The creatures in a place, as one set a press compares between the reference and the rewrite (rewrite-parity-creatures-1). check-core-12.mjs used to keep only the reference's Loikas (species 0) and
// stand them in the rewrite, so a second creature in the place, which the rewrite never makes, was invisible to every column. Here every creature of the place is one entry, read the same way on both
// sides: [species, x, y, facing, state word, hiding, gone]. The entries are sorted: the order of creatures in a place is not a difference.
import { ST_WORDS } from '../src/data/creatures.mjs';

// The species of the rewrite's creatures: the place keeps wild Loikas only (state/creature.mjs).
const SPECIES_LOIKA = 0;

const by_entry = (a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b));

// c: a creature of the reference's recording (record-ref-12.mjs: sp, x, y, face, st, hide, gone).
function entry_of_reference(c) {
  return [c.sp, c.x, c.y, c.face, c.st, c.hide ? 1 : 0, c.gone ? 1 : 0];
}

// The four columns the set breaks into, each its own set of what that column says of every creature (species always leads, so a missing creature shows in every column it would have filled).
// Used to say which column differs; the press is wrong when the whole entries differ.
export const CREATURE_COLUMNS = {
  'creature kind': (e) => [e[0]],
  'creature tile': (e) => [e[0], e[1], e[2]],
  'creature facing': (e) => [e[0], e[3]],
  'creature state': (e) => [e[0], e[4], e[5], e[6]],
};

export function creatures_column(entries, name) {
  return entries.map(CREATURE_COLUMNS[name]).sort(by_entry);
}

export function creatures_reference(list) {
  return list.map(entry_of_reference).sort(by_entry);
}

// pl: the place's record (game_here(g)).
export function creatures_rewrite(pl) {
  const out = [];
  for (let i = 0; i < pl.cr_n; i++) {
    out.push([SPECIES_LOIKA, pl.cr_x[i], pl.cr_y[i], pl.cr_face[i], ST_WORDS[pl.cr_st[i]], pl.cr_hide[i] ? 1 : 0, pl.cr_gone[i] ? 1 : 0]);
  }
  return out.sort(by_entry);
}
