// Constants of the day (step 2): the light the day holds, its six parts, what an act costs, the light levels the parts give a place, and the codes the day's events and messages carry.
// Plain numbers only, so each line has a C twin (#define or enum). The numbers are the reference's DAY table (greybox, the owner's to tune).

// The day's light: 600, counted in acts. Six parts, their lengths adding up to it.
export const DAY_LIGHT = 600;
export const DAY_PART_N = 6;
export const PART_DAWN = 0;
export const PART_MORNING = 1;
export const PART_MIDDAY = 2;
export const PART_AFTERNOON = 3;
export const PART_DUSK = 4;
export const PART_NIGHT = 5;
export const PART_LEN = [50, 150, 150, 150, 50, 50];
export const PART_FROM = [0, 50, 200, 350, 500, 550];   // the light spent when each part starts

// What an act costs. A step in a place, the Call and a take cost one; a step across the map costs ten (step 3).
export const COST_STEP = 1;
export const COST_CALL = 1;
export const COST_TAKE = 1;
export const COST_MAP_STEP = 10;

// The light levels a place takes from the clock (the reference's light-levels.mjs): 0 clear, 5 night, 6 dusk. The first half of the dawn is dusk's light, so the night does not jump to full day.
export const LEVEL_CLEAR = 0;
export const LEVEL_DARK2 = 2;
export const LEVEL_NIGHT = 5;
export const LEVEL_DUSK = 6;
export const DAWN_DUSK_UNTIL = 25;

// At night a Call reaches as in a fog bank: 4 tiles, where the day's is 7 (the reference's CALL_R_FOG_PLACE).
export const CALL_R_NIGHT = 4;

// The night's lamp: past three and a half tiles of the explorer the land goes dark, over a band of one tile (the reference's SIGHT_NIGHT 3, edge.mjs lampHit).
export const LAMP_R = 168;
export const LAMP_BAND = 48;

// Events the day makes (the codes are high so a step's own never meet them).
export const EV_PART = 40;          // a = the new part, b = the light spent
export const EV_DAY_TURNED = 41;    // a = the number of days passed (nights)

// What the message box says for the day: a code and the light to the next change. The words are data/words.mjs's.
export const MSG_DUSK = 40;         // a = light to the night
export const MSG_NIGHT = 41;        // a = light to the dawn
export const MSG_NEW_DAY = 42;      // a = the part the new day starts in

// The message box's notes: what a press says and what waits for the next one (the reference's FX.notes and FX.held). A note's loudness is its priority; a held note comes back for two presses.
export const NOTE_MAX = 8;
export const NOTE_PRI_PLAIN = 2;     // the Call's report, a refusal: fxMsg's default
export const NOTE_PRI_DAY = 3;       // dusk, night and the turn's lines
export const NOTE_PRI_NEW_DAY = 4;   // "Night passed. A new day"
export const NOTE_HOLD_PRESSES = 2;
export const MSG_TURN_FRUIT = 43;    // a = how many bushes bear fruit again: "Fruit is back on one bush."
export const MSG_TURN_QUIET = 44;    // "A quiet turn. Little changed."

// The day strip in the top bar: a window of 64 px on a looping strip, one pixel for each three light (the reference's DB: K = 200 / DAY_LIGHT). The strip's picture holds three loops of 200 px; the glass shows
// the middle one's light at its centre. Where the reference lays them out in its top bar at the start of a walk: the frame's corner, the glass inside it, and the world turn's "T" and number beside it.
export const STRIP_GLASS_W = 64;
export const STRIP_GLASS_H = 15;
export const STRIP_LOOP_PX = 200;
export const STRIP_FRAME_X = 320;
export const STRIP_FRAME_Y = 5;
export const STRIP_GLASS_X = 321;
export const STRIP_GLASS_Y = 8;
export const STRIP_TURN_X = 390;
