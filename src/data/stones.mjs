// The stones' numbers: what the reference's tuning.mjs says of the warm choice, and the sizes of the baked record of every place's
// stones (tools/bake-stones.mjs, state/stones.mjs).

// The warm choice at a set-out: between WARM_MIN and WARM_MAX stones in all, the order of the candidates leaning WARM_NEAR of a draw toward
// the cells near the start. WARM_NEAR is a quarter, so in whole numbers the order key is the 32-bit draw plus the cell distance times 2^30
// (WARM_NEAR_SHIFT): the reference's draw / 2^32 + 0.25 * distance, times 2^32, both sides exact.
export const WARM_MIN = 4;
export const WARM_MAX = 6;
export const WARM_NEAR_SHIFT = 30;
// Of those, this many lie in the nearest fresh place a walk from the flag reaches (the owner's second hour: following the Probe's hint
// brings Energy a trip); the rest fall by the draw as before.
export const WARM_NEAREST = 3;
// What a warm stone gives when drawn (a storm charge gives its own, at least TURN_STONE_MIN in data/turn.mjs, which is more).
export const WARM_PULL = 2;

// The record of the stones of one seed's land (the largest Meadows holds 1202 stones over all fits of its places, the largest Cliffs 1515;
// 16 sets of shut sides is the most a place has fits for). STONES_MAX is a ceiling the reader holds a file to, not the file's format:
// the writer and the reader take the tables' length from the file.
export const STONES_FIT_SETS = 16;
export const STONES_MAX = 1536;

// The ground kinds fruit is pressed on as a stone (the reference's T.CWALL and T.FACE; the trunk, T_TRUNK in data/walk.mjs, is the tree).
export const T_CWALL = 11;
export const T_FACE = 15;
