// Constants of the night: feeding a named wild Loika from the hand, her pod at nightfall, taking her up, and first light. Plain numbers
// only, so each line has a C twin. The numbers are the reference's (index.html closeSleepers / wakeSleepers / offer, data/words.mjs
// DAY_TEXT and WORDS.pod, commit f901589). The checks, events and messages count from 140, so they never meet another step's.

import { CR_MAX as REALM_CR_MAX } from './save-limits.mjs';

// Loikas are told apart by the realm's id (a small whole number); a table by id has this many places. The 48 start seeds' Loikas go up
// to id 276 (parity/check-names.mjs holds it).
export const ID_MAX = 320;
// The creatures of one kind of the realm all have an id below this (the lists hold 647 to 872 of them, the largest id of the 48 seeds is
// 872), and a creature that came in from the next cell has the id VISITOR_ID_BASE + the realm id it had there. The table of what a creature
// did (state/moment.mjs) has a place for each of the realm's ids and then one for each of the visitors by the realm id it was.
export const REALM_ID_N = REALM_CR_MAX;
export const VISITOR_ID_BASE = 1000000;
export const MOMENT_ID_N = 2 * REALM_ID_N;
export const READ_MAX = 24;     // prints read in one day (the haunt's tile and the Loika), as many as the day's record keeps
export const FED_MAX = 12;      // Loikas fed in one day, in the order they were fed
// Loikas named so far, in the order they were met. A Loika is named once, so the table of the realm's ids is the most there can be: a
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
