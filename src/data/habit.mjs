// The numbers of a named Loika's habit that plays (the reference's logic/habits.mjs and index.html habitDue / habitTick, commit
// f901589). Plain numbers, each with a C twin.
// A habit is its code in a creature's `cr_hab` (HAB_NONE when none plays); the tables of the habits' words and samples have a row for each.

import { ITEM_TUFT, ITEM_WHISKER, ITEM_CLAW, ITEM_FEATHER, ITEM_SCALE, ITEM_COAT } from './hold.mjs';
import { ITEM_FLEECE } from './nap.mjs';
import { SP_UNTUVA, SP_TUIKIS, SP_PEPLOS, SP_RUPAR, SP_WICKLE, SP_TULIKO, SP_AZKON } from './species.mjs';

export const HAB_NONE = 0;
export const HAB_SLEEP = 1;
export const HAB_CALM = 2;
export const HAB_SHAKE = 3;
export const HAB_N = 4;
// A habit's code is the kind's own: an Untuva's 1 is her trundling to fruit and her 2 is kept for her nap; a Peplos's 1 is her finding dew;
// a Rupar's 1 is her slats to the sun.
// Every table of a habit's words, sample or Log row is by habit ROW: a Loika's rows are her codes (0 to 3); the Untuva's
// two, the Tuikis's, the Peplos's and the Rupar's one are rows of their own after them.
export const HAB_TRUNDLE = 1;
export const HAB_NAP = 2;
export const HAB_DEW = 1;
export const HAB_SUN = 1;
export const HAB_BOUNCE = 2;     // a Peplos's second habit: she bounces about (her code 2, her row ROW_BOUNCE)
export const ROW_TRUNDLE = 4;
export const ROW_NAP = 5;
export const HAB_GLOW = 1;       // a Tuikis's first habit: her tail tip lights gold (her code 1, her row ROW_GLOW)
export const HAB_DIG = 2;        // her second: she digs in among the stones (her code 2, her row ROW_DIG)
export const ROW_GLOW = 6;
export const ROW_DEW = 7;        // a Peplos's first habit: she finds dew (her code 1)
export const ROW_SUN = 8;        // a Rupar's first habit: her slats to the sun (her code 1)
export const ROW_BOUNCE = 9;     // a Peplos's second habit
export const HAB_GAZE = 1;       // a Wickle's one habit: she gazes straight up at dusk (her code 1, her row ROW_GAZE)
export const ROW_GAZE = 10;
export const ROW_DIG = 11;       // a Tuikis's second habit
export const HAB_BANK = 2;       // a Rupar's second habit: she digs up a bank (her code 2, her row ROW_BANK)
export const ROW_BANK = 12;
export const HAB_SWAY = 2;        // a Wickle's second habit: she sways with the stems (her code 2, her row ROW_SWAY)
export const ROW_SWAY = 13;      // a Wickle's second habit
export const HAB_AIR = 1;        // a Tuliko's one habit: she airs her scales after rain (her code 1, her row ROW_AIR)
export const ROW_AIR = 14;
export const HAB_HOP = 2;        // a Tuliko's second habit: she hops down a slope (her code 2, her row ROW_HOP)
export const ROW_HOP = 15;
export const HAB_PLANT = 1;      // an Azkon's first habit: she stands firm where she is planted (her code 1, her row ROW_PLANT)
export const ROW_PLANT = 16;
export const HAB_LUMBER = 2;     // her second: she lumbers to the next fruit (her code 2, her row ROW_LUMBER)
export const ROW_LUMBER = 17;
export const HAB_ROW_N = 18;
export const HAB_ROW_UNTUVA = [HAB_NONE, ROW_TRUNDLE, ROW_NAP, HAB_NONE];
export const HAB_ROW_TUIKIS = [HAB_NONE, ROW_GLOW, ROW_DIG, HAB_NONE];
const HAB_ROW_PEPLOS = [HAB_NONE, ROW_DEW, ROW_BOUNCE, HAB_NONE];
const HAB_ROW_RUPAR = [HAB_NONE, ROW_SUN, ROW_BANK, HAB_NONE];
const HAB_ROW_WICKLE = [HAB_NONE, ROW_GAZE, ROW_SWAY, HAB_NONE];
const HAB_ROW_TULIKO = [HAB_NONE, ROW_AIR, ROW_HOP, HAB_NONE];
const HAB_ROW_AZKON = [HAB_NONE, ROW_PLANT, ROW_LUMBER, HAB_NONE];
// The habit rows of each kind that has its own (the others' are their codes).
const HAB_ROWS_OF = {
  [SP_UNTUVA]: HAB_ROW_UNTUVA, [SP_TUIKIS]: HAB_ROW_TUIKIS, [SP_PEPLOS]: HAB_ROW_PEPLOS, [SP_RUPAR]: HAB_ROW_RUPAR,
  [SP_WICKLE]: HAB_ROW_WICKLE, [SP_TULIKO]: HAB_ROW_TULIKO, [SP_AZKON]: HAB_ROW_AZKON,
};
// The row of habit code `hab` of a creature of kind `sp`.
export const habit_row = (sp, hab) => (sp in HAB_ROWS_OF ? HAB_ROWS_OF[sp][hab] : hab);
// Does this kind play a habit of its own that he notes (the Untuva's trundle, the Tuikis's glow, the Peplos's dew, the Rupar's slats, the
// Wickle's gaze, the Tuikis's dig, the Tuliko's airing)? A Loika's habits are her routine's.
export const habit_kind = (sp) => (sp in HAB_ROWS_OF ? 1 : 0);
// By habit row: the habit shows where she goes to a far note at dusk too (clear air), not only by day. The glow does: her light is
// seen from far when the day's is not, and the gaze, which is at dusk (rules/note.mjs note_place_seen).
export const HAB_PLACE_AT_DUSK = [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0];
// An Untuva's trundle for each stop of her round (0 morning, 1 midday, 2 afternoon) is a bit of her day's record (night.sleep).
export const TRUNDLE_STOP_BIT = [1, 2, 4];
// A Tuikis's glow is once a day: its bit of her day's record (night.sleep); her dig has the next.
export const GLOW_DAY_BIT = 1;
export const DIG_DAY_BIT = 2;
// An Azkon's lumbering tell for her first stop of the day says "a bush", not "the next bush": the tell note's row carries this bit.
export const TELL_FIRST_STOP = 32;
// The tell's note says what is still to learn in its first three bits and who told above them (her id + 1), for the words' first name.
export const TELL_WHO_SHIFT = 3;
// A beat's row carries this when his next press takes her up from where he stands (her nap's fourth beat, rules/nap.mjs nap_takes_her).
export const BEAT_TAKES_HER = 64;
// An Azkon's standing firm is once a day: its bit of her day's record (night.sleep) is set when it begins; her lumbering has the next.
export const PLANT_DAY_BIT = 1;
export const LUMBER_DAY_BIT = 2;
// A Peplos's dew is one bit of the same record, set when it begins; her bounce is the next.
export const DEW_BIT = 1;
export const BOUNCE_BIT = 2;
// A Wickle's gaze is once a day: its bit of her day's record (night.sleep) is set when it begins; the next says he walked, left her
// sight or stirred her while it played, which takes her pod from her (rules/habit.mjs gaze_tick).
export const GAZE_DAY_BIT = 1;
export const GAZE_BROKEN_BIT = 2;
// Her gaze picture (art.creature_wickle_gaze) by beat: the first beat stands, then her face tips up.
export const GAZE_FRAME = [-1, 0, 1, 2];
export const GAZE_NEAR = 5;   // the tiles within which he must stay to bond her
// What the action says of her, as bits (rules/creatures.mjs says them to rules/glow.mjs): she is idle, the part of day is dusk, she is
// named, and today's glow has begun.
export const GLOW_IDLE = 1;
export const GLOW_DUSK = 2;
export const GLOW_NAMED = 4;
export const GLOW_DONE = 8;
// And for her dig: the part of day is midday or the afternoon, and today's dig has begun.
export const DIG_PART = 16;
export const DIG_DONE = 32;

