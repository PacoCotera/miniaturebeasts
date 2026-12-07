// The Loika's idle beats (the reference's wild-tuning.mjs BEAT_* and PLANT_DECAL, index.html f901589 :3425-3519): a named Loika at ease at
// her haunt grooms, sniffs, grazes or looks up, now and then, by the page's clock. Picture and line only; nothing here is a rule of the
// world.

// The kinds of a beat (the reference's 'groom', 'sniff', 'graze', 'look'); the order of the first three is the order the pick draws over.
export const BEAT_GROOM = 0;
export const BEAT_SNIFF = 1;
export const BEAT_GRAZE = 2;
export const BEAT_LOOK = 3;
export const BEAT_AT_PLANT = 3;   // the kinds below this one are done at a plant; a look is not

// A beat's line is the message's second number: the kind in the low two bits, the plant's class above them.
export const BEAT_SAY_KIND_MASK = 3;
export const BEAT_SAY_PLANT_SHIFT = 2;

// Her act at a plant has three phases by the clock: she goes to it, holds, and goes back. A look has no walk: only the hold.
export const BEAT_PH_NONE = 0;
export const BEAT_PH_GO = 1;
export const BEAT_PH_HOLD = 2;
export const BEAT_PH_BACK = 3;

// The hold lasts BEAT_HOLD_MS and BEAT_HOLD_ACTS of his actions (BEAT_HOLD_CAP_MS whatever he did); she rests BEAT_REST actions (and up to
// BEAT_REST_SPAN - 1 more) before the next; her plant is within BEAT_NEAR tiles and she goes to it one tile every BEAT_STEP_MS; a look
// is made only when he is within BEAT_LOOK_NEAR tiles.
export const BEAT_HOLD_MS = 2500;
export const BEAT_HOLD_ACTS = 3;
export const BEAT_HOLD_CAP_MS = 8000;
export const BEAT_REST = 5;
export const BEAT_REST_SPAN = 3;
export const BEAT_NEAR = 3;
export const BEAT_STEP_MS = 360;
export const BEAT_LOOK_NEAR = 6;

// After an action she tries again 3 to 5 actions on (BEAT_TRY + 0 to BEAT_TRY_SPAN - 1); by the clock every BEAT_GAP_MS to
// BEAT_GAP_MS + BEAT_GAP_SPAN_MS - 1, twice a second (BEAT_TICK_MS).
export const BEAT_TRY = 3;
export const BEAT_TRY_SPAN = 3;
export const BEAT_GAP_MS = 4000;
export const BEAT_GAP_SPAN_MS = 3000;
export const BEAT_TICK_MS = 500;

// The pictures: a look's nine frames BEAT_LOOK_MS each, of which the first and the last two are her idle; the groom's cycles in ms (plain:
// idle, half-turn, groom held, half-turn; saddled: idle, groom held, idle), looped for the whole hold.
export const BEAT_LOOK_MS = 140;
export const BEAT_LOOK_FRAMES = 9;
export const BEAT_LOOK_SHOWN = 7;
export const BEAT_GROOM_CYCLE = [250, 200, 1200, 200];
export const BEAT_GROOM_CYCLE_SADDLED = [250, 1200, 200];

// A sniff and a graze have no picture: her idle sinks this many pixels (the nose to the plant) and holds still.
export const BEAT_DIP = 2;
// Where the signed pictures start in art.beats: the same numbers as CREATURE_BEAT_* of data/creatures.mjs (render/beat-pic.test.mjs holds
// them equal), which this layer's files do not read: that file is read by 50 already.
export const BEAT_PIC_LOOK_PLAIN = 0;
export const BEAT_PIC_LOOK_SADDLED = 7;
export const BEAT_PIC_GROOM_PLAIN = 14;
export const BEAT_PIC_GROOM_SADDLED = 16;
// The tracks of the Loikas' beats: CR_MAX of data/creatures.mjs, one per creature of a place (state/beat.test.mjs holds them equal).
export const BEAT_TRACKS = 16;

// A plant is a decal of the tile set whose sprite is one of these runs (the reference's PLANT_DECAL,
// /^sc-(flowers|tufts|clump|shrub|bush)/ of
// the sprite's kind): first sprite, last sprite, class. A bush set piece (no tree) is a plant of class bush too.
export const PLANT_FLOWERS = 0;
export const PLANT_TUFTS = 1;
export const PLANT_CLUMP = 2;
export const PLANT_SHRUB = 3;
export const PLANT_BUSH = 4;
export const PLANT_RUNS = [
  [98, 121, PLANT_FLOWERS],
  [122, 139, PLANT_TUFTS],
  [140, 151, PLANT_CLUMP],
  [152, 175, PLANT_SHRUB],
  [176, 181, PLANT_BUSH],
];
