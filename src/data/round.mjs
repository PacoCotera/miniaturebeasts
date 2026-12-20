// The Untuva's round: from fruit bush to fruit bush, one stop in each of the morning, midday and afternoon (rules/round.mjs). Plain numbers
// only, so each line has a C twin (#define or enum).

// The day's record of her round is a byte of the creature's id (night.calmed, cleared each day): a bit for each stop she has made,
// and what she is doing now.
export const ROUND_MORNING = 1;     // she has made her morning stop
export const ROUND_MIDDAY = 2;
export const ROUND_AFTERNOON = 4;
export const ROUND_NAPPING = 32;    // she lies in the nap that ends her round (he sees her wake: her pod)
export const ROUND_EATING = 64;     // she stands eating at a stop of her round
export const ROUND_OVER = 128;      // her round is over for today: a fruit he put down was her meal and her nap

export const ROUND_EAT_T = 4;       // actions she stands eating at a bush
export const ROUND_SET_MIN = 5;     // she sets out this much light into the part, plus a draw below ROUND_SET_SPAN
export const ROUND_SET_SPAN = 36;
export const ROUND_PACE_EVERY = 2;  // she walks one tile every second action
