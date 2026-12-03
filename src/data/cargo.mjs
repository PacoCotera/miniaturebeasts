// The Case's face (the Cargo screen): the kinds of its places and where each lies, in the page's own coordinates (450 x 600). The
// reference's caseCells (index.html, commit f901589). Plain numbers only. A place is a box; the chosen one is marked and its label stands
// in the panel under the tray.

export const CELL_CRATE = 0;     // a crate sealed for home, in the lid
export const CELL_POD = 1;       // a cradle for one pod
export const CELL_SUPPLY = 2;    // Energy, Data or Essence
export const CELL_SAMPLE = 3;    // one of the satchel's places
export const CELL_FRUIT = 4;     // the Fruit place, on a walk
export const CELL_MAX = 20;

export const BAY = 3;            // the sealed bay holds three consignments

// What the world turn at the end of an expedition leaves in its crate: up to WEV_MAX records [kind, place, who, n] (specs/world-events.md
// of the game), the kinds the Station draws. A kind is its place in this list; `place` is a kind of land (0 none) and `who` a creature or
// mibi id (-1 none), `n` a count or a code. The rewrite's world turn makes the fruit and quiet kinds only (DECISIONS.md, step 9a).
export const WEV_MAX = 8;
export const WEV_GROWN = 0;
export const WEV_ELDER = 1;
export const WEV_LAMP_LOW = 2;
export const WEV_LAMP_OUT = 3;
export const WEV_SHIFT = 4;
export const WEV_HERD = 5;
export const WEV_STORM = 6;
export const WEV_FRUIT = 7;
export const WEV_STIRRING = 8;
export const WEV_YOUNG = 9;
export const WEV_QUIET = 10;
export const WEV_KINDS = 11;
// the Station's own words for them, by number
export const WEV_NAME = ['grown', 'elder', 'lampLow', 'lampOut', 'shift', 'herd', 'storm', 'fruit', 'stirring', 'young', 'quiet'];

// Where the places lie: the crates along the lid, the cradles along the tray's left, the three supplies, the satchel's two rows of four,
// and the Fruit place at the foot.
export const CRATE_X = 36;
export const CRATE_STEP = 60;
export const CRATE_Y = 114;
export const CRATE_W = 48;
export const CRATE_H = 36;
export const CRADLE_X = 40;
export const CRADLE_GAP = 12;
export const CRADLE_BASE = 228;         // a cradle's bottom row is 30 px below its middle
export const CRADLE_R_BIG = 30;         // for 1 or 2 cradles; 22 for 3
export const CRADLE_R_SMALL = 22;
export const SUPPLY_X = 222;
export const SUPPLY_STEP = 66;
export const SUPPLY_Y = 198;
export const SUPPLY_W = 56;
export const SUPPLY_H = 60;
export const SAMPLE_X = 36;
export const SAMPLE_STEP = 96;
export const SAMPLE_Y = 270;
export const SAMPLE_ROW = 68;
export const SAMPLE_W = 88;
export const SAMPLE_H = 60;
export const FRUIT_X = 36;
export const FRUIT_Y = 506;
export const FRUIT_PLACE_W = 88;
export const FRUIT_PLACE_H = 30;

// The reach of a move between places (the page's: a place must lie more than 4 px along the way, and across counts double).
export const MOVE_MIN = 4;
