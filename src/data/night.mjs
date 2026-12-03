// Constants of the night: feeding a named wild Loika from the hand, her pod at nightfall, taking her up, and first light. Plain numbers
// only, so each line has a C twin. The numbers are the reference's (index.html closeSleepers / wakeSleepers / offer, data/words.mjs
// DAY_TEXT and WORDS.pod, commit f901589). The checks, events and messages count from 140, so they never meet another step's.

// Loikas are told apart by the realm's id (a small whole number); a table by id has this many places. The 48 start seeds' Loikas go up to
// id 276 (parity/check-names.mjs holds it).
export const ID_MAX = 320;
export const READ_MAX = 24;     // prints read in one day (the haunt's tile and the Loika), as many as the day's record keeps
export const FED_MAX = 12;      // Loikas fed in one day, in the order they were fed
export const MET_MAX = 16;      // Loikas named so far, in the order they were met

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
