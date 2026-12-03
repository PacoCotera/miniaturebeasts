// What the map screen draws, in its own numbers (docs/map.md). The marks are the pixel desk's signed pieces, baked to baked/map-art.json (tools/bake-map-art.mjs); a step of the map adds a mark here when it draws one.
export const MAPMARK_FLAG = 0;
export const MAPMARKS = 1;
export const MAPMARK_NAME = ['flag_20'];   // the piece's name in baked/map-art.json, by code
export const MAPMARK_CLEAR = 256;          // a clear pixel of a mark, as the other art files mark it

// The sizes the land is drawn at: the level of map.bin (data/mapfile.mjs MAPFILE_SCALE) and the pixels a tile it has there.
export const MAP_LEVEL_REACH_NEAR = 0;     // 3 px a tile: the Probe's first tier, 5 x 5 places
export const MAP_LEVEL_REACH_FAR = 1;      // 2 px a tile: the second tier, 9 x 9 places
export const MAP_LEVEL_WHOLE = 2;          // 1 px a tile: the whole land, 384 x 560

export const MAP_SURVEY_ROUGH = 3;         // a survey block's border moves by one tile either way: three possible shifts (-1, 0, 1)
export const MAP_FRAME_PX = 20;            // the flag's mark, and the square that is him on the whole land: a mark's side at the reach and whole sizes
