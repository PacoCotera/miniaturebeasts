// What the map screen draws, in its own numbers (docs/map.md). The marks are the pixel desk's signed pieces, baked to baked/map-art.json
// (tools/bake-map-art.mjs); a step of the map adds a mark here when it draws one.
export const MAPPIECE_FLAG_20 = 0;           // the pieces, by code: the entry of each in the pack (store/mapart.mjs)
export const MAPPIECE_LANDMARK_Q_20 = 1;
export const MAPPIECE_LANDMARK_Q_40 = 2;
export const MAPPIECE_LANDMARK_FOUND_20 = 3;
export const MAPPIECE_LANDMARK_FOUND_40 = 4;
export const MAPPIECE_GATE_20 = 5;
export const MAPPIECE_GATE_40 = 6;
export const MAPPIECE_POD_20 = 7;
export const MAPPIECE_NONE = -1;             // a mark with no piece at a size
export const MAPPIECES = 8;
export const MAPPIECE_NAME = [               // the piece's name in baked/map-art.json, by code
  'flag_20', 'landmark_q_20', 'landmark_q_40', 'landmark_found_20', 'landmark_found_40', 'gate_20', 'gate_40', 'pod_20',
];
export const MAPMARK_CLEAR = 256;            // a clear pixel of a mark, as the other art files mark it

// What lies in the cell the Probe faces on the reach view, for the bottom line's "Ahead" words (rules/map-ahead.mjs).
export const AHEAD_NONE = 0;    // off the land, or a cell no word is built for
export const AHEAD_LAND = 1;    // a cell the map shows: its land's word
export const AHEAD_FOG = 2;     // a cell in reach the map does not show yet
export const AHEAD_RANGE = 3;   // a cell past the Probe's reach

// The sizes the land is shown at (the screen that holds the choice is ui/map.mjs): the reach, the largest level of map.bin that fits
// the square of places the Probe reaches, and the whole land at one pixel a tile; and the close size, look around (render/peek.mjs).
export const MAP_SIZE_REACH = 0;
export const MAP_SIZE_WHOLE = 1;
export const MAP_SIZE_CLOSE = 2;

// The marks' table (docs/map.md): the question that decides a mark (state/map-known.mjs), then one row a mark in the order they are drawn,
// the first under the rest: its piece at 20 px (the map's two sizes) and at 40 px (the close size), MAPPIECE_NONE where it has none, the
// sizes that show it (a bit each: 1 << MAP_SIZE_*) and what it stands on, a tile of its place or the middle of one of its sides.
export const MAPMARK_FLAG = 0;               // the flag of the place he set out from
export const MAPMARK_LANDMARK_Q = 1;         // a landmark not found yet
export const MAPMARK_LANDMARK_FOUND = 2;     // a landmark found
export const MAPMARK_GATE = 3;               // a gate of a side that is learned
export const MAPMARK_POD = 4;                // a pod that is known
export const MAPSTAND_TILE = 0;
export const MAPSTAND_SIDE = 1;
const REACH = 1 << MAP_SIZE_REACH;
const WHOLE = 1 << MAP_SIZE_WHOLE;
const CLOSE = 1 << MAP_SIZE_CLOSE;
const EVERY = REACH | WHOLE | CLOSE;
export const MAPMARK_ROWS = [
  { mark: MAPMARK_FLAG, small: MAPPIECE_FLAG_20, big: MAPPIECE_NONE, sizes: REACH | WHOLE, stand: MAPSTAND_TILE },
  {
    mark: MAPMARK_LANDMARK_Q, small: MAPPIECE_LANDMARK_Q_20, big: MAPPIECE_LANDMARK_Q_40, sizes: EVERY, stand: MAPSTAND_TILE,
  },
  {
    mark: MAPMARK_LANDMARK_FOUND, small: MAPPIECE_LANDMARK_FOUND_20, big: MAPPIECE_LANDMARK_FOUND_40, sizes: EVERY, stand: MAPSTAND_TILE,
  },
  { mark: MAPMARK_GATE, small: MAPPIECE_GATE_20, big: MAPPIECE_GATE_40, sizes: REACH | CLOSE, stand: MAPSTAND_SIDE },
  { mark: MAPMARK_POD, small: MAPPIECE_POD_20, big: MAPPIECE_NONE, sizes: REACH, stand: MAPSTAND_TILE },
];
