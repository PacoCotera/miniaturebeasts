// The numbers of a named Loika's habit that plays (the reference's logic/habits.mjs and index.html habitDue / habitTick, commit
// f901589). Plain numbers, each with a C twin.
// A habit is its code in a creature's `cr_hab` (HAB_NONE when none plays); the table below has a row for each, and the rows of calm and
// shake are empty: they are not built (docs/differences.md).

export const HAB_NONE = 0;
export const HAB_SLEEP = 1;
export const HAB_CALM = 2;
export const HAB_SHAKE = 3;
export const HAB_N = 4;

// What a habit does, by code: 1 where the rewrite plays it. Calm (a wary one comes near her) needs the creatures' visitors and ease;
// shake (after rain) needs the rain's end for a Loika: neither is here.
export const HAB_BUILT = [0, 1, 0, 0];

// The tell is a few actions before the beats: 2, a wary one (wary of a half or more) waits one more, a steady one (drive under 1) is
// slower to start by one. Doings are whole percent.
export const TELL_BASE = 2;
export const TELL_WARY_PLUS = 1;
export const TELL_WARY_AT = 50;
export const TELL_DRIVE_PLUS = 1;
export const TELL_DRIVE_UNDER = 100;
// Then four beats; after the fourth the habit has played.
export const BEATS = 4;
// A tell is seen, and the veil lifted along the line between them, within this many tiles (the larger of the two distances).
export const TELL_RANGE = 10;

// The day's record of a habit for one Loika (the reference's S.day.hab['id:sleep']).
export const DAY_NONE = 0;
export const DAY_PLAYED = 1;
export const DAY_LOST = 2;
// an old save's 'missed' (the moment passed): no rule of the rewrite sets it, a save's is carried because it stops the habit for the day as
// the reference's does
export const DAY_MISSED = 3;

// What her sleep card has learnt (the reference's S.habits[id].sleep.got), one bit each, in the order the card asks for them: her coat,
// her face, where she goes at first light.
export const GOT_COAT = 1;
export const GOT_FACE = 2;
export const GOT_PLACE = 4;
export const WANT_COAT = 0;
export const WANT_FACE = 1;
export const WANT_PLACE = 2;
export const WANT_KNOWN = 3;   // nothing left to learn

// The priority a habit's lines are said at: the tell of one seen by the veil's line outranks a find's (4), else it and the lost line
// are the Call's report's (2), a beat is the lowest (1).
export const PRI_TOLD = 4;
export const PRI_TELL = 2;
export const PRI_LOST = 2;
export const PRI_BEAT = 1;
