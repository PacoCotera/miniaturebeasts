// The Azkon and the Tuliko at their fruit, render only (the tile and the rules do not change): she is drawn leaned toward the fruit while
// she eats, and the fruit she is eating stays drawn until her bite frame (the rules take it from the ground the moment she starts).
import { WILD_EAT_MS } from '../data/effects.mjs';
import { TILE, FRUIT_W, FRUIT_GROUND_DX } from '../data/walk.mjs';

export const EAT_BITE = 1;   // the last eat frame her fruit is drawn at (she takes it at the next)
export const EAT_CLIP_MS = 4 * WILD_EAT_MS;   // her four eat frames once through: played out even if the rules end her meal first

// The eight tiles around her, by the code the render keeps of where her fruit lay (0 is none): the fruit's tile less hers.
const NEAR = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
export const near_code = (dx, dy) => NEAR.findIndex((one) => one[0] === dx && one[1] === dy) + 1;
export const near_dx = (code) => NEAR[code - 1][0];
export const near_dy = (code) => NEAR[code - 1][1];

// Her mouth, in pixels from the left of her tile, by the way she faces (east, west: the picture is mirrored); the fruit's centre is
// FRUIT_CENTRE_X from the left of its tile, and at her bite it has sunk to her mouth's line (`drop` px). `stop` is where, from the left
// of the fruit's tile, her mouth comes to: the Azkon's to the fruit's centre; the Tuliko's face (her snout's outline at 38 east, 10 west)
// stops WILD_EAT_GAP px short of the fruit's painted edge (art: 3 px), and a fruit straight north or south does not lean her sideways
// (`level`). wild-motion.mjs says which kind has which (lean_of).
const FRUIT_CENTRE_X = FRUIT_GROUND_DX + FRUIT_W / 2;
const WILD_EAT_GAP = 3;
const FRUIT_EDGE_W = 11;   // the fruit's painted width
export const LEAN_AZKON = { east: 45, west: 4, stop_east: FRUIT_CENTRE_X, stop_west: FRUIT_CENTRE_X, drop: 16, level: 0 };
export const LEAN_TULIKO = {
  east: 38, west: 10, stop_east: FRUIT_GROUND_DX - WILD_EAT_GAP, stop_west: FRUIT_GROUND_DX + FRUIT_EDGE_W + WILD_EAT_GAP,
  drop: 20, level: 1,
};

// How far toward her fruit she is drawn (0 to 1) `since` the start of her eat, in pose.lean: in over her first frame, held through
// the bite, out over the last; without motion held.
const ease = (fraction) => { const clamped = Math.min(1, Math.max(0, fraction)); return clamped * clamped * (3 - 2 * clamped); };
export function eat_lean(pose, since, now) {
  const beat = (now - since) / WILD_EAT_MS;
  pose.lean = pose.motion === 0 ? 1 : ease(beat) - ease(beat - 3);
}

// The pixels, at her full lean, from her mouth (by the way she faces) to her fruit on the tile `code` names: the Azkon's 19 east and 36
// west are the two straight cases. `lean` is LEAN_AZKON or LEAN_TULIKO. Sets out.x and out.y.
export function eat_vector(face, code, out, lean = LEAN_AZKON) {
  const west = face < 0;
  out.x = near_dx(code) * TILE + (west ? lean.stop_west - lean.west : lean.stop_east - lean.east);
  if (lean.level === 1 && near_dx(code) === 0) out.x = 0;
  out.y = near_dy(code) * TILE;
}
