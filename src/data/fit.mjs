// The layout fitted to the shut sides (parity D2, docs/layout-fit.md): the numbers the reader, the level and rules/fit.mjs share. A
// set of shut sides is a four-bit number, N 1, S 2, W 4, E 8; the baker writes one fit for each of the 16 sets (grid.fits.by), and fit
// 0 is the grid's own lists.
export const FIT_SETS = 16;
export const FIT_MAX = 16;   // the grid's own fit and at most 15 distinct others (the 15 sets that shut a side)

export const FIT_N = 1;
export const FIT_S = 2;
export const FIT_W = 4;
export const FIT_E = 8;

// The Probe's range by tier (the reference's TIER, prototypes/exploration/src/logic/map-rules.mjs:7): a set-out takes
// the range of the Probe's tier.
export const TIER_RANGE = [0, 2, 4];
