// The goal's block on What the pods hold (the walkthrough's picture 2), in the strip's place: the look's own card at 2x with the goal's mark on its corner, its name, and two lines, where it can land and who carries it.
// Props only: the picture's parts (a card, a mark) and the words, placed from pods.json regions.page.holds.goal; the words are strings.goal.
import { fill } from "./words.mjs";
import { chanceWords } from "../pairing-model.mjs";

// The look as the goal's words name it: "the saddle".
export const goalLook = (G, word) => fill(G.look, { look: word });

// block: goal-block.mjs goalBlockOf; spec: pods.json; kind: the kind's name; whichPods: holds-props.mjs's words for which pods bring a look.
// -> { card (a `pageboard` alone item), marks, texts: [{ text, x, base, role }] }
export function goalBlockView(block, spec, kind, whichPods) {
  const G = spec.strings.goal, Sh = spec.strings.nursery.holds, Z = spec.regions.page.holds.goal, c = Z.card;
  const lands = block.pair ? fill(G.lands, { odds: chanceWords(spec.strings.pairing, block.pair.share), pods: whichPods(Sh, block.pair) }) : block.pods.pods ? whichPods(Sh, block.pods) : "";
  const who = [block.carriers.length ? fill(G.carried, { names: block.carriers.slice(0, 2).join(" + ") }) : "", block.wild ? fill(G.seen, { kind }) : ""].filter(Boolean).join(G.join);
  const text = (t, base, role) => ({ text: t, x: Z.textX, base, role });
  return {
    card: { kind: "shows", x: c.x, y: c.y, d: c.d, master: block.card?.master ?? null, window: block.card?.window ?? null, rim: block.pair ? "green" : "seen" },
    marks: [{ id: Z.mark.id, x: c.x + Z.mark.dx, y: c.y + Z.mark.dy }],
    texts: [text(G.head.toUpperCase(), Z.headBase, Z.headRole), text(goalLook(G, block.word), Z.nameBase, Z.nameRole), ...[lands, who].map((t, k) => text(t, Z.linesBase[k], Z.linesRole)).filter((t) => t.text)],
  };
}
