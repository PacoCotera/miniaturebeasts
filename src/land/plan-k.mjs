// The numbers of a place's plan (reference gen7/places.mjs:20-27, 52-60, 275-286), copied at f901589, and the sizes of its tables.
// A plan is in the cell's frame: the cell and its one-tile apron, PW x PH tiles, tile (x, y) = world (x0 + x, y0 + y); the cell's own
// tiles are 1 .. CW by 1 .. CH.
import { CELL_W, CELL_H } from './cell-k.mjs';
import { TV_SAND, TV_PATH, TV_GRASS, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE, TV_SCRUB, TV_CLIFF, TV_FORD, TV_BRIDGE, TV_COUNT }
  from './terrain-k.mjs';

export const PW = CELL_W;
export const PH = CELL_H;
export const PN = PW * PH;

export const QUIET = 3;                    // no tall scenery within this many tiles of a spot
// A spot keeps EDGE tiles in from the frame's edge: its quiet ring stays inside its own cell, and the spot itself stays out of the band a
// neighbour's cell shows of this one, so a cell's decor never needs a neighbour's plan.
export const EDGE = QUIET + 2;
export const SIGHT = 16;                   // a heart is seen from a way in within this many tiles
export const GAP = 2;                      // clear tiles between two spots
export const ZM = 4;                       // the zone's margin round the frame, tiles
export const ZW = PW + 2 * ZM;
export const ZH = PH + 2 * ZM;

// Sizes of the plan's tables (a plan that would hold more counts the refusal in the plan record's `over`).
export const PLAN_SLOTS = 128;             // the plans kept: a region's bake needs 64 (plan.mjs)
export const WAY_CAP = 16;                 // ways up (a cell's own lists: cell-k.mjs CELL_LIST_CAP)
export const ENTRY_CAP = 48;               // the ways in (openings.mjs OPEN_CAP)
export const SAMPLE_CAP = 3 * ENTRY_CAP;
export const NODE_CAP = ENTRY_CAP + 2 * WAY_CAP;   // entries and the two ends of each way up that walk
export const PAIR_CAP = (NODE_CAP * (NODE_CAP - 1)) / 2;
export const SPOT_MAX = 4;                 // an overhang, a heart and a nook at most
export const SPOT_CELLS = 40;              // the cells of a stamp (the largest is 7 x 5)
export const LINE_CAP = 24;                // the heart's sight line: at most SIGHT + 1 tiles
export const BLOCK_CAP = 64;
export const HEAP_CAP = 16 * PN + 16;      // the pushes of one flood: a tile is pushed when it improves

// The stamps' kinds, by code (the baker writes the words).
export const STK_BED = 0;
export const STK_CRAMPED = 1;
export const STK_NOOK = 2;
export const STK_OVERHANG = 3;
export const STK_SPLIT = 4;
export const STK_WORDS = ['sleepers-bed', 'sleepers-bed-cramped', 'sleepers-bed-nook', 'overhang', 'split-stone-ground'];

// A spot's role.
export const ROLE_SPOT = 0;
export const ROLE_HEART = 1;
export const ROLE_WORDS = ['spot', 'heart'];

// The ground a step may stand on in a plan (the reference's WALKT: a cliff walks here, the ford and the bridge too).
export const WALK_TERRAIN = new Uint8Array(TV_COUNT);
for (const t of [TV_SAND, TV_PATH, TV_GRASS, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE, TV_SCRUB, TV_CLIFF, TV_FORD, TV_BRIDGE]) {
  WALK_TERRAIN[t] = 1;
}

// The eight ways a flood steps: the four sides first, then the diagonals at the cost 1.41 (a double, as the reference has it).
export const STEP8_DX = Int8Array.of(1, -1, 0, 0, 1, 1, -1, -1);
export const STEP8_DY = Int8Array.of(0, 0, 1, -1, 1, -1, 1, -1);
export const STEP8_COST = Float64Array.of(1, 1, 1, 1, 1.41, 1.41, 1.41, 1.41);
export const STEP4_DX = Int8Array.of(1, -1, 0, 0);
export const STEP4_DY = Int8Array.of(0, 0, 1, -1);

// A tile of a flood is expanded this many times at most (the reference's cut for the shapes whose float32 table rounds two tiles into
// taking each other's distance for ever).
export const FLOOD_POPS = 8;
