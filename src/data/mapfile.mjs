// The numbers of a seed's map.bin (docs/map.md, 'The map file'), read by the maker (land/map-pack.mjs) and by the reader
// (store/mapfile.mjs) so the two cannot drift. Little-endian, format 2 (format 1 had no landmarks and no names).
// A picture is one place at one level: MAPFILE_TILES_W x MAPFILE_TILES_H tiles at MAPFILE_SCALE[level] px a tile, one palette number a
// pixel, rows packed (land/map-pack.mjs).
export const MAPFILE_MAGIC = [0x4d, 0x42, 0x4d, 0x50];   // the letters MBMP
export const MAPFILE_FORMAT = 2;

export const MAPFILE_CELLS_W = 16;       // places across the land
export const MAPFILE_CELLS_H = 20;       // places down
export const MAPFILE_CELLS = 320;
export const MAPFILE_TILES_W = 24;       // tiles across a place
export const MAPFILE_TILES_H = 28;       // tiles down a place
export const MAPFILE_SURVEY_SIDE = 4;    // survey blocks along a side of a place
export const MAPFILE_SURVEY_N = 16;      // survey blocks a place
export const MAPFILE_LEVELS = 3;
export const MAPFILE_SCALE = [3, 2, 1];  // pixels a tile of each level
export const MAPFILE_EDGE = [2, 1, 1];   // tiles wide the soft seen edge is at each level (the pixel desk's widths)
export const MAPFILE_BLOCK_W = 6;        // tiles across a survey block
export const MAPFILE_BLOCK_H = 7;
export const MAPFILE_TILE_PX = 48;       // the pixels a tile has when a place is drawn whole, which a picture is reduced from
export const MAPFILE_OFFSETS = MAPFILE_CELLS + 1;   // an offset for each cell of a level and one more, where the level's pictures end

export const MAPFILE_AT_FORMAT = 4;
export const MAPFILE_AT_SEED = 16;
export const MAPFILE_AT_PICTURES_BYTES = 20;
export const MAPFILE_AT_TOLD = 24;
export const MAPFILE_AT_FLAG_X = 344;
export const MAPFILE_AT_FLAG_Y = 664;
export const MAPFILE_AT_SURVEY = 984;
export const MAPFILE_AT_OFFSET = 6104;
export const MAPFILE_AT_LM_KIND = 9956;  // a byte a place: 0 no landmark, else the landmark's kind code + 1
export const MAPFILE_AT_LM_X = 10276;    // the landmark's tile in its place
export const MAPFILE_AT_LM_Y = 10596;
// MAPFILE_OFFSETS numbers of 2 bytes: where each place's name starts in the names; the last is the names' length
export const MAPFILE_AT_NAME_AT = 10916;
export const MAPFILE_HEADER = 11558;     // where the names start; the pictures start after them
export const MAPFILE_NAME_MIN = 32;      // a name's bytes: printable ASCII only
export const MAPFILE_NAME_MAX = 126;
export const MAPFILE_NAMES_CAP = MAPFILE_CELLS * 40;   // room the maker keeps for the names: 40 bytes a place
