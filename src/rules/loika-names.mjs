// Which name a wild Loika takes (the reference's nameOf, freeName and dedupeNamed). The realm shuffles the table of names by its seed; a
// Loika's seeded name is the one at her rank among the realm's Loikas (by id, wrapping after the 44th). At first sight she takes it unless
// a Loika already met has it: then the next free one in the realm's order. Pure: it reads the dice and the game's night record.
import { NAMES_BY_KIND, NAME_TAGS, LOIKA_NAME_COUNT } from '../data/loika-names.mjs';
import { MET_MAX } from '../data/night.mjs';
import { SP_LOIKA } from '../data/species.mjs';
import { LAND_MEADOWS } from '../data/hold.mjs';
import { dice_draw_isi, dice_draw_isii } from './dice.mjs';
import { roster_index } from '../state/roster.mjs';

const draw = new Uint32Array(LOIKA_NAME_COUNT);

// Is name i before name j of kind `sp` in the reference's sort: the smaller draw first, a tie by the letters.
function before(sp, i, j) {
  if (draw[i] !== draw[j]) return draw[i] < draw[j];
  return NAMES_BY_KIND[sp][i] < NAMES_BY_KIND[sp][j];
}

// The realm's order of the names for `seed`: out[sp * 44 + k] is the table place (from 0) of the k-th name of kind sp, for each kind with a
// table (the reference sorts the Loika's names by rnd(seed, 'loika-names', place), a tie by the letters; the others have their own tag).
// A land other than the Meadows (`slot`, its place in the atlas) draws its own order, so the first creature named there is not called as
// the first in the Meadows; the Meadows' order is the reference's.
export function names_order(seed, out, slot = LAND_MEADOWS) {
  for (let sp = 0; sp < NAME_TAGS.length; sp++) {
    if (!NAMES_BY_KIND[sp]) continue;
    const base = sp * LOIKA_NAME_COUNT;
    for (let i = 0; i < LOIKA_NAME_COUNT; i++) {
      draw[i] = slot === LAND_MEADOWS ? dice_draw_isi(seed, NAME_TAGS[sp], i) : dice_draw_isii(seed, NAME_TAGS[sp], i, slot);
    }
    for (let i = 0; i < LOIKA_NAME_COUNT; i++) {
      let at = i;
      while (at > 0 && before(sp, i, out[base + at - 1])) {
        out[base + at] = out[base + at - 1];
        at -= 1;
      }
      out[base + at] = i;
    }
  }
}

// The number (kind * 256 + place from 1) of the name creature `id` of kind `sp` takes now: her seeded one, or the next in the order that
// none of the first `met` of the met list has. A Loika starts at her rank among the realm's Loikas, another kind at her id (the ids of a
// kind are in a row); an id the realm has no rank for takes the first.
export function names_free(realm, names, id, met, sp = SP_LOIKA) {
  let rank = id;
  if (sp === SP_LOIKA) rank = realm.loika_rank[id] > 0 ? realm.loika_rank[id] : 0;
  const base = sp * LOIKA_NAME_COUNT;
  for (let k = 0; k < LOIKA_NAME_COUNT; k++) {
    const no = sp * 256 + realm.name_order[base + (rank + k) % LOIKA_NAME_COUNT] + 1;
    let used = 0;
    for (let i = 0; i < met; i++) if (names.name_no[names.met_id[i]] === no) used = 1;
    if (!used) return no;
  }
  // every name is taken: she keeps her seeded one (the reference's nameFull)
  return sp * 256 + realm.name_order[base + rank % LOIKA_NAME_COUNT] + 1;
}

// A game taken up from a save: the ones named, in the order met, each take the name they took then. met_id is in place; the names are
// made again as the reference does at load (dedupeNamed), so a save needs to keep only who was met and when. The kind of each is read from
// the realm's list `roster` (not found or no list: a Loika).
export function names_replay(realm, names, roster = null) {
  for (let i = 0; i < names.met_n && i < MET_MAX; i++) {
    const id = names.met_id[i];
    const at = roster === null ? -1 : roster_index(roster, id);
    names.name_no[id] = names_free(realm, names, id, i, at >= 0 ? roster.sp[at] : SP_LOIKA);
  }
}
