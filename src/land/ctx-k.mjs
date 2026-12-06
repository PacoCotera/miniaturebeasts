// The numbers of a seed's place context (reference gen7/place.mjs:62-222, ground.mjs, shore7.mjs, streams.mjs), copied at f901589.
// The words of the codes are written only by the baker and the checker.

export const COAST_REACH = 14;       // the coast band's width in tiles, from the border line inwards
export const EDGE_RUN = 3;           // coastEdges: rows of one block of the shore's edges
export const EDGE_SLOW = 2;          // coastEdges: the noise is read at a half of the tile's place along the coast

// The noise fields of the context: tag, frequency, octaves, in the reference's order. ground-mix takes its two numbers
// from the map rules' tone noise.
export const NOISE_FOREST = { tag: 't-forest', freq: 1 / 10, octaves: 2 };
export const NOISE_WET = { tag: 't-wet', freq: 1 / 12, octaves: 2 };
export const NOISE_ROCK = { tag: 't-rock', freq: 1 / 9, octaves: 2 };
export const NOISE_SCRUB = { tag: 't-scrub', freq: 1 / 5, octaves: 1 };
export const NOISE_TRAIL = { tag: 'trail-wobble', freq: 1 / 6, octaves: 2 };
export const NOISE_FLOOR = { tag: 't-floor', freq: 1 / 8, octaves: 2 };
export const NOISE_DRY = { tag: 't-dry', freq: 1 / 9, octaves: 2 };
export const NOISE_CHAN = { tag: 't-chan', freq: 1 / 14, octaves: 1 };
export const NOISE_GAP = { tag: 't-chan-gap', freq: 1 / 11, octaves: 2 };
export const NOISE_MIX_TAG = 'ground-mix';

// The caches: a fixed number of slots; a read that finds another cell in its slot makes the cell again.
export const CHUNK_SLOTS = 256;      // the tile fields of a cell (the reference clears its Map past 600)
export const SEC_SLOTS = 64;         // the sector's cache, filled by the later jobs
export const CELL_SLOTS = 128;       // the cells' cache, filled by the later jobs

// The sides of a port as the stairs, trails and streams see them (a port's side of the cell it is read from).
export const PORT_E = 0;
export const PORT_S = 1;
export const PORT_W = 2;
export const PORT_N = 3;
export const PORT_NONE = -1;

// The kind of a stair.
export const STAIR_SOUTH = 0;        // the cell A is the higher, the stair is on its south face
export const STAIR_NORTH = 1;        // the cell south of A is the higher
export const STAIR_EW = 2;           // an east-west edge

// The sizes of the lists.
export const STAIRS_CAP = 4096;
export const PIECES_CAP = 2048;      // the pieces of every stream of a realm (the 48 seeds reach the figure the checker prints)
export const BRIDGES_CAP = 16;
