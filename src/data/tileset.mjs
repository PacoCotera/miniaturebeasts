// The entries of the tile set's pack (baked/pack/tiles.pack, docs/art-format.md): the palette the tiles are drawn in, the two atlases, a
// table for each thing the game reads of a sprite (its size, anchor, place in the sprite atlas, crown, family and flags), where each
// tile's first frame is, the three light tables the draw reads (the dark, the map's told and the map's fade) and the walk table. Each
// sprite table has one number a sprite.
export const TILES_ENTRY_PALETTE = 0;          // 4-byte numbers, 0xRRGGBB
export const TILES_ENTRY_ATLAS = 1;            // bytes: one palette number a pixel, TILE x TILE a frame
export const TILES_ENTRY_SPRITE_ATLAS = 2;     // bytes: each sprite as rows of (skip, n, n numbers), which blit_rle draws from
export const TILES_ENTRY_SPRITE_W = 3;
export const TILES_ENTRY_SPRITE_H = 4;
export const TILES_ENTRY_SPRITE_AX = 5;        // the pixel of the sprite that stands on the point it is drawn at
export const TILES_ENTRY_SPRITE_AY = 6;
export const TILES_ENTRY_SPRITE_AT = 7;        // where the sprite's rows start in the sprite atlas, 4-byte numbers
export const TILES_ENTRY_SPRITE_CROWN = 8;     // the sprite's crown (a sprite number), SPRITE_NO_CROWN for none
export const TILES_ENTRY_SPRITE_FAM = 9;       // FAM_* of data/creatures.mjs: what site the sprite makes
export const TILES_ENTRY_SPRITE_FLAG = 10;     // SPRITE_FLAG_* of data/creatures.mjs
export const TILES_ENTRY_TILE_AT = 11;         // the atlas frame each tile is drawn from
export const TILES_ENTRY_DARK = 12;            // 256 numbers: the table that darkens a palette number
export const TILES_ENTRY_TOLD = 13;            // 256 numbers: the table the map draws told land through (baked/tiles/told-table.json)
export const TILES_ENTRY_BLOCKED = 14;         // one byte a tile kind: 1 where it blocks a step (the reference's T_BLOCK)
export const TILES_ENTRY_FADE = 15;            // 256 numbers: the table the map's soft seen edge draws through
export const TILES_ENTRIES = 16;

export const TILES_PALETTE_N = 208;
export const TILES_SPRITE_N = 199;
export const TILES_TILE_N = 389;
export const TILES_BLOCKED_N = 22;
export const TILES_ATLAS_BYTES = 916992;         // 398 frames of TILE x TILE
export const TILES_SPRITE_ATLAS_BYTES = 277022;
export const SPRITE_NO_CROWN = 65535;
export const FAM_SWEEPS = 1;                   // a sprite_fam: tall grass
export const SPRITE_FLAG_HOLLOW = 2;           // a bit of sprite_flag: the hollow trunk, which makes a hiding place
export const SPRITE_FLAG_STAND = 4;   // a bit of sprite_flag: a hard thing one may stand on
