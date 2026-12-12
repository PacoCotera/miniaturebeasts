// The cassettes on the nursery's shelf and on a cassette's page (cassettes-shelf-1).
// Pure functions of the save: the rows after the pod rows, and what one cassette carries.
// A cassette waits in st.cassettes (state.mjs keepCassettes) until a pod takes it
// (cassette-use.mjs). Its page and its row say what it carries, as the kind's own looks.
import * as S from "./state.mjs";
import { frameOf } from "./genome.mjs";
import { shapeOf, scalePlace } from "./trait-shapes.mjs";
import { lookOf } from "../../species/framework/describe.mjs";
import { lookName, keptParents } from "./nursery.mjs";
import { shelfCassettes, ownParents } from "./cassette-use.mjs";
import { pageMarks } from "../../species/framework/cassette.mjs";
import { LOCI, isContinuous, copyValue } from "../../species/framework/catalogue.mjs";

// What the cassette carries, in the cassette's order: [{ locus, trait, shape, word (the look), name
// ("light shade", "patches"), phrase ("leg girth: between", the trait first), at (a scale's place 0..1, else null), index (the trait's place in the kind) }]
export function carriesOf(row) {
  const fr = frameOf(row.cassette.species); if (!fr) return [];
  const traits = fr.chapters.flatMap((chapter) => chapter.traits);
  return Object.entries(row.cassette.looks).map(([locus, copy]) => {
    const trait = traits.find((own) => own.loci.includes(locus)); if (!trait) return null;
    const shape = shapeOf(fr, trait), only = { loci: { [locus]: [copy, copy] } };
    const word = trait.loci.length === 1 ? String(lookOf(fr, trait, only)) : String(copy);
    return {
      locus, trait, shape, word, name: lookName(shape === "scale", word, trait.name), phrase: `${trait.name.toLowerCase()}: ${word}`,
      at: shape === "scale" ? scalePlace(fr, trait, only)?.shows ?? null : null, index: traits.indexOf(trait)
    };
  }).filter(Boolean);
}
// The rows after the pod rows: { key ("cassette:<key>"), kind: "cassette", id (the kept key), species, owner (the
// wild one's name), place (where it lay: PLACE_WORD, or null; placeKey its key), carries (the words of its looks), row }
export const cassetteRows = (st) => shelfCassettes(st).map((row) => ({
  key: "cassette:" + row.key, kind: "cassette", id: row.key, species: row.cassette.species, owner: S.cap(row.name),
  place: S.PLACE_WORD[row.place] ?? null, placeKey: row.place ?? null,
  carries: carriesOf(row).map((look) => look.phrase).join("; "), row }));

// What a cassette gave her (the hatch card and her page; cassettes-hatch-1): from her own record
// (mibi.cassette: key, name, looks, at) and her genome, the copy the cassette wrote at each look,
// read the same way as a cassette's own looks (carriesOf). null for a mibi grown without a cassette.
export function gaveOf(mibi) {
  const given = mibi?.cassette, genome = mibi?.genome; if (!given || !genome) return null;
  const copies = Object.fromEntries(given.looks.map((locus) => [
    locus, genome.loci?.[locus]?.[given.at]
  ]).filter(([, copy]) => copy !== undefined));
  const looks = carriesOf({ cassette: { species: S.speciesOf(mibi), looks: copies } }).sort((first, second) => first.index - second.index);
  return looks.length ? { name: S.cap(given.name), at: given.at, looks } : null;
}

// A pod of your own pair holding a cassette, as its page draws it (cassettes-own-1, pictures 6a and 6b): the two parents (id, name, in the
// cross's order), the lean (the id of the parent whose copy gives way; the first until the player leans), and for each look the cassette carries
// the engine's pageMarks with the lean: on a scale, the cassette's copy (blue) and where her young can land (green: the copy paired with each
// copy that stays, as the cross takes the mean of two copies of a look), both on the catalogue's 0..1 the page's bars use. null for a pod
// that is not of an own pair, holds no cassette, or whose two parents are not kept to read.
// One look of the lean: the carried trait, and on a scale the cassette's copy (blue) and the range her young can land in (green).
function leanLook(mark, carried) {
  const trait = carried.find((each) => each.locus === mark.locus), locus = LOCI.get(mark.locus);
  const scale = trait?.shape === "scale" && isContinuous(locus), blue = scale ? copyValue(locus, mark.copy) : null;
  const means = scale ? mark.stays.map((copy) => (blue + copyValue(locus, copy)) / 2) : [];
  return { ...trait, scale, blue, green: scale ? [Math.min(...means), Math.max(...means)] : null };
}
export function leanModel(st, pod) {
  const held = pod?.cassette, ids = ownParents(pod), kept = keptParents(st, pod); if (!held || !ids || !kept) return null;
  const parents = ids.map((id) => kept.find((each) => each.id === id)); if (parents.some((each) => !each)) return null;
  const lean = ids.includes(pod.lean) ? pod.lean : ids[0], frame = frameOf(held.cassette.species);
  const marks = pageMarks(frame, { parents: parents.map((each) => each.genome), ids }, held.cassette, lean), carried = carriesOf(held);
  const looks = marks.looks.map((mark) => leanLook(mark, carried));
  return { ids, lean, at: ids.indexOf(lean), names: parents.map((each) => each.name ?? ""), looks };
}
