// The land a game is played on. The reference picks a new world's seed from this list and nowhere else (its src/data/playtest-seeds.mjs,
// commit f901589, realm revision 12): the seeds its bots walked. Every cell of every one of them is baked (tools/bake-all.mjs) into
// baked/land/<version>/seeds/<seed>/, the folder the page fetches a place from when it walks into a cell it does not hold yet.
export const SET_SEEDS = [
  1, 2, 3, 4, 6, 7, 9, 10, 11, 14, 15, 17, 19, 20, 21, 23, 24, 25, 28, 30, 31, 33, 35, 43, 44, 45, 46, 48, 49, 52, 53, 54, 58, 59, 60, 61,
  63, 64, 65, 67, 68, 69, 70, 71, 72, 73, 74, 75
];
// the reference commit and the format of the files: a change of either is a new folder, so a page of one build
// never reads the files of another
export const SET_LAND_VERSION = 'f901589-15';
export const SET_LAND_DIR = 'land/' + SET_LAND_VERSION + '/seeds/';

// The replays and unit tests read seed 1's four places from baked/ itself (parity/set-files.mjs); the page does not.
export const SET_NEW_SEED = 1;
export const SET_NEW_PLACES = ['g7-35-52', 'g7-36-52', 'g7-37-52', 'g7-35-53'];
