// The strikes' numbers, each named once (the reference's STRAY and SAFE_AFTER_HIT of src/data/tuning.mjs, and the lines of advance,
// mapStrikeTick, patchTick and pickStrike of index.html f901589).
// A share is a whole-number test of a 32-bit draw: the draw is under ceil(share * 2^32), which is the reference's `draw / 2^32 < share`
// exactly.

// The stray strike, rolled one action ahead.
export const STRAY_PEAK = 429496730;         // 1 in 10 at the peak (level 3): ceil(2^32 / 10)
export const STRAY_RAIN = 214748365;         // 1 in 20 in rain (level 2): ceil(2^32 / 20)
export const SAFE_AFTER_HIT = 24;            // actions of quiet after a hit
export const STRAY_LEVEL_MIN = 2;            // the stray is rolled at this storm level or above
export const FIRST_EXP_HITS = 1;             // expedition 1 takes no more than one hit

// The warned strikes.
export const MAP_SHARE = 1288490189;         // the map's: 0.3, ceil(0.3 * 2^32)
export const PLACE_SHARE = 2147483648;       // a place's: 0.5
export const PLACE_STONE_SHARE = 2791728743; // a place's strike aims at a stone with a share of 0.65
export const PLACE_STONE_RANGE = 8;          // a stone within this many tiles (the larger of the two distances) is aimed at
export const PLACE_TRIES = 10;               // otherwise up to this many tries at an open tile
export const PLACE_TRY_SPAN = 11;            // a try draws x and y within 5 of him: a draw below 11, less 5
export const PLACE_TRY_FROM = 5;
export const PLACE_TRY_MIN = 2;              // two or more from him
export const STONE_CHARGE_PEAK = 3;          // a stone struck takes this charge at the peak, else the next
export const STONE_CHARGE_RAIN = 2;
export const STONE_LIFT_R = 1;               // the flash lifts a 3 x 3 round the stone

// Where a strike is aimed: the stray's scope.
export const SCOPE_MAP = 0;
export const SCOPE_PLACE = 1;

// the stones struck on an expedition that a save holds (the stones of the places he has been in, each once)
export const STRUCK_SAVE_MAX = 256;
export const PS_SAVE_MAX = 64;          // places that may hold a warned strike in a save (one each, by realm cell)
export const HIT_NEVER = -99;               // hitAt before any hit (the reference's `hitAt: -99` at set-out)
export const PLATE_NONE = -1;                // no plate lost yet on this expedition
export const PLATE_BLINK_MS = 700;           // the lost plate's fill blinks this long (the reference's :6123)
export const HIT_LOCK_MS = 250;              // input waits this long after a hit (:1859)