// The ready bits of a Tuikis for rules/glow.mjs, from the part of day (RT_*: the glow's dusk and the dig's midday and afternoon).
const GLOW_PART = [0, 0, DIG_PART, DIG_PART, GLOW_DUSK, GLOW_DUSK, 0];
// What is so of her for her habits of her own: idle, the part of day, today's glow and dig begun (her day's record `day`), named.
export const glow_ready = (idle, rt, day, named) => (idle ? GLOW_IDLE : 0) | GLOW_PART[rt] | ((day & GLOW_DAY_BIT) !== 0 ? GLOW_DONE : 0)
  | ((day & DIG_DAY_BIT) !== 0 ? DIG_DONE : 0) | (named ? GLOW_NAMED : 0);

// The tell is a few actions before the beats: 2, a wary one (wary of a half or more) waits one more, a steady one (drive under 1) is
// slower to start by one. Doings are whole percent.
export const TELL_BASE = 2;
export const TELL_WARY_PLUS = 1;
export const TELL_WARY_AT = 50;
export const TELL_DRIVE_PLUS = 1;
export const TELL_DRIVE_UNDER = 100;
// Then four beats; after the fourth the habit has played.
export const BEATS = 4;
// A Rupar's bank habit: her three digs are its first three beats, counted from 0; the way opens at the third, the fourth is her step up.
export const BANK_WAY_BEAT = 2;
// The beat she turns on: the sleep habit's small circle turns her round on the first, the shake turns her to the water on the third.
export const SLEEP_TURN_BEAT = 0;
export const SHAKE_TURN_BEAT = 2;
// The calm habit's beats: she turns to the wary one on the first beat, and on the last beat it comes a step closer when it stands
// more than CALM_COME_APART tiles from her; the beats are counted from 0.
export const CALM_TURN_BEAT = 0;
export const CALM_COME_BEAT = 3;
export const CALM_COME_APART = 1;
// A tell is seen, and the veil lifted along the line between them, within this many tiles (the larger of the two distances).
export const TELL_RANGE = 10;

