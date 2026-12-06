// The far-place record's sizes (state/far.mjs): what the storm did to a place the game does not hold, kept until the place is first held.
import { MAP_CELLS } from './expedition.mjs';

// A baked stone's number is below this in every place of the 48 seeds (the largest is 8; store/stones.mjs refuses a seed's file with a
// number at or over it), so a stone's charge is kept by cell and number, in a nibble: 0 for none kept, else the charge plus one.
export const FAR_STONE_IDS = 12;
export const FAR_CH_BYTES = (MAP_CELLS * FAR_STONE_IDS) / 2;

// The strike marks the storm drew for places the game did not hold, kept (cell, turn, the stream's draw) until the place is first held and
// the draw picks its tile (rules/strike.mjs): as many as the places keep fresh marks all together (data/pieces.mjs FRESH_SAVE_MAX).
export const FAR_STRIKE_MAX = 128;

// One bit a cell: the storm filled the cups of the place while it was not held.
export const FAR_CUP_BYTES = MAP_CELLS / 8;
