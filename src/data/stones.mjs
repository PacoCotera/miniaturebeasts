// The stones' numbers: what the reference's tuning.mjs says of the warm choice, and the sizes of the baked record of every place's
// stones (tools/bake-stones.mjs, state/stones.mjs).

// The warm choice at a set-out: between WARM_MIN and WARM_MAX stones in all, the order of the candidates leaning WARM_NEAR of a draw toward
// the cells near the start. WARM_NEAR is a quarter, so in whole numbers the order key is the 32-bit draw plus the cell distance times 2^30
// (WARM_NEAR_SHIFT): the reference's draw / 2^32 + 0.25 * distance, times 2^32, both sides exact.
export const WARM_MIN = 6;
export const WARM_MAX = 8;
export const WARM_NEAR_SHIFT = 30;

// The record of the stones of one seed's places (the largest of the 48 seeds holds 1202 stones over all fits of its places; 16 sets of shut
// sides is the most a place has fits for).
export const STONES_FIT_SETS = 16;
export const STONES_MAX = 1280;
export const STONES_FORMAT = 1;

// The ground kinds fruit is pressed on as a stone (the reference's T.CWALL and T.FACE; the trunk, T_TRUNK in data/walk.mjs, is the tree).
export const T_CWALL = 11;
export const T_FACE = 15;
