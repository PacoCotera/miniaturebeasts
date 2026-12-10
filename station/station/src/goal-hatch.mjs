// What the hatch says about the breeding goal (the walkthrough's pictures 5 and 5b): did the young wear the goal's look, was she the
// first of the kind to, does she carry it. The engine's own reading throughout (genome.mjs wornLooks; goal-block.mjs copiesOfLook).
// No goal set for her kind, or a trait her frame does not have: null, and the card has no line.
import * as S from "./state.mjs";
import { frameOf, wornLooks } from "./genome.mjs";
import { goalOf } from "./goal.mjs";
import { traitOf, copiesOfLook } from "./goal-block.mjs";

// -> { look, worn (she wears it), first (she wears it and none of your other living mibis does), carries (she holds a copy) } | null
export function goalHatch(st, young) {
  const species = S.speciesOf(young), goal = goalOf(st, species), frame = goal && frameOf(species);
  const trait = frame && traitOf(frame, goal.trait);
  if (!trait || !young.genome) return null;
  const wears = (mibi) => wornLooks(frame, trait, mibi.genome).map(String).includes(goal.look);
  const yours = (mibi) => mibi.id !== young.id && !mibi.released && mibi.genome && S.speciesOf(mibi) === species;
  const worn = wears(young);
  const first = worn && !st.mibis.filter(yours).some(wears);
  return { look: goal.look, worn, first, carries: copiesOfLook(frame, trait, young, goal.look) > 0 };
}
