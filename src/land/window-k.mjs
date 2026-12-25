// The numbers of a cell's settled window (reference gen7/place.mjs lines 595-1051: windowOf), copied at f901589. The
// window's size in cells is gates-k.mjs's.
import { CW, CH } from './levels-k.mjs';
import { WIN_X, WIN_Y } from './gates-k.mjs';

export const WIN_W = WIN_X * CW;      // the window in tiles: 7 x 9 cells
export const WIN_H = WIN_Y * CH;
export const WIN_N = WIN_W * WIN_H;

// The ground: litter lies where the wood, a share of the floor noise and the push pass the recipe's litter level; a recipe litter level
// at or above LITTER_NONE lays none.
export const LITTER_NONE = 1.5;
export const LITTER_FLOOR = 0.35;
export const CHAN_MIN = 0.005;        // a recipe channel narrower than this cuts none

// The shore: how far from water it reaches in tiles, the narrowest and widest sand, and the shares of the noise its width takes.
export const SHORE_REACH = 3;
export const SHORE_FAR = 99;          // the distance of a tile no water reaches
export const SAND_MIN = 1;
export const SAND_MAX = 3;
export const SAND_BASE = 0.45;
export const SAND_NOISE = 0.55;
export const SCREE_REACH = 2;         // scree this near water is sand
export const MAJORITY_ROUNDS = 2;
export const FEATURE_ROUNDS = 8;      // the rounds of the plain minimum-feature pass (the reference's default)
export const COAST_GRASS = 4;         // the strip of grass past the coast's sand

// The streams: the ways up the window keeps, the falls' foot and the spring's hollow.
export const WAYUP_W = 2;             // a way up is 2 wide and 1 tall
export const WAYUP_H = 1;
export const WAYUP_CAP = 128;
export const FALLS_CAP = 64;
export const BANKS_CAP = 128;
export const RUNS_CAP = 256;          // the stretches of a stream drawn in one window
export const RUN_TILES_CAP = 16384;   // the tiles of those stretches
export const FALLS_UP = 8;
export const FALLS_LIP = 2;
export const SPRING_REACH = 7;
export const SPRING_SIDES = 3;
export const HOLLOW_REACH = 2;
export const BANK_NEAR = 2;
export const BANK_RIM_PASSES = 2;
export const PORT_HOLD = 3;           // the tiles in from a place's edge where a stream's water is held through the passes

// The settling: the rounds, the sweeps and the fade.
export const SETTLE_ROUNDS = 60;
export const SETTLE_SWEEPS = 200;
export const SETTLE_FEATURE_ROUNDS = 4;
export const FADE_ROUNDS = 24;
export const GAP_ROUNDS = 3;

// The fords across the streams: a stretch of 6 tiles or more has a strip across it; the strip is searched
// 7 tiles round the stretch's middle.
export const FORD_RUN_MIN = 6;
export const FORD_REACH = 7;
// The split fords: up to 6 rounds, over parts of 10 tiles or more, the water at most 4 tiles deep; the sea is near within 2 tiles.
export const SPLIT_ROUNDS = 6;
export const SPLIT_MIN = 10;
export const SPLIT_REACH = 4;
export const SEA_NEAR = 2;
// The tidy of the streams: up to 9 passes, the first 6 guarding the water by a ford; the band is 2 tiles round a stream's water and a ford.
export const TIDY_PASSES = 9;
export const TIDY_GUARD_PASSES = 6;
export const TIDY_BAND = 2;
// The trails' dead ends (owner bug 161): a dead end runs on to water or thicket within 8 tiles (the nearest 6 are tried); a trail that runs
// to a ford is run on to one grass tile off it, from a path tile within 10 tiles.
export const RUNON_REACH = 8;
export const RUNON_CANDS = 6;
export const EXT_REACH = 10;
// A path that ends in grass within this many tiles of a crossing's mouth is laid on to it (owner note 238, window-mouths.mjs).
export const MOUTH_REACH = 3;
export const TIPS_CAP = 64;
