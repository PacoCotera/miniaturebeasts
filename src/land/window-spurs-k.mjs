// The numbers of a window's spurs (reference gen7/place.mjs lines 926-966), copied at f901589.

// The tiles a spur starts from, from the foot's lip: below it, then further down and aside (the reference's list of [dx, dy]).
export const SPUR_START_DX = Int8Array.of(0, -1, 1, 0, -2, 2, 0, -2, 2);
export const SPUR_START_DY = Int8Array.of(1, 1, 1, 2, 2, 2, 3, 3, 3);

export const SPUR_TRIES = 6;   // the routes tried and not kept before the foot is given up
export const SPUR_REACH = 3;   // a break in the foot's path of this many tiles at most still reaches the trail
