// Vigour and the pairing time (gdd 7.5 and 7.6; engine job E1, owner 2026-11-21: "let's drop the rule").
// Close kin has no rule on the copies; its cost is vigour. F is the kinship of a mibi's two parents, counted four
// generations back (cross.mjs KINSHIP_DEPTH), recorded on the young at the cross (origin.kinship). Greybox numbers, set on the one price sheet later.
//   vigour = 1 - 1.6 x F, never below 0.5. A wild founder, or a young of two with no shared kin: 1.0; half siblings' young 0.8; first cousins' 0.9.
//   Her pod grows slower: its time in the capsule is multiplied by (2 - vigour).
//   Her partner skill is weaker: its strength is multiplied by her vigour.
// It never touches how she looks, her health, her life or who may pair.
export const VIGOUR_SLOPE = 1.6;
export const VIGOUR_FLOOR = 0.5;
// Pairing time (owner 12-26: "2 expeditions"): each mibi pairs once until the next pairing time. It comes for everybody at home
// after `length` finished expeditions that walked `places` places or more. The count waits for the player: no clock.
// These two numbers are the rule's only home.
export const PAIR_TIME = { length: 2, places: 3 };

const round6 = (v) => Math.round(v * 1e6) / 1e6;

// F of a genome or an individual record: the kinship its cross recorded; a founder, a wild one or a shed pod has none (0).
export function parentsKinship(x) {
  const g = x?.loci ? x : x?.genome;
  return g?.origin?.kind === "cross" ? Math.max(0, Number(g.origin.kinship) || 0) : 0;
}
export const vigourOfF = (F) => round6(Math.max(VIGOUR_FLOOR, 1 - VIGOUR_SLOPE * Math.max(0, F || 0)));
export const vigourOf = (x) => vigourOfF(parentsKinship(x));
// How far below full she is, 0 (full) to 100 (the lowest): the room view's walk rests her more by this share.
export const restLowOf = (x) => Math.round(100 * (1 - vigourOf(x)) / (1 - VIGOUR_FLOOR));
// The minutes a pod grows, from the base minutes and her vigour (rounded up to a whole minute).
export const podMinutes = (baseMinutes, vigour) => Math.ceil(round6(baseMinutes * (2 - vigour)));
// The strength of her partner skill, from the skill's own strength.
export const partnerStrength = (strength, vigour) => round6(strength * vigour);
