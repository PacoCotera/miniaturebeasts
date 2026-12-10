// What the pairing screen says about the breeding goal (goal.mjs) while one is set: it takes the aim's place. Each face counts the
// copies it holds of the goal's look; the pair's chance is the share of copy pairings whose young the engine reads as wearing the
// look (goal-block.mjs landShare, over the look's own loci); "carries it" is the chance a young gets a copy of the look from a parent.
// The numbers are goal-block.mjs's, the words are strings.goal and strings.pairing.
import * as S from "./state.mjs";
import { frameOf } from "./genome.mjs";
import { goalOf } from "./goal.mjs";
import { traitOf, landShare, copiesOfLook } from "./goal-block.mjs";
import { chanceWords } from "./chance-words.mjs";
import { fill } from "./views/words.mjs";

// The goal of a kind with its trait read from the species frame: { look, trait, frame }, or null with no goal.
export function pairingGoal(st, kind) {
  const goal = goalOf(st, kind), frame = frameOf(kind);
  const trait = goal && frame && traitOf(frame, goal.trait);
  return trait ? { look: goal.look, trait, frame } : null;
}

// The chip under a face: "saddle 2 of 2".
export const goalChips = (Sg, goal, mibi) => [`${goal.look} ${fill(Sg.copies, { n: copiesOfLook(goal.frame, goal.trait, mibi, goal.look) })}`];

// The chance a young gets a copy of the look from one parent at random: half for each copy the parent holds.
const passShare = (goal, mibi) => copiesOfLook(goal.frame, goal.trait, mibi, goal.look) / 2;

// The numbers for a pair: { share (a young wears the look), carries (a young gets a copy), from (the parents that hold one) }.
export function goalOdds(goal, first, second) {
  const parents = [first, second].map((mibi) => ({ name: S.cap(mibi.name), pass: passShare(goal, mibi) }));
  return {
    share: landShare(goal.frame, goal.trait, first, second, goal.look),
    carries: 1 - (1 - parents[0].pass) * (1 - parents[1].pass),
    from: parents.filter((parent) => parent.pass > 0).map((parent) => parent.name),
  };
}

// "carries it: every young, from Kenya" / "1 in 2 young, from Tita" / "neither of them".
function carriesLine(words, Sg, odds) {
  const names = odds.from.join(" + ");
  const who = !odds.carries ? words.neither
    : odds.carries === 1 ? fill(words.everyYoung, { names })
      : fill(words.someYoung, { odds: chanceWords(Sg, odds.carries), names });
  return fill(words.carriesIt, { who });
}

// The readout's goal block for the pair (first, second): the heads and the lines of its two columns.
// -> { heads: [left, right], aim: [the look], chances: [its odds, carries it], raw: { each: [share] } }
export function goalReading(spec, goal, first, second) {
  const words = spec.strings.goal, Sg = spec.strings.pairing, look = fill(words.look, { look: goal.look });
  const heads = [words.head.toUpperCase(), words.wears.toUpperCase()];
  if (!second) return { heads, aim: [look], chances: [], raw: null };
  const odds = goalOdds(goal, first, second);
  const chance = fill(Sg.chanceLine, { trait: look, chance: chanceWords(Sg, odds.share) });
  return { heads, aim: [look], chances: [chance, carriesLine(words, Sg, odds)], raw: { each: [odds.share] } };
}
