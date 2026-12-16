// Her prints at a haunt she has left (the reference's leftHaunts, printFree, printMark and readPrints, index.html f901589):
// the numbers of the rule, plain.
import { CR_MAX, SLOT_N, RT_DAWN, RT_MORNING, RT_MIDDAY, RT_AFTERNOON, RT_DUSK, RT_NIGHT } from './creatures.mjs';

// The routine part each part of the clock's day keeps her haunts by (the dusk's last light is a routine part of its own, which the prints
// do not tell apart from the dusk).
export const PRINT_RT = [RT_DAWN, RT_MORNING, RT_MIDDAY, RT_AFTERNOON, RT_DUSK, RT_NIGHT];

// A creature keeps four haunts and leaves each in at most one print: the most a place can show.
export const PRINT_MAX = CR_MAX * SLOT_N;

// How old a print is drawn: fresh, older, faint (the picture's number in the pieces pack's three prints).
export const PRINT_AGE_FRESH = 0;
export const PRINT_AGE_OLDER = 1;
export const PRINT_AGE_FAINT = 2;

export const PRINT_MARK_RING = 4;  // the tile a print is drawn on is looked for this many rings round her stand tile
export const PRINT_NEAR = 1;        // the explorer reads a print from this many tiles
export const PRINT_STAY = 2;        // while she is further than this from its stand tile

// What a print's message says of where she went, by the haunt's kind as her page names it (data/diet.mjs HINT_*: reed to outcrop, her bed),
// else a haunt the words have no name for.
export const PRINT_WENT_NONE = 0;
export const PRINT_WENT_ANY = 7;

// A print's message carries, in its second number, the part she was there (3 bits), whether the print is yesterday's (1), whether she
// bolted (1), where she went (3 bits, PRINT_WENT_*), the part she left at (3 bits) and whether the read was new (1).
export const PRINT_SAY_YDAY = 3;
export const PRINT_SAY_BOLTED = 4;
export const PRINT_SAY_WENT = 5;
export const PRINT_SAY_LEFT = 8;
export const PRINT_SAY_FRESH = 11;   // the read was new (her page has it now), not a print read before
export const PRINT_SAY_PART_MASK = 7;

// The morning find (rules/prints.mjs camp_find_dawn): the night's prints lie within this many tiles of the camp (greybox). A wild one
// leaves at most two: her way to the night haunt and her way from it. The night's print says so in its number's last bit, for its words.
export const CAMP_RING = 6;
export const CAMP_MAX = CR_MAX;   // the most prints a find holds: one for each creature a place holds, the rest are left out
export const PRINT_SAY_CAMP = 12;
