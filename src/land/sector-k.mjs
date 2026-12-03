// The constants of the sector of a place (reference gen7/place.mjs:1256-1385, pinned f901589): the blocks of 6 x 7 tiles a place is split
// in for the reach view, the numbers
// the ground class of a block is claimed by, and the sizes of the record that holds a sector. The reference's numbers were fitted to the
// built places (450 places, seeds 1 to 15).
import { CW, CH } from './levels-k.mjs';
import { TV_COUNT, TV_DEEP, TV_WATER, TV_SAND, TV_THICKET, TV_SCRUB, TV_LITTER, TV_SCREE } from './terrain-k.mjs';

export const SEC_BX = 6;                    // tiles of a block across
export const SEC_BY = 7;                    // tiles of a block down
export const SEC_NX = CW / SEC_BX;          // blocks across: 4
export const SEC_NY = CH / SEC_BY;          // blocks down: 4
export const SEC_NB = SEC_NX * SEC_NY;      // blocks of a place: 16
export const SEC_TILES = SEC_BX * SEC_BY;   // tiles of a block: 42

// The ground classes of a block: 0 grass, 1 wood floor, 2 thicket or scrub, 3 rock, 4 sand, 5 water; plus SEC_DEEP when the water is the
// deep sea.
export const SEC_GRASS = 0;
export const SEC_WOOD = 1;
export const SEC_THICKET = 2;
export const SEC_ROCK = 3;
export const SEC_SAND = 4;
export const SEC_WATER = 5;
export const SEC_CLASSES = 6;
export const SEC_DEEP = 8;
export const SEC_CLASS_MASK = 7;

// The class a terrain value counts for (a value not listed counts for grass).
export const SEC_CLS = new Uint8Array(TV_COUNT);
SEC_CLS[TV_WATER] = SEC_WATER;
SEC_CLS[TV_DEEP] = SEC_WATER;
SEC_CLS[TV_SAND] = SEC_SAND;
SEC_CLS[TV_THICKET] = SEC_THICKET;
SEC_CLS[TV_SCRUB] = SEC_THICKET;
SEC_CLS[TV_LITTER] = SEC_WOOD;
SEC_CLS[TV_SCREE] = SEC_ROCK;

// Per class the least tiles of a block's 42 that claim it; the trail lane is this many tiles from the line; water is claimed whole at
// SEC_WT tiles; thicket also needs SEC_TH tiles of
// true thicket (not scrub).
export const SEC_MIN = Uint8Array.of(0, 19, 36, 20, 0, 6);
export const SEC_LANE = 5;
export const SEC_WT = 27;
export const SEC_TH = 24;

// Only every SEC_STEP-th tile each way is read, from the tile SEC_FIRST: the samples of a cell are SEC_LX across and SEC_LY down.
export const SEC_STEP = 2;
export const SEC_FIRST = 1;
export const SEC_LX = Math.floor((CW - SEC_FIRST + SEC_STEP - 1) / SEC_STEP);
export const SEC_LY = Math.floor((CH - SEC_FIRST + SEC_STEP - 1) / SEC_STEP);

// The level bit: the block's centre tile is raised when its height, against the realm's edited raising height, is not below the coast's
// allowance (a tile within SEC_COAST_AT of the
// border line sinks the allowance by (SEC_COAST_AT - max(distance, SEC_COAST_FROM)) * SEC_COAST_STEP / 10 of 65,536ths).
export const SEC_CENTRE = 3;
export const SEC_COAST_AT = 22;
export const SEC_COAST_FROM = 12;
export const SEC_COAST_STEP = 23000;
export const SEC_ONE = 65536;

// A trail with two ports bends 3 to 6 tiles off its straight line; with one or three it meets at the place's hub.
export const SEC_BEND_MIN = 3;
export const SEC_BEND_SPAN = 4;
export const SEC_BEND_EDGE = 3;
export const SEC_HUB_SPAN = 7;
export const SEC_HUB_OFF = 3;
export const SEC_MID_X = 12;
export const SEC_MID_Y = 14;

// The kinds of a line and of a mark.
export const SL_TRAIL = 0;
export const SL_STREAM = 1;
export const SM_BRIDGE = 0;
export const SM_FORD = 1;

// The sizes of a sector's record: its lines (a trail has 4 numbers, a stream 2 to 6), marks, destinations and ramps. A sector that would
// pass one counts it in `over`, never grows it.
export const SEC_LINES = 16;
export const SEC_PTS = 6;
export const SEC_MARKS = 8;
export const SEC_DESTS = 8;
export const SEC_RAMPS = 4;
export const SEC_ANCHORS = 8;

// The sizes of a region's record (every cell of the home region).
export const SEC_REGION_LINES = 4096;
export const SEC_REGION_MARKS = 1024;
export const SEC_REGION_DESTS = 1024;
export const SEC_REGION_RAMPS = 1024;
