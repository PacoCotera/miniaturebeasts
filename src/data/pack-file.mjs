// The numbers of an art pack (docs/art-format.md), read by the writer (land/pack-write.mjs) and by the reader (store/pack.mjs) so the two
// cannot drift. Little-endian, format 1. Offsets are from the file's first byte; an entry's numbers start on a multiple of 4.
export const PACK_MAGIC = [0x4d, 0x42, 0x50, 0x4b];   // the letters MBPK
export const PACK_FORMAT = 1;

// The header, 16 bytes: a field's offset.
export const PACK_HEADER = 16;
export const PACK_AT_FORMAT = 4;         // 2 bytes
export const PACK_AT_FAMILY = 6;         // 2: which pack this is, one of PACK_* below
export const PACK_AT_ENTRY_N = 8;        // 2
export const PACK_AT_BYTES = 12;         // 4: the file's whole length

// The directory, from byte PACK_HEADER: PACK_ENTRY bytes an entry, a field's offset in it.
export const PACK_ENTRY = 20;
export const PACK_E_AT = 0;              // 4 bytes: where the entry's numbers start
export const PACK_E_N = 4;               // 4: how many numbers; for a picture w * h
export const PACK_E_WIDE = 8;            // 1: bytes a number, 1, 2 or 4
export const PACK_E_KIND = 9;            // 1: PACK_KIND_*
export const PACK_E_W = 10;              // 2: a picture's width, 0 for a table
export const PACK_E_H = 12;              // 2
export const PACK_E_DX = 14;             // 2, signed: where the page lays the picture in its box
export const PACK_E_DY = 16;             // 2, signed

export const PACK_KIND_TABLE = 0;
export const PACK_KIND_PICTURE = 1;

// The packs, one for each family of art. A family's entries are numbered in its own data/ file; the file's name is PACK_NAME[family].
export const PACK_TILES = 1;
export const PACK_WALK = 2;
export const PACK_CREATURE = 3;
export const PACK_HUD = 4;
export const PACK_LOOK = 5;
export const PACK_FX = 6;
export const PACK_WEATHER = 7;
export const PACK_MAPMARKS = 8;
export const PACK_HOLD = 9;
export const PACK_PIECES = 10;
export const PACK_LIGHT = 11;
export const PACK_DAYSTRIP = 12;
export const PACK_FACES = 13;
export const PACK_CARDS = 14;
export const PACK_PROBE = 15;
// The seed's four files, packs of the same format: data/seed-file.mjs numbers their entries, and each is named by its file (realm.bin).
export const PACK_REALM = 16;
export const PACK_MANIFEST = 17;
export const PACK_ROAM = 18;
export const PACK_STONES = 19;
export const PACK_FAMILIES = 19;
export const PACK_NAME = [
  '', 'tiles', 'walk', 'creature', 'hud', 'look', 'fx', 'weather', 'mapmarks', 'hold', 'pieces', 'light', 'daystrip', 'faces', 'cards',
  'probe',
];
export const PACK_EXT = '.pack';
