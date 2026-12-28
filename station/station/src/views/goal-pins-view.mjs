// The Library's place on a kind's page (the walkthrough's picture 7), titled with the feature's name (strings.goal.head). With a goal
// set it holds the look's own card with the mark on its corner, its name, and "1 in 4 from Tita + Kenya" (goal-best.mjs; no pair
// that can land it: the name alone), with "at the next pairing time" under it while either of the two rests.
// No goal: the empty box, as it was. Placed from library.json l2.board.side.pins.goal.
import { frameOf } from "../genome.mjs";
import { goalOf } from "../goal.mjs";
import { traitOf } from "../goal-block.mjs";
import { bestPair } from "../goal-best.mjs";
import { squareOf } from "../trait-crops.mjs";
import { chanceWords } from "../chance-words.mjs";
import { goalLook } from "./goal-block-view.mjs";
import { fill } from "./words.mjs";

// kind: the page's kind; box: [x, y, w, h] of the place. Writes its words; -> { alone: the card's picture item, marks } or null.
export function goalPins(kind, writer, box) {
  const { spec, pods, ctx: { st }, sid } = kind, goal = goalOf(st, sid), Pn = spec.l2.board.side.pins, place = Pn.goal;
  const words = pods.strings.goal;
  const trait = goal && frameOf(sid) && traitOf(frameOf(sid), goal.trait);
  if (!trait) {
    writer.text(words.head, box[0] + Pn.label.dx, box[1] + Pn.label.dy, Pn.label.role);
    return null;
  }
  const best = bestPair(st, sid), card = squareOf(sid, trait.id, goal.look);
  const { dx, dy, ...diameter } = place.card;   // diameter: { d }, the card item's own key
  const at = { x: box[0] + dx, y: box[1] + dy, ...diameter };
  const text = (line, dy, role) => writer.text(line, box[0] + place.textDx, box[1] + dy, role);
  text(words.head, place.headDy, Pn.label.role);
  text(goalLook(words, goal.look), place.nameDy, place.nameRole);
  if (best) {
    const odds = chanceWords(pods.strings.pairing, best.share);
    text(fill(words.bestPair, { odds, names: best.names.join(" + ") }), place.oddsDy, place.oddsRole);
    // the editor's two lines: the chance, then "at the next pairing time"
    if (best.rests) text(words.bestPairWhen, place.oddsDy + place.oddsPitch, place.oddsRole);
  }
  return {
    alone: { ...at, kind: "shows", master: card?.master ?? null, window: card?.window ?? null, flip: false, rim: best ? "green" : "seen" },
    marks: [{ id: place.mark.id, x: at.x + place.mark.dx, y: at.y + place.mark.dy }],
  };
}