// The day's record of a habit for one Loika (the reference's S.day.hab['id:sleep']).
export const DAY_NONE = 0;
export const DAY_PLAYED = 1;
export const DAY_LOST = 2;
// an old save's 'missed' (the moment passed): no rule of the rewrite sets it, a save's is carried because it stops the habit for
// the day as the reference's does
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
// What a sleeper's note leaves besides the GOT_* bits it gives: one more bit of the same mask (rules/note.mjs note_sleeper).
export const NOTE_KEEPSAKE = 8;

// The priority a habit's lines are said at: the tell of one seen by the veil's line outranks a find's (4), else it and the lost line
// are the Call's report's (2), a beat is the lowest (1).
export const PRI_TOLD = 4;
export const PRI_TELL = 2;
export const PRI_LOST = 2;
export const PRI_BEAT = 1;

// Noting a habit (the reference's habits.mjs rangeOf, givesAt, sleeperGives, SAMPLE and index.html noteHabit :2290). A note is made at one
// of three ranges: far is more than 5 tiles, mid 3 to 5, near 2 or closer.
export const RANGE_FAR = 0;
export const RANGE_MID = 1;
export const RANGE_NEAR = 2;
export const RANGE_N = 3;
export const RANGE_FAR_OVER = 5;
export const RANGE_MID_FROM = 3;

// A creature's record of one habit is a byte of `night.hab_rec[id * HAB_N + habit]` (habit 0, HAB_NONE, is the plain sight): the GOT_*
// bits above (what her notes gave), then these two. REC_NOTED: a range was noted (the reference's `ranges` not empty: the first note's
// Data, her page's block). REC_KEPT: the keepsake of the habit was given (its id is made again from the seed, her id and the habit).
export const REC_NOTED = 8;
export const REC_KEPT = 16;
// Sharpened with Data (rules/sharpen.mjs): her coat's (or face's) square of the habit was filled for 1 Data, not by watching. The square
// counts as filled; it shows in the Data blue until a note of its own gives it (the GOT_* bit), then it is the watched one's.
export const REC_SHARP_COAT = 32;
export const REC_SHARP_FACE = 64;

// The day's notes of one creature (a byte of `night.noted[id]`, the reference's day keys sn:, st: and sight:): the bit of a
// range noted of a sleeper (NOTED_SLEEPER + range), of a plain sight (NOTED_STILL + range), and the sighting paid its Data.
// Cleared with the day's sleep record.
export const NOTED_SLEEPER = 0;
export const NOTED_STILL = 3;
export const NOTED_SIGHT = 6;

