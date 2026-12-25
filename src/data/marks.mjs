// The strike marks' numbers (the reference's tuning.mjs STRIKE_DATA): the Data a mark pays by the tier of the place it lies in,
// tier 0 being none. The tier of a place by its ground is data/end.mjs GROUND_TIER (meadow and pond 1, rock field and wood 3, a
// cave 4); the fade is data/pieces.mjs STRIKE_FADE.
export const STRIKE_DATA = [0, 2, 3, 4, 5];
// What finding a landmark pays, once (rules/signs-marks.mjs).
export const LANDMARK_DATA = 3;
// A found landmark is a camp for the night within this many tiles of it (rules/signs-marks.mjs landmark_camp).
export const LANDMARK_CAMP_NEAR = 2;
// The landmark kinds that keep a gift (land/landmarks-k.mjs LM_SPLIT and LM_REEDPOOL; the map file stores a kind plus one), and how near
// the Split Stone's own stone lies to its tile (rules/landmark-gifts.mjs).
export const LANDMARK_HOLLOW = 0;
export const LANDMARK_WINDSTEP = 1;
export const LANDMARK_SPLIT = 2;
export const LANDMARK_REEDPOOL = 3;
export const LANDMARK_STONE_NEAR = 3;
// The Hollow Tree's own bush lies within this many tiles of its tile (rules/turn-storm.mjs gift_hollow).
export const LANDMARK_BUSH_NEAR = 3;
