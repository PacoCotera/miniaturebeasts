// The cassettes on the nursery's shelf and on a cassette's page (cassettes-shelf-1).
// Pure functions of the save: the rows after the pod rows, and what one cassette carries.
// A cassette waits in st.cassettes (state.mjs keepCassettes) until a pod takes it
// (cassette-use.mjs). Its page and its row say what it carries, as the kind's own looks.
import * as S from "./state.mjs";
import { frameOf } from "./genome.mjs";
import { shapeOf, scalePlace, copyReach, reachPlace } from "./trait-shapes.mjs";
import { lookOf } from "../../species/framework/describe.mjs";
import { lookName, keptParents } from "./nursery.mjs";
import { shelfCassettes, ownParents } from "./cassette-use.mjs";
import { pageMarks } from "../../species/framework/cassette.mjs";
import { LOCI, isContinuous, copyValue } from "../../species/framework/catalogue.mjs";
import { fill } from "./views/words.mjs";

// What the cassette carries, in the cassette's order: [{ locus, trait, shape, word (the look), name
// ("light shade", "patches"), phrase ("leg girth: between", the trait first), at (a scale's place 0..1, else null), index (the trait's place in the kind) }]
// One copy of a look, as the game's word for it: a single-locus trait's look, else the copy itself.
const MARK_WORD = { gradient: "shaded", "back-spots": "spotted" };   // a marking's allele as her page says it
const copyWord = (fr, trait, locus, copy) => (
  trait.loci.length === 1 ? String(lookOf(fr, trait, { loci: { [locus]: [copy, copy] } })) : MARK_WORD[copy] ?? String(copy)
);
export function carriesOf(row) {
  const fr = frameOf(row.cassette.species); if (!fr) return [];
  const traits = fr.chapters.flatMap((chapter) => chapter.traits);
  return Object.entries(row.cassette.looks).map(([locus, copy]) => {
    const trait = traits.find((own) => own.loci.includes(locus)); if (!trait) return null;
    const shape = shapeOf(fr, trait), only = { loci: { [locus]: [copy, copy] } };
    const word = copyWord(fr, trait, locus, copy), reach = shape === "scale" ? copyReach(fr, trait, copy) : null;
    return {
      locus, trait, shape, word, name: lookName(shape === "scale", word, trait.name),
      phrase: `${trait.name.toLowerCase()}${reach ? "," : ":"} ${word}`,
      at: shape === "scale" ? scalePlace(fr, trait, only)?.shows ?? null : null, index: traits.indexOf(trait),
      // a copy past the kind's high end (the rare cassette's): its place on the bar (1.25: a quarter past the end), and the bar's far end
      reach, far: shape === "scale" ? reachPlace(fr, trait) : null
    };
  }).filter(Boolean);
}
// The rows after the pod rows: { key ("cassette:<key>"), kind: "cassette", id (the kept key), species, owner (the
// wild one's name), place (where it lay: PLACE_WORD, or null; placeKey its key), carries (the words of its looks), row }
export const cassetteRows = (st) => shelfCassettes(st).map((row) => ({
  key: "cassette:" + row.key, kind: "cassette", id: row.key, species: row.cassette.species, owner: S.cap(row.name),
  rare: row.cassette.reach === true, spot: row.spot === 1 || row.spot === 2 ? row.spot : 0, kind_name: S.cap(frameOf(row.cassette.species)?.species.name ?? ""),
  place: S.PLACE_WORD[row.place] ?? null, placeKey: row.place ?? null,
  carries: carriesOf(row).map((look) => look.phrase).join("; "), row }));

