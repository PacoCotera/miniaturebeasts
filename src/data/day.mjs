// Constants of the day: the light the day holds, its six parts, what an act costs, the light levels the parts give a place, and the codes
// the day's events and messages carry. Plain numbers only, so each line has a C twin (#define or enum). The numbers are the reference's DAY
// table (greybox, the owner's to tune).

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

// What an act costs. A step in a place, the Call and a take cost one; a step across the map costs ten.
export const COST_STEP = 1;
export const COST_CALL = 1;
export const COST_TAKE = 1;
export const COST_WAIT = 1;           // "Keep still": every action moves the clock one, the Wait too
export const COST_MAP_STEP = 10;

// The light levels a place takes from the clock (the reference's light-levels.mjs): 0 clear, 5 night, 6 dusk. Dawn, morning and
// afternoon are clear too; render/light.mjs gives each its own table by the part of day.
export const LEVEL_CLEAR = 0;
export const LEVEL_NIGHT = 5;
export const LEVEL_DUSK = 6;

// At night a Call reaches as in a fog bank: 4 tiles, where the day's is 7 (the reference's CALL_R_FOG_PLACE).
export const CALL_R_NIGHT = 4;

// The night's lamp: past three and a half tiles of the explorer the land goes dark, over a band of one tile
// (the reference's SIGHT_NIGHT 3, edge.mjs lampHit).
export const LAMP_R = 168;
export const LAMP_BAND = 48;

// The message box's notes: what a press says and what waits for the next one (the reference's FX.notes and FX.held). A note's loudness is
// its priority; a held note comes back for two presses.
export const NOTE_MAX = 8;
export const NOTE_PRI_QUIET = 1;     // a wait's "Nothing is moving here": fxMsg's lowest, anything louder stands over it
export const NOTE_PRI_PLAIN = 2;    // the Call's report, a refusal: fxMsg's default
export const NOTE_PRI_DAY = 3;       // dusk, night and the turn's lines
export const NOTE_PRI_NEW_DAY = 4;   // "Night passed. A new day"
export const NOTE_HOLD_PRESSES = 2;

// The day strip in the top bar: a window of 64 px on a looping strip, one pixel for each three light (the reference's DB: K = 200 /
// DAY_LIGHT). The strip's picture holds three loops of 200 px; the glass shows the middle one's light at its centre. Where the reference
// lays them out in its top bar at the start of a walk: the frame's corner, the glass inside it, and the world turn's "T" and number beside
// it. The light's pack (baked/pack/light.pack): the tables the day's parts draw the world through (256 numbers each, in the order of the
// table below), then the veil's cover table.
export const LIGHT_TABLE_NAMES = [   // an entry's place here
  'lit_near', 'dark', 'storm', 'fog', 'dawn', 'morning', 'afternoon', 'dusk', 'night', 'crown',
];
export const LIGHT_ENTRY_VEIL_COVER = 10;
export const LIGHT_ENTRIES = 11;
// Art's signed steps of 2026-12-23 on those tables, as read: the water's five numbers (122 shallows, 112 deep, 108 deep rim, 134 and 144
// the glints) in the afternoon, at dusk and at night, and the leaf ground's number (174) in the afternoon. The water's answers out of his
// sight, set on the veil once it is made (render/light.mjs): none in the afternoon.
export const LIGHT_STEPS = {
  afternoon: [122, 122, 108, 108, 134, 134, 144, 144, 174, 178],
  dusk: [122, 108, 112, 25, 108, 249, 134, 188, 144, 218],
  night: [122, 158, 112, 249, 108, 250, 134, 151, 144, 188],
};
export const SEA_OUT_DUSK = [122, 25, 112, 250, 108, 249, 134, 108, 144, 191];
export const SEA_OUT_NIGHT = [122, 250, 112, 48, 108, 48, 134, 158, 144, 151];

// The day strip's pack (baked/pack/daystrip.pack): the frame and the overlay, then each strip, each a picture and its colours.
export const DAYSTRIP_ENTRY_FRAME = 0;
export const DAYSTRIP_ENTRY_OVERLAY = 2;
export const DAYSTRIP_ENTRY_STRIP = 4;     // strip i: picture at DAYSTRIP_ENTRY_STRIP + 2 * i, its colours after it

// The faces' pack (baked/pack/faces.pack): for each part of day its 14 px picture, then its 28 px one (each followed by its colours), then
// the Log's 48 px sketch of a met Loika, then the watch view's cuts of her (FACE_CUTS of them, in the order of the poses of
// data/watch.mjs, each a picture and its colours).
export const FACE_ENTRY_DAY = 0;           // part p: 14 px at FACE_ENTRY_DAY + 4 * p, 28 px at + 4 * p + 2
export const FACE_ENTRY_SKETCH = 24;
export const FACE_ENTRY_CUT = 26;
export const FACE_CUTS = 6;
export const FACE_ENTRIES = FACE_ENTRY_CUT + 2 * FACE_CUTS;
export const FACE_DAY_ONE = 14;
export const FACE_DAY_TWO = 28;
export const FACE_SKETCH = 48;
export const FACE_CUT = 300;

export const STRIP_GLASS_W = 64;
export const STRIP_GLASS_H = 15;
export const STRIP_LOOP_PX = 200;
// the reference rounds each part's edge from the exact light spent, so the strip is baked once for each of the three light a pixel covers
export const STRIP_LIGHT_PER_PX = 3;
export const STRIP_FRAME_X = 320;
export const STRIP_FRAME_Y = 5;
export const STRIP_GLASS_X = 321;
export const STRIP_GLASS_Y = 8;
export const STRIP_TURN_X = 390;
export const STRIP_TURN_COLOUR = 0xc6c4d8;   // the turn's number, the reference's fog