// The parts of a note's line packed in one number (MSG_HAB_NOTE's b), by the bit each starts at: what she does (HAB_*, 2 bits), asleep
// at her bed (1), the range (RANGE_*, 2), what it gave (GOT_*, 3), the first note of the habit (1), the day's first sighting (1), she
// is stirring (1), no room for it (1), made (1) and, last, the keepsake's item (ITEM_*, 3: 0 none).
export const NOTE_B_HAB = 0;
export const NOTE_B_ASLEEP = 2;
export const NOTE_B_RANGE = 3;
export const NOTE_B_GIVES = 5;
export const NOTE_B_FIRST = 8;
export const NOTE_B_SIGHTING = 9;
export const NOTE_B_STIRRED = 10;
export const NOTE_B_ITEM = 15;
export const NOTE_B_NO_ROOM = 13;
export const NOTE_B_MADE = 14;   // always set: a note was made (every other part can be 0)

// What a habit leaves when she is watched from near, by habit code (the reference's SAMPLE): the keepsake's item, 0 for none. A plain sight
// gives the first of these she has not yet given; the shake habit gives none, nor does the Tuliko's hop (the keepsake field is full:
// her airing's shed scale is its claw).
export const HAB_SAMPLE = [
  0, ITEM_CLAW, ITEM_WHISKER, 0, ITEM_WHISKER, ITEM_TUFT, ITEM_TUFT, ITEM_FEATHER, 0, ITEM_FEATHER, ITEM_TUFT, ITEM_CLAW, ITEM_CLAW,
  ITEM_TUFT, ITEM_CLAW, 0, ITEM_TUFT, 0,
];
// The same as the row of the noun tables (data/hold.mjs item_noun): the word of the keepsake of each habit row.
export const HAB_NOUN = [
  0, ITEM_CLAW, ITEM_WHISKER, 0, ITEM_WHISKER, ITEM_FLEECE, ITEM_TUFT, ITEM_FEATHER, 0, ITEM_FEATHER, ITEM_TUFT, ITEM_SCALE, ITEM_CLAW,
  ITEM_TUFT, ITEM_SCALE, 0, ITEM_COAT, 0,
];
// The row of the noun tables (WORD_LOG_ITEM, WORD_HER_SAMPLE, WORD_NOTE_SAMPLE) of keepsake `item` of a creature of kind `sp`: a Tuikis's
// claw-coded keepsake is her shed scale, and a Tuliko's too; an Untuva's tuft is a tuft of her fleece, an Azkon's a tuft of her coat.
export const item_noun = (sp, item) => ((sp === SP_TUIKIS || sp === SP_TULIKO) && item === ITEM_CLAW ? ITEM_SCALE
  : sp === SP_UNTUVA && item === ITEM_TUFT ? ITEM_FLEECE : sp === SP_AZKON && item === ITEM_TUFT ? ITEM_COAT : item);
// The keepsake of the habit code `hab` of a creature of kind `sp`.
export const habit_sample = (sp, hab) => HAB_SAMPLE[habit_row(sp, hab)];

// The calm window (the reference's logic/habits.mjs calmWindow and index.html habitWorld, habitVisit, edgeVisitor): a wary creature
// is drawn toward a named Loika's haunt for CALM_SPAN light, in a part of the day she is not at her bed. The window opens
// CALM_OPENS light into the part and shuts CALM_SHUTS before its end; a part shorter than CALM_PART_MIN holds none. The drawn one
// has CALM_ARRIVE light more to come.
export const CALM_OPENS = 2;
export const CALM_SHUTS = 12;
export const CALM_SPAN = 12;
export const CALM_ARRIVE = 10;
export const CALM_PART_MIN = 14;
// The drawn one walks to within CALM_STAY tiles of her and stays; within CALM_CAME it has come (the day's record says so).
export const CALM_STAY = 2;
export const CALM_CAME = 4;
export const CALM_FAR = 99;   // farther than any two tiles of a place are apart: the search for the nearest wary one starts here

// What the day's record says of one Loika's calm window (a byte of `night.calm_win[id]`, the reference's day keys cw: and cwc:): CW_* is
// how the window went, CW_CAME is set once the drawn one came within CALM_CAME tiles of her.
export const CW_NONE = 0;     // no draw made yet
export const CW_DRAWN = 1;    // a creature was drawn to her
export const CW_BUSY = 2;     // there is a wary one in the place, but it was hiding, heard or in a habit of its own
export const CW_ALONE = 3;    // no wary one in the place and none to come in from the next cell
export const CW_OFF = 4;      // the drawn one's walk ended before its time: she bolted
export const CW_STATE = 7;
export const CW_CAME = 8;
