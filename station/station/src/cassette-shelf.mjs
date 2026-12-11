// The cassettes on the nursery's shelf and on a cassette's page (cassettes-shelf-1). Pure functions of the save: the rows after the pod rows, and what one cassette carries.
// A cassette waits in st.cassettes (state.mjs keepCassettes) until a pod takes it (cassette-use.mjs). Its page and its row say what it carries, as the kind's own looks.
import * as S from "./state.mjs";
import { frameOf } from "./genome.mjs";
import { shapeOf, scalePlace } from "./trait-shapes.mjs";
import { lookOf } from "../../species/framework/describe.mjs";
import { lookName } from "./nursery.mjs";
import { shelfCassettes } from "./cassette-use.mjs";

// What the cassette carries, in the cassette's order: [{ locus, trait, shape, word (the look), name ("light shade", "patches"), at (a scale's place 0..1, else null), index (the trait's place in the kind) }]
export function carriesOf(row) {
  const fr = frameOf(row.cassette.species); if (!fr) return [];
  const traits = fr.chapters.flatMap((chapter) => chapter.traits);
  return Object.entries(row.cassette.looks).map(([locus, copy]) => {
    const trait = traits.find((t) => t.loci.includes(locus)); if (!trait) return null;
    const shape = shapeOf(fr, trait), only = { loci: { [locus]: [copy, copy] } };
    const word = trait.loci.length === 1 ? String(lookOf(fr, trait, only)) : String(copy);
    return { locus, trait, shape, word, name: lookName(shape === "scale", word, trait.name), at: shape === "scale" ? scalePlace(fr, trait, only)?.shows ?? null : null, index: traits.indexOf(trait) };
  }).filter(Boolean);
}
// The rows after the pod rows: { key ("cassette:<key>"), kind: "cassette", id (the kept key), species, owner (the wild one's name), place (where it lay: PLACE_WORD, or null; placeKey its key), carries (the words of its looks), row }
export const cassetteRows = (st) => shelfCassettes(st).map((row) => ({
  key: "cassette:" + row.key, kind: "cassette", id: row.key, species: row.cassette.species, owner: S.cap(row.name), place: S.PLACE_WORD[row.place] ?? null, placeKey: row.place ?? null,
  carries: carriesOf(row).map((look) => look.name).join(", "), row }));
