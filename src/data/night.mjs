// Constants of the night: feeding a named wild Loika from the hand, her pod at nightfall, taking her up, and first light. Plain numbers
// only, so each line has a C twin. The numbers are the reference's (index.html closeSleepers / wakeSleepers / offer, data/words.mjs
// DAY_TEXT and WORDS.pod, commit f901589). The checks, events and messages count from 140, so they never meet another step's.

import { CR_MAX as REALM_CR_MAX } from './save-limits.mjs';

// Creatures are told apart by the realm's id (a small whole number, from 1 to the size of the realm's list). Ids run from 1, so a table
// by id has one place more than the list holds.
export const REALM_ID_N = REALM_CR_MAX + 1;
// A table by id has a place for every creature the realm's list can hold (the 48 start seeds' largest id is 926). A creature that came in
// from the next cell has the id VISITOR_ID_BASE + the realm id it had there: outside every table by id.
export const ID_MAX = REALM_ID_N;
// The table of what a creature did (state/moment.mjs) has a place for each of the realm's ids, then one for each visitor by its realm id.
export const VISITOR_ID_BASE = 1000000;
export const MOMENT_ID_N = 2 * REALM_ID_N;
// The save keeps those acts two bits an id (the act bits are 1 and 2), four ids to a byte.
export const MOMENT_ACTS_BYTES = (MOMENT_ID_N + 3) >> 2;
export const READ_MAX = 24;     // prints read in one day (the haunt's tile and the Loika), as many as the day's record keeps
export const FED_MAX = 12;      // Loikas fed in one day, in the order they were fed
// Creatures named so far, in the order they were met. A creature is named once, so the table of the realm's ids is the most there can be: a
// save never names more than it has room for (the reference keeps no limit; the pack's saves name up to 49).
export const MET_MAX = ID_MAX;

// A named Loika is one in the walk view's window round the explorer (the reference's awayFrom: 6 tiles across, 7 up and down) and in sight:
// by day all of the window, at night the lamp's 3 tiles and a half.
export const WINDOW_X = 6;
export const WINDOW_Y = 7;
export const SIGHT_NIGHT_SQ = 12;   // hypot <= 3.5 in whole numbers: dx * dx + dy * dy <= 12 (the squares of 3.5 are 12.25)

// A Loika that takes fruit stands eating for this many actions before her routine goes on.
export const EAT_ACTIONS = 2;

// How a pod came (data/hold.mjs holds HOW_GROUND and HOW_SLAB): her night pod carries her id and the tile of her bed.
export const HOW_NIGHT = 2;
export const NO_LOIKA = -1;
// What he did with a named one, kept for good (night.earned, save format 64): bits.
export const EARNED_FED = 1;       // she ate from his hand (rules/feed.mjs feed_give)
export const EARNED_SETTLED = 2;   // she settled or took to him while he kept still (calm habit played; a bonding kind's settle)
export const EARNED_FOLLOWED = 4;  // he followed her to her pod and took it up (rules/pods.mjs pods_to_case)
// A pod row's night above this is a nap's: the actions the sleeper has left, plus this (a night's number is a day count, far below it).
export const NAP_ASLEEP = 200;
