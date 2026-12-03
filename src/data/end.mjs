// Constants of the end of an expedition (the menu's End expedition, the tally, the crate sealed into the Bay, the sealed screen). Plain numbers only, so each line has a C twin.
// The numbers are the reference's (index.html section 9 and drawCargo, commit f901589).

// The screen after the end: the expedition is over and its report is on view. (The reference's phase 'sealed'.)
export const PHASE_SEALED = 3;

// What End does with the hold (the reference's sealBranch): nothing explored, an empty hold, a full Bay, a crate with a night pod in it, a crate.
export const END_NOTHING = 0;
export const END_EMPTY = 1;
export const END_FULL = 2;
export const END_NIGHT = 3;
export const END_SEAL = 4;
// a dark Probe's End (the reference's reason 'break'): nothing is sealed, the hold is emptied, the plates are 0, the card says
// the Probe broke
export const END_BREAK = 5;

// What the sealed screen says it did (the report's kind).
export const REP_NONE = 0;
export const REP_WAITED = 1;     // "Nothing explored": nothing sealed, the finds stay in the hold
export const REP_SEALED = 2;     // "Sealed": a crate went into the Bay
export const REP_KEPT = 3;       // "Bay full": the finds stay in the hold, unsealed
export const REP_EMPTY = 4;      // "An empty crate": an empty walk
export const REP_BREAK = 5;      // "The Probe broke": a dark Probe's End; the pods lie where it broke, the supplies are lost
// the same card when nothing was explored (the reference's `waited` with `reason` 'break': the empty crate is drawn, the world's
// turn is not)
export const REP_BREAK_WAITED = 6;

// The tally "Brought home": pods, finds and pages count up from 0 in their own stretch of the two seconds (milliseconds; the settle lands at TALLY_MS).
export const TALLY_N = 3;
export const TALLY_MS = 2000;
export const TALLY_FROM = [0, 600, 1200];
export const TALLY_TO = [600, 1200, 1700];

// The place tiers by ground (the reference's PLACE_TIER, CAVE_TIER): meadow and pond edge 1, rock field and wood 3, a cave 4. The sealed screen names the highest entered.
export const GROUND_TIER = [1, 1, 3, 3, 4];

// The field menu's rows (those of the rewrite so far; the reference's others are later steps').
export const ROW_END = 0;
export const ROW_CASE = 1;
export const ROW_LOG = 2;
export const ROW_PROBE = 3;   // step 11a: the Probe, and her page (the first row, when a Loika is met in sight)
export const ROW_HER = 4;
export const ROW_MAP = 5;   // the map (rewrite-map-1): the first row of a place's menu after her page
export const ROW_NEXT = 6;   // the sealed screen's menu (rewrite-screens-menus-2): Next expedition on top, Riding and New world
export const ROW_RIDING = 7;
export const ROW_WORLD = 8;
export const MENU_ROWS_MAX = 6;   // the most rows one menu shows (the field's and the sealed screen's both have six at most)
