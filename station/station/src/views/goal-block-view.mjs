// The goal's block on What the pods hold (the walkthrough's picture 2), in the strip's place: the look's own card at 2x
// with the goal's mark on its corner, its name beside it, and two lines under it, where it can land and who carries it.
// Props only: the picture's parts (a card, a mark) and the words, placed from pods.json regions.page.holds.goal;
// the words are strings.goal.
import { fill } from "./words.mjs";
import { chanceWords } from "../chance-words.mjs";

// The look as the goal's words name it: "the saddle".
export const goalLook = (words, look) => fill(words.look, { look });

// The block's first line: the odds and which pods, or only which pods when none of your own pairs lands it.
function landsLine(block, spec, whichPods) {
  const holds = spec.strings.nursery.holds;
  if (!block.pair) return block.pods.pods ? whichPods(holds, block.pods) : "";
  const odds = chanceWords(spec.strings.pairing, block.pair.share);
  return fill(spec.strings.goal.lands, { odds, pods: whichPods(holds, block.pair) });
}

// The block's second line: who carries the look, and where it was seen.
function whoLine(block, words, kind) {
  const carried = block.carriers.length ? fill(words.carried, { names: block.carriers.slice(0, 2).join(" + ") }) : "";
  const seen = block.wild ? fill(words.seen, { kind }) : "";
  return [carried, seen].filter(Boolean).join(words.join);
}

// block: goal-block.mjs goalBlockOf; spec: pods.json; kind: the kind's name;
// whichPods: holds-props.mjs's words for which pods bring a look.
// -> { card (a `pageboard` alone item), marks, texts: [{ text, x, base, role }] }
export function goalBlockView(block, spec, kind, whichPods) {
  const words = spec.strings.goal;
  const region = spec.regions.page.holds.goal;
  const text = (line, base, role, x = region.textX) => ({ text: line, x, base, role });
  const lines = [landsLine(block, spec, whichPods), whoLine(block, words, kind)];
  const card = {
    ...region.card,
    kind: "shows",
    master: block.card?.master ?? null,
    window: block.card?.window ?? null,
    rim: block.pair ? "green" : "seen",
  };
  return {
    card,
    marks: [{ id: region.mark.id, x: card.x + region.mark.dx, y: card.y + region.mark.dy }],
    texts: [
      text(words.head.toUpperCase(), region.headBase, region.headRole, region.card.x),
      text(goalLook(words, block.word), region.nameBase, region.nameRole),
      ...lines.map((line, at) => text(line, region.linesBase[at], region.linesRole, region.card.x)).filter((line) => line.text),
    ],
  };
}
