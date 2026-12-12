// What the hatch card says about the young (picture 11 of the Station walk): whose she is, where she landed on the coat's two
// scales against her parents (the pairing screen's own forecast, landOf: no second calculation), and her markings against
// theirs. Plain data; no words and no drawing: the card's props put the words from hatchcard.json on it. Every position is
// 0..1 along the kind's bar (trait-shapes.mjs); "the same step" is the nearest of the scale's steps (catalogue.scaleSteps, the
// steps the pairing screen's eyes use).
import * as S from "./state.mjs";
import { frameOf, traitState } from "./genome.mjs";
import { scalePlace, scaleAt, scaleEnds } from "./trait-shapes.mjs";
import { frameLocus, scaleSteps } from "../../species/framework/catalogue.mjs";
import { blendRange } from "../../species/framework/cross.mjs";
import { MARKING } from "./pairing.mjs";

// The scales the pairing screen prints for a pair (landOf): the coat's Tint and Shade, with the trait each stands for.
const SCALES = [["body-hue", "tint"], ["body-value", "shade"]];

// The parents the card names, in the order the cross gave them: { name, mibi } where the mibi is still on the save (a
// released one stays on it), else the name alone. A young of a pair has both; a found pod of a returned line names one
// parent; any other found pod names none.
export function parentsOf(st, young) {
  if (young.parents?.length === 2) return young.parents.map((parent) => {
    const mibi = S.mibiById(st, parent.id); return { name: mibi?.name ?? parent.name, mibi };
  });
  const of = young.from?.of;
  return of ? [{ name: of, mibi: st.mibis.find((beast) => beast.name === of && beast.genome) ?? null }] : [];
}

// The nearest step of a scale to a place on its bar (an index into `steps`, the steps' places).
const stepAt = (steps, at) => steps.reduce((best, place, i) => (Math.abs(place - at) < Math.abs(steps[best] - at) ? i : best), 0);

// How she stands against her parents on one scale, from the steps they and she are on: "like" the parents on her step, "beyond" the
// parent nearest her when she is past every parent toward an end, else "between" the two. One parent never gives "between".
export function sideOf(her, parents) {
  if (!parents.length) return null;
  const same = parents.filter((parent) => parent.step === her).map((parent) => parent.name);
  if (same.length) return { kind: "like", names: same };
  const low = parents.reduce((top, parent) => (parent.step < top.step ? parent : top));
  const high = parents.reduce((top, parent) => (parent.step > top.step ? parent : top));
  if (her < low.step) return { kind: "beyond", end: 0, name: low.name };
  if (her > high.step) return { kind: "beyond", end: 1, name: high.name };
  return { kind: "between" };
}

// The row of one scale: { id, name, ends, steps (their places), parents: [{ name, at }], band ([from, to] where this pair's young could
// land, null without the engine's forecast), her (her place), side }.
function rowOf(young, fr, trait, land, known) {
  const locus = frameLocus(fr, trait.loci[0]), bounds = blendRange(fr, fr.loci.find((lot) => lot.id === locus.id));
  const steps = scaleSteps(locus, bounds).map((value) => scaleAt(fr, trait, value));
  const at = (mibi) => scalePlace(fr, trait, mibi.genome).shows;
  const parents = known.map((parent) => ({ name: parent.name, at: at(parent.mibi) })), her = at(young);
  return { id: trait.id, name: trait.name, ends: scaleEnds(trait).ends, steps, parents,
    band: land ? land.range.map((value) => scaleAt(fr, trait, value)) : null, her,
    side: sideOf(stepAt(steps, her), parents.map((parent) => ({ name: parent.name, step: stepAt(steps, parent.at) }))) };
}

// The card for a young in her capsule: { kind (the species' name), parents: [name], rows, markings: { look, like: [name] } }; the rows
// and markings stay empty for a kind without those traits.
export function landing(st, young) {
  const sp = S.speciesOf(young), fr = frameOf(sp), parents = parentsOf(st, young), known = parents.filter((parent) => parent.mibi?.genome);
  let land = null;
  // a pair the engine will not forecast (a frame it splits) shows no band
  if (known.length === 2) { try { land = S.landOf(st, known[0].mibi, known[1].mibi); } catch { land = null; } }
  const traits = fr.chapters.flatMap((chapter) => chapter.traits), byId = (id) => traits.find((trait) => trait.id === id);
  const rows = SCALES.map(([id, key]) => ({ trait: byId(id), key })).filter((scale) => scale.trait)
    .map(({ trait, key }) => rowOf(young, fr, trait, land?.[key] ?? null, known));
  const mark = traits.find((trait) => trait.loci?.includes(MARKING));
  const look = mark ? String(traitState(fr, mark, young.genome)?.shows ?? "") : "";
  const showsOf = (parent) => String(traitState(fr, mark, parent.mibi.genome)?.shows ?? "");
  const like = look ? known.filter((parent) => showsOf(parent) === look).map((parent) => parent.name) : [];
  return { kind: S.cap(fr.species.name), parents: parents.map((parent) => parent.name), rows,
    markings: { look, like }, known: known.map((parent) => parent.mibi) };
}
