// "Her young", the first block of her "Both copies" view (owner 2026-12-18 19:2x): for each mibi she has paired with, what the
// pairing screen said (its own number, recomputed from the parents kept on the young) beside how many of the young show the look.
// No rule and no save field of its own: the young's `parents` (state.mjs keptParent) and the household aim or the pin are all it reads.
// Only the looks the pairing screen printed a number for: the aim's two traits while there is no pin, the pinned look while there is one.
import * as S from "./state.mjs";
import { frameOf, wornLooks } from "./genome.mjs";
import { LOCI, copyValue } from "../../species/framework/catalogue.mjs";
import * as P from "./pairing.mjs";
import { aimOf, aimLooks, traitWords } from "./pairing-model.mjs";
import { pairingGoal, goalOdds } from "./goal-pairing.mjs";
import { fill } from "./views/words.mjs";

const EPS = 1e-7;
const traitsOf = (frame) => frame.chapters.flatMap((chapter) => chapter.traits);
const chapterOf = (frame, traitId) => frame.chapters.find((chapter) => chapter.traits.some((trait) => trait.id === traitId))?.id ?? null;
export const traitOfLocus = (frame, locusId) => traitsOf(frame).find((trait) => trait.loci?.includes(locusId)) ?? null;

// The young of `mibi` grouped by their other parent, in the order they hatched:
// [{ partnerId, partner (name), young: [mibi], parents: [her kept copy, the partner's kept copy] }]
export function youngOf(st, mibi) {
  const groups = new Map();
  for (const child of st.mibis) {
    if (child.released || !child.genome || !Array.isArray(child.parents) || child.parents.length !== 2) continue;
    const mine = child.parents.find((parent) => parent.id === mibi.id), other = child.parents.find((parent) => parent.id !== mibi.id);
    if (!mine || !other) continue;
    if (!groups.has(other.id)) groups.set(other.id, { partnerId: other.id, partner: other.name, young: [], parents: [mine, other] });
    groups.get(other.id).young.push(child);
  }
  return [...groups.values()];
}

// An eye step shows on a young when the mean of its two copies is the aimed step (a blend: unequal copies can show it)
const eyesShow = (step) => (genome) => {
  const copies = genome.loci?.[P.EYES] ?? [], locus = LOCI.get(P.EYES);
  return copies.length === 2 && Math.abs((copyValue(locus, copies[0]) + copyValue(locus, copies[1])) / 2 - step) < EPS;
};
const pinned = (spec, goal, frame) => [{
  label: fill(spec.strings.goal.look, { look: goal.look }), kind: "set", pin: true, chapter: chapterOf(frame, goal.trait.id),
  said: (first, second) => goalOdds(goal, first, second).share, shows: (genome) => wornLooks(frame, goal.trait, genome).includes(goal.look)
}];
const aimed = (st, spec, kind, frame) => {
  const aim = aimOf(st, kind); if (!aim) return [];
  const looks = aimLooks(st, kind, aim);
  return aim.traits.map((trait, index) => ({
    label: traitWords(spec.strings.pairing, aim, trait, index, looks), kind: trait.kind, pin: false,
    chapter: chapterOf(frame, traitOfLocus(frame, trait.id)?.id),
    said: (first, second) => P.chances(aim, first, second).each[index],
    shows: index === 0 ? (genome) => P.copyCount(aim, trait, { genome }) === 2 : eyesShow(trait.step)
  }));
};
// The looks the pairing printed a number for: [{ label, kind: set | scale, pin, chapter, said(parentA, parentB) -> chance, shows(genome) }]
function printedLooks(st, spec, kind) {
  const goal = pairingGoal(st, kind), frame = frameOf(kind);
  if (!frame) return [];
  return goal ? pinned(spec, goal, frame) : aimed(st, spec, kind, frame);
}

// A young shows a look only once its chapter has been looked at, so the count is over those
const rowOf = (look, group) => {
  const read = group.young.filter((child) => look.chapter && S.pageRead(child).includes(look.chapter));
  return {
    label: look.label, kind: look.kind, pin: look.pin, said: look.said(group.parents[0], group.parents[1]),
    shown: read.filter((child) => look.shows(child.genome)).length, of: read.length
  };
};
// The block for one mibi: [{ partner, hatched, rows: [{ label, kind, pin, said (a chance), shown, of }] }]; [] when she has no young.
export function youngBlocks(st, spec, mibi) {
  const looks = printedLooks(st, spec, S.speciesOf(mibi));
  return youngOf(st, mibi).map((group) => (
    { partner: S.cap(group.partner), hatched: group.young.length, rows: looks.map((look) => rowOf(look, group)) }));
}
