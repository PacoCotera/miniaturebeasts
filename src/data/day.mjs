// Constants of the day: the light the day holds, its six parts, what an act costs, the light levels the parts give a place, and the codes
// the day's events and messages carry. Plain numbers only, so each line has a C twin (#define or enum). The numbers are the reference's DAY
// table (greybox, the owner's to tune).

// The day's light: 1800, counted in acts. Six parts, their lengths adding up to it. BED_LIGHT is the last light of the dusk a late one beds
// down in. These lengths are read here and nowhere else: a replay recorded on the day of 600 plays on its own lengths (day_lengths_set).
export let DAY_LIGHT = 1800;
export const DAY_PART_N = 6;
export const PART_DAWN = 0;
export const PART_MORNING = 1;
export const PART_MIDDAY = 2;
export const PART_AFTERNOON = 3;
export const PART_DUSK = 4;
export const PART_NIGHT = 5;
export const PART_LEN = [150, 450, 450, 450, 150, 150];
export const PART_FROM = [0, 150, 600, 1050, 1500, 1650];   // the light spent when each part starts
export let BED_LIGHT = 60;

// Sets the day's lengths (only parity/start.mjs calls it: a replay is played on the day it was recorded with, and the unit tests that
// state the day in force put it back).
export function day_lengths_set(light, len, from, bed) {
  DAY_LIGHT = light;
  BED_LIGHT = bed;
  for (let i = 0; i < DAY_PART_N; i++) {
    PART_LEN[i] = len[i];
    PART_FROM[i] = from[i];
  }
}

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

// The day strip in the top bar: a window of 64 px on a looping strip, one pixel for each nine light (the reference's DB: K = 200 /
// DAY_LIGHT). The strip's picture holds three loops of 200 px; the glass shows the middle one's light at its centre. Where the reference
// lays them out in its top bar at the start of a walk: the frame's corner, the glass inside it, and the world turn's "T" and number beside
// it. The light's pack (baked/pack/light.pack): the tables the day's parts draw the world through (256 numbers each, in the order of the
// table below), then the veil's cover table.
export const LIGHT_TABLE_NAMES = [   // an entry's place here
  'lit_near', 'dark', 'storm', 'fog', 'dawn', 'morning', 'afternoon', 'dusk', 'night', 'crown',
];
export const LIGHT_ENTRY_VEIL_COVER = 10;
export const LIGHT_ENTRIES = 11;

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
// the reference rounds each part's edge from the exact light spent, so the strip is baked once for each third of a pixel (three light)
export const STRIP_LIGHT_PER_PX = 9;
export const STRIP_VARIANTS = 3;
export const STRIP_LIGHT_PER_VARIANT = 3;
export const STRIP_FRAME_X = 320;
export const STRIP_FRAME_Y = 5;
export const STRIP_GLASS_X = 321;
export const STRIP_GLASS_Y = 8;
export const STRIP_TURN_X = 390;
export const STRIP_TURN_COLOUR = 0xc6c4d8;   // the turn's number, the reference's fog

// The numbers parity/bake-art.mjs gave the pawn's colours that the page's palette lacks (the free numbers, from the top). The reference
// sends every colour of a prop's file to its nearest colour of the page's own palette and that one through the tile set's dark table; these
// six numbers are not the page's, so their nearest is looked for among the others. Number 198 is kept out of it as well: it holds the
// half-way orange of his suit (SUIT_HALF), which no colour's nearest may be.
export const PAWN_ADDED = [198, 228, 251, 252, 253, 254, 255];
export function is_added(colour) {
  for (let i = 0; i < PAWN_ADDED.length; i++) if (PAWN_ADDED[i] === colour) return 1;
  return 0;
}
// His suit's half-way colour, cc5413: the middle of f2671b and its dusk colour a6420c, which the page's palette lacked.
export const SUIT_HALF = 198;
