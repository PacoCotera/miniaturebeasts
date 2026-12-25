// The strike marks' numbers (the reference's tuning.mjs STRIKE_DATA): the Data a mark pays by the tier of the place it lies in,
// tier 0 being none. The tier of a place by its ground is data/end.mjs GROUND_TIER (meadow and pond 1, rock field and wood 3, a
// cave 4); the fade is data/pieces.mjs STRIKE_FADE.
export const STRIKE_DATA = [0, 2, 3, 4, 5];
// What finding a landmark pays, once (rules/landmark-pay.mjs).
export const LANDMARK_DATA = 3;
// A found landmark is a camp for the night within this many tiles of it (rules/landmark-pay.mjs landmark_camp).
export const LANDMARK_CAMP_NEAR = 2;
