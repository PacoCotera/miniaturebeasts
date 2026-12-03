// What the map screen draws, in its own numbers (docs/map.md). The marks are the pixel desk's signed pieces, baked to baked/map-art.json
// (tools/bake-map-art.mjs); a step of the map adds a mark here when it draws one.
export const MAPMARK_FLAG = 0;
export const MAPMARKS = 1;
export const MAPMARK_NAME = ['flag_20'];   // the piece's name in baked/map-art.json, by code (its entry in the pack is its code)
export const MAPMARK_CLEAR = 256;          // a clear pixel of a mark, as the other art files mark it

// The two sizes the land is shown at (the screen that holds the choice is ui/map.mjs): the reach, the largest level of map.bin that fits
// the square of places the Probe reaches, and the whole land at one pixel a tile.
export const MAP_SIZE_REACH = 0;
export const MAP_SIZE_WHOLE = 1;
