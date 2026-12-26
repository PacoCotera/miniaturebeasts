// The best pair for the breeding goal, on the shelf or in the room (the Library's page for a kind, the walkthrough's picture 7):
// the pair of living mibis of the kind, or of the pair rows' kept parents, whose young are likeliest to wear the look.
// The chance is goal-block.mjs's landShare, the one reading the shelf, the board and the pairing screen share.
import * as S from "./state.mjs";
import { frameOf } from "./genome.mjs";
import { goalOf } from "./goal.mjs";
import { traitOf, landShare } from "./goal-block.mjs";
import * as N from "./nursery.mjs";

// The pairs to weigh: what the pair rows kept, then every two living mibis of the kind.
function candidates(st, species) {
  const living = st.mibis.filter((mibi) => !mibi.released && mibi.genome && S.speciesOf(mibi) === species);
  const kept = N.shelfRows(st).filter((row) => row.species === species && row.kind === "pair" && row.kept);
  return [...kept.map((row) => row.kept), ...living.flatMap((first, at) => living.slice(at + 1).map((second) => [first, second]))];
}

// -> { share (0..1, above 0), names: [first, second], rests: either one rests } | null (no goal, or no pair that can land it)
export function bestPair(st, species) {
  const goal = goalOf(st, species), frame = goal && frameOf(species), trait = frame && traitOf(frame, goal.trait);
  if (!trait) return null;
  const weighed = candidates(st, species).map((pair) => ({ share: landShare(frame, trait, pair[0], pair[1], goal.look), pair }));
  const best = weighed.reduce((top, one) => (one.share > top.share ? one : top), { share: 0 });
  return best.share > 0 ? { share: best.share, names: best.pair.map((mibi) => S.cap(mibi.name)), rests: best.pair.some((one) => S.rests(st.mibis.find((live) => live.id === one.id))) } : null;
}
