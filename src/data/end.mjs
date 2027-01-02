// Constants of the end of an expedition (the menu's End expedition, the tally, the crate sealed into the Bay, the sealed screen). Plain
// numbers only, so each line has a C twin. The numbers are the reference's (index.html section 9 and drawCargo, commit f901589).

// The screen after the end: the expedition is over and its report is on view. (The reference's phase 'sealed'.)
export const PHASE_SEALED = 3;

// What End does with the hold (the reference's sealBranch): nothing explored, an empty hold, a full Bay, a crate with a
// night pod in it, a crate.
export const END_NOTHING = 0;
export const END_EMPTY = 1;
export const END_FULL = 2;
export const END_NIGHT = 3;
export const END_SEAL = 4;
// a dark Probe's End (the reference's reason 'break'): nothing is sealed, the hold is emptied, the plates are 0,
// the card says the Probe broke
export const END_BREAK = 5;

// What the sealed screen says it did (the report's kind).
export const REP_NONE = 0;
export const REP_WAITED = 1;     // "Nothing explored": nothing sealed, the finds stay in the hold
export const REP_SEALED = 2;     // "Sealed": a crate went into the Bay
export const REP_KEPT = 3;       // "Bay full": the finds stay in the hold, unsealed
export const REP_EMPTY = 4;      // "An empty crate": an empty walk
export const REP_BREAK = 5;      // "The Probe broke": a dark Probe's End; the pods lie where it broke, the supplies are lost
// the same card when nothing was explored (the reference's `waited` with `reason` 'break': the empty crate is
// drawn, the world's turn is not)
export const REP_BREAK_WAITED = 6;

// The tally "Brought home": pods, finds and pages count up from 0 in their own stretch of the two seconds
// (milliseconds; the settle lands at TALLY_MS).
export const TALLY_N = 3;
export const TALLY_MS = 2000;
export const TALLY_FROM = [0, 600, 1200];
export const TALLY_TO = [600, 1200, 1700];

// The place tiers by ground (the reference's PLACE_TIER, CAVE_TIER): meadow and pond edge 1, rock field and wood 3, a cave 4. The
// sealed screen names the highest entered.
export const GROUND_TIER = [1, 1, 3, 3, 4];

// The field menu's rows (those of the rewrite so far; the reference's others are later steps').
export const ROW_END = 0;
export const ROW_CASE = 1;
export const ROW_LOG = 2;
export const ROW_PROBE = 3;   // the Probe, and her page (the first row, when a Loika is met in sight)
export const ROW_HER = 4;
export const ROW_MAP = 5;   // the map (rewrite-map-1): the first row of a place's menu after her page
export const ROW_NEXT = 6;   // the sealed screen's menu (rewrite-screens-menus-2): Next expedition on top, and Riding
export const ROW_RIDING = 7;
export const ROW_WAIT = 9;   // a place's menu: Wait, after End expedition (rules/keep.mjs keep_menu_wait)
export const ROW_FIND = 8;   // the menu's Find a kind, under the Probe (rules/probe.mjs find_pick); on the start screen only with 3 Data
export const ROW_STAY = 10;   // a place's menu with a partner at heel: her row, "<name> \u00b7 stay here", after her page's row
export const ROW_KIND = 11;   // not a row of the box: what the check button is on in Find a kind's list, the menu's second level
// What a menu says of its Wait row (rules/keep.mjs keep_wait_row): no row, or (0 and up) the part of day the wait runs to.
export const MENU_WAIT_NONE = -2;
export const MENU_ROWS_MAX = 9;   // the most rows one menu shows (a place's menu has nine, with Find a kind; the sealed screen's six)

// The panel under the Case when it is opened from End expedition (the reference's drawCargo, f901589 index.html 7139-7149;
// its panel is x 36, y 412, 378 x 88). Pixels of the page's 450 x 600.
export const PANEL_X = 50;            // the text column inside the panel
export const PANEL_ROOM = 350;        // the panel's room for words: lines are wrapped here (wrapText(.., 350, 2))
export const PREVIEW_Y = 424;         // the seal preview: what End will do (or where the start lies), wrapped, at most three rows
export const PREVIEW_STEP = 22;
export const PREVIEW_ROWS = 3;
export const PREVIEW_LINES = 2;       // the preview's lines that are joined into those rows (ls.slice(0, 2))
export const TALLY_TITLE_Y = 415;     // "Brought home"
export const TALLY_COUNT_Y = 432;     // a count, in the big type
export const TALLY_WORD_Y = 440;      // its word, in the normal type: lower, so the two share a baseline
export const TALLY_WORD_GAP = 8;      // between a count and its word
export const TALLY_STEP = 120;        // one count to the next
export const TALLY_BRACKETS_TAIL = 200;   // a count wears its brackets from the start of its stretch to this long after its end
export const SEAL_Y = 459;            // the walk's seal line, small beneath the counts, wrapped in the panel (at most two rows)
export const SEAL_STEP = 16;
export const SEAL_ROWS = 2;

// The sealed screen (the reference's drawSealed, index.html 7366-7400). Every line is clipped at 410 px, so nothing passes x 432.
export const SEALED_X = 22;
export const SEALED_ROOM = 410;
export const SEALED_Y = 46;           // the first line
export const SEALED_ROW = 24;         // one 2x line to the next
export const SEALED_DAYS_GAP = 4;     // under "You ended the expedition." and what the days gave
export const SEALED_HEAD_STEP = 34;   // the headline, at 3x, to the first line
export const SEALED_GAP = 10;         // under the lines of every card but a sealed one
export const SEALED_GAP_ONE = 2;      // under a sealed card that has no yield line: its one line only
export const SEALED_CRATE_X = 24;     // the Bay's three crates: x, the step between them, and their row's height with the gap under it
export const SEALED_CRATE_STEP = 140;
export const SEALED_CRATES_H = 84;
export const SEALED_STATION_STEP = 34;   // the Station's line under the Bay's, and what follows it
export const SEALED_TURN_STEP = 22;   // "Meanwhile, the world turned" to the world turn under it

// One crate of that row (the reference's crateIcon, 7029-7038), from the crate's own corner.
export const CRATE_TEXT_DX = 6;       // its number "E2", the word "empty" and the first supply count start 6 px in
export const CRATE_NAME_DY = 6;
export const CRATE_NONE_DY = 36;      // "empty" under the number, in a crate that holds nothing
export const CRATE_MAT_DY = 32;       // the supplies' row: an icon, then its count
export const CRATE_MAT_ICON = 16;     // the icon's width, which is where the count starts
export const CRATE_MAT_GAP = 6;       // after a count, before the next icon
