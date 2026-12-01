// Constants of step 7: the end of an expedition (the menu's End expedition, the tally, the crate sealed into the Bay, the sealed screen). Plain numbers only, so each line has a C twin.
// The numbers are the reference's (index.html section 9 and drawCargo, commit f901589).

// The screen after the end: the expedition is over and its report is on view. (The reference's phase 'sealed'.)
export const PHASE_SEALED = 3;

// What End does with the hold (the reference's sealBranch): nothing explored, an empty hold, a full Bay, a crate with a night pod in it, a crate.
export const END_NOTHING = 0;
export const END_EMPTY = 1;
export const END_FULL = 2;
export const END_NIGHT = 3;
export const END_SEAL = 4;

// What the sealed screen says it did (the report's kind).
export const REP_NONE = 0;
export const REP_WAITED = 1;     // "Nothing explored": nothing sealed, the finds stay in the hold
export const REP_SEALED = 2;     // "Sealed": a crate went into the Bay
export const REP_KEPT = 3;       // "Bay full": the finds stay in the hold, unsealed
export const REP_EMPTY = 4;      // "An empty crate": an empty walk

// The tally "Brought home": pods, finds and pages count up from 0 in their own stretch of the two seconds (milliseconds; the settle lands at TALLY_MS).
export const TALLY_N = 3;
export const TALLY_MS = 2000;
export const TALLY_FROM = [0, 600, 1200];
export const TALLY_TO = [600, 1200, 1700];

// The place tiers by ground (the reference's PLACE_TIER, CAVE_TIER): meadow and pond edge 1, rock field and wood 3, a cave 4. The sealed screen names the highest entered.
export const GROUND_TIER = [1, 1, 3, 3, 4];

// The key that goes back: opens the menu in the field, closes what is open.
export const ACT_BACK = 31;

// The ways, as the reference's dirWord says them (data/end-words.mjs WORD_WAYS by number).
export const WAY_N = 1;
export const WAY_NE = 2;
export const WAY_E = 3;
export const WAY_SE = 4;
export const WAY_S = 5;
export const WAY_SW = 6;
export const WAY_W = 7;
export const WAY_NW = 8;

// The field menu's rows (those of the rewrite so far; the reference's others are later steps').
export const ROW_END = 0;
export const ROW_CASE = 1;
export const ROW_MAX = 2;

// Events and messages (110 and up).
export const EV_ENDED = 110;          // a = the branch (END_*), b = the crate's place in the Bay, or -1
export const MSG_END_FAR = 110;       // "End it only at the start or a lit outpost: Start · north": a = the way (1 to 8, 0 none), b = the cells away on the reach view (0 in a place)
