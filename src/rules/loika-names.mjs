// Which name a wild Loika takes (the reference's nameOf, freeName and dedupeNamed). The realm shuffles the table of names by its seed; a
// Loika's seeded name is the one at her rank among the realm's Loikas (by id, wrapping after the 44th). At first sight she takes it unless
// a Loika already met has it: then the next free one in the realm's order. Pure: it reads the dice and the game's night record.
import { LOIKA_NAMES, LOIKA_NAME_COUNT } from '../data/loika-names.mjs';
import { MET_MAX } from '../data/night.mjs';
import { dice_draw_isi } from './dice.mjs';

const draw = new Uint32Array(LOIKA_NAME_COUNT);

// Is name i before name j in the reference's sort: the smaller draw first, a tie by the letters.
function before(i, j) {
  if (draw[i] !== draw[j]) return draw[i] < draw[j];
  return LOIKA_NAMES[i] < LOIKA_NAMES[j];
}

// The realm's order of the names for `seed`: out[k] is the table place (from 0) of the k-th name (the reference sorts the names by
// rnd(seed, 'loika-names', place), a tie by the letters).
export function names_order(seed, out) {
  for (let i = 0; i < LOIKA_NAME_COUNT; i++) draw[i] = dice_draw_isi(seed, 'loika-names', i);
  for (let i = 0; i < LOIKA_NAME_COUNT; i++) {
    let at = i;
    while (at > 0 && before(i, out[at - 1])) {
      out[at] = out[at - 1];
      at -= 1;
    }
    out[at] = i;
  }
}

// The number (from 1) of the name Loika `id` takes now: her seeded one, or the next in the order that none of the first `met` Loikas of the
// met list has. An id the realm has no rank for takes the first rank.
export function names_free(realm, names, id, met) {
  const rank = realm.loika_rank[id] > 0 ? realm.loika_rank[id] : 0;
  for (let k = 0; k < LOIKA_NAME_COUNT; k++) {
    const no = realm.name_order[(rank + k) % LOIKA_NAME_COUNT] + 1;
    let used = 0;
    for (let i = 0; i < met; i++) if (names.name_no[names.met_id[i]] === no) used = 1;
    if (!used) return no;
  }
  return realm.name_order[rank % LOIKA_NAME_COUNT] + 1;   // every name is taken: she keeps her seeded one (the reference's nameFull)
}

// A game taken up from a save: the Loikas named, in the order met, each take the name they took then. met_id is in place; the names are
// made again as the reference does at load (dedupeNamed), so a save needs to keep only who was met and when.
export function names_replay(realm, names) {
  for (let i = 0; i < names.met_n && i < MET_MAX; i++) names.name_no[names.met_id[i]] = names_free(realm, names, names.met_id[i], i);
}
