// The Azkon at her fruit, render only (her tile and the rules do not change): she is drawn leaned toward the fruit while she eats, and the
// fruit she is eating stays drawn until her bite frame (the rules take it from the ground the moment she starts).
import { WILD_EAT_MS } from '../data/effects.mjs';

// An Azkon eating fruit is drawn this many pixels toward it (her nose meets it): the fruit picture is not mirrored, so west is farther.
export const WILD_EAT_LEAN_EAST = 19;
export const WILD_EAT_LEAN_WEST = 36;
export const WILD_EAT_FRUIT_DROP = 16;   // the fruit she eats sinks this many pixels to her mouth's line by her bite
export const EAT_BITE = 1;   // the last eat frame her fruit is drawn at (she takes it at the next)

// How far toward her fruit she is drawn (0 to 1) `since` the start of her eat, in pose.lean: in over her first frame, held through
// the bite, out over the last; without motion held. The pixels: WILD_EAT_LEAN_EAST facing east, WILD_EAT_LEAN_WEST facing west.
const ease = (fraction) => { const clamped = Math.min(1, Math.max(0, fraction)); return clamped * clamped * (3 - 2 * clamped); };
export function eat_lean(pose, since, now) {
  const beat = (now - since) / WILD_EAT_MS;
  pose.lean = pose.motion === 0 ? 1 : ease(beat) - ease(beat - 3);
}

// The pixels an eater is drawn toward her fruit: east or west by the way she faces.
export const eat_lean_px = (face) => (face < 0 ? -WILD_EAT_LEAN_WEST : WILD_EAT_LEAN_EAST);
