// The Hills' heather: drifts of clumps on the open turf, made from the land's seed when a place loads (store/heather.mjs), never stored.
// The number is the share of open turf the drifts are tried for (they draw about 29 percent of it). A drift is 6 to 30 clumps of a lattice
// (10 px across, 6 down, odd rows 5 px over, 2 px of jitter: the art desk's signed spacing). The hash is data/hash-pos.mjs's; the tags are
// the maker's own, as the land maker numbered them.
export const HEATHER_COVER = 0.38;
export const HEATHER_COL_PX = 10;
export const HEATHER_ROW_PX = 6;
export const HEATHER_DRIFT_MIN = 6;
export const HEATHER_DRIFT_MAX = 30;
export const HEATHER_TAG = { DRIFT: 1070, KIND: 1071, ACROSS: 1072, DOWN: 1073, DRIFT_ACROSS: 1074, DRIFT_DOWN: 1075, RADIUS: 1076,
  EDGE: 1077 };
// The six signed pictures (a clump and its mirror, three shapes) as sprites of the tile set, in the order the kind is drawn from, and the
// place of each word of them in the alphabet (the land maker sorts the decals of a place by position, then by that place).
export const HEATHER_SPRITES = [66, 67, 192, 193, 194, 195];
export const HEATHER_RANK = [0, 5, 1, 2, 3, 4];