// What the page and the row say of a cassette in the editor's words for its kind (the strings' `kinds`): where it lay (by her bed, by
// her bush, where she naps when her place has no bush), her sentence, the rare part and the row's tag (the kind, then where it lay).
export function cassetteSaid(Sc, row) {
  const kind = Sc.kinds[row.species] ?? Sc.kinds.S01, there = row.place ? Sc.there : "";
  const at = row.spot === 1 ? "Stops" : row.spot === 2 ? "Stone" : "";   // spot 1 where she stops, 2 by a plain stone: the kind's own words, else its plain ones
  const place = fill(kind["place" + at] ?? kind.place, { Name: row.owner });
  const story = fill(Sc.story, { Name: row.owner, Kind: row.kind_name, does: fill(kind["does" + at] ?? kind.does, { there }) });
  return { place, story, rare: Sc.rareGoes.map((line) => fill(line, { part: kind.part })),
    tag: fill(Sc.rowKind, { Kind: row.kind_name, from: row.place ? fill(Sc.rowFrom, { place: row.place }) : "" }) };
}

// What a cassette gave her (the hatch card and her page; cassettes-hatch-1): from her own record
// (mibi.cassette: key, name, looks, at) and her genome, the copy the cassette wrote at each look,
// read the same way as a cassette's own looks (carriesOf). null for a mibi grown without a cassette.
export function gaveOf(mibi) {
  const given = mibi?.cassette, genome = mibi?.genome; if (!given || !genome) return null;
  const copies = Object.fromEntries(given.looks.map((locus) => [
    locus, genome.loci?.[locus]?.[given.at]
  ]).filter(([, copy]) => copy !== undefined));
  const looks = carriesOf({ cassette: { species: S.speciesOf(mibi), looks: copies } }).sort((first, second) => first.index - second.index);
  return looks.length ? { name: S.cap(given.name), at: given.at, looks, rare: given.rare === true } : null;
}

// A pod of your own pair holding a cassette, as its page draws it (cassettes-own-1, pictures 6a and 6b): the two parents (id, name, in the
// cross's order), the lean (the id of the parent whose copy gives way; the first until the player leans), and for each look the cassette carries
// the engine's pageMarks with the lean: on a scale, the cassette's copy (blue) and where her young can land (green: the copy paired with each
// copy that stays, as the cross takes the mean of two copies of a look), both on the catalogue's 0..1 the page's bars use. null for a pod
// that is not of an own pair, holds no cassette, or whose two parents are not kept to read.
// One look of the lean: the carried trait, and on a scale the cassette's copy (blue) and the range her young can land in (green).
// `stays`: the words of the copies that stay (the other parent's two), the same word once.
function leanLook(mark, carried, frame) {
  const trait = carried.find((each) => each.locus === mark.locus), locus = LOCI.get(mark.locus);
  const scale = trait?.shape === "scale" && isContinuous(locus), blue = scale ? copyValue(locus, mark.copy) : null;
  const means = scale ? mark.stays.map((copy) => (blue + copyValue(locus, copy)) / 2) : [];
  const stays = [...new Set(mark.stays.map((copy) => copyWord(frame, trait.trait, mark.locus, copy)))];
  return { ...trait, scale, blue, green: scale ? [Math.min(...means), Math.max(...means)] : null, stays };
}
export function leanModel(st, pod) {
  const held = pod?.cassette, ids = ownParents(pod), kept = keptParents(st, pod); if (!held || !ids || !kept) return null;
  const parents = ids.map((id) => kept.find((each) => each.id === id)); if (parents.some((each) => !each)) return null;
  const lean = ids.includes(pod.lean) ? pod.lean : ids[0], frame = frameOf(held.cassette.species);
  const marks = pageMarks(frame, { parents: parents.map((each) => each.genome), ids }, held.cassette, lean), carried = carriesOf(held);
  const looks = marks.looks.map((mark) => leanLook(mark, carried, frame));
  // lines: the looks the page has no bar for (a scale that is not Tint or Shade, a set): what her two copies will be, as a line each
  const barred = new Set(Object.values(S.COAT_TRAITS)), lines = looks.filter((look) => !(look.scale && barred.has(look.trait.id)));
  // looks[i].stays: the words of the other parent's copies
  return { ids, lean, at: ids.indexOf(lean), names: parents.map((each) => each.name ?? ""), looks, lines };
}
