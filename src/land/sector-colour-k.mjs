// The colours realm.json holds beside the land (reference prototypes/exploration/src/render/land-palette.mjs, the page's `basePalette()`,
// and index.html:4970 SEC_COLOR, :4152 REMAP, pinned f901589): the numbers of the page's own 256-colour palette. Each is a constant of the
// reference's palette, copied here once; the tile set's tables (baked/tiles/) number the colours another way, so the rewrite has no other
// copy. The baker writes them into realm.json (`blocks`, `fade`, `colours`); inside the maker a colour is a number.

// The colour of a block by its ground class (sector-k.mjs SEC_GRASS ...): grass, wood floor, thicket or scrub, rock, sand, water.
export const SEC_COLOUR = Uint8Array.of(17, 16, 15, 46, 10, 22);

// The colour of the deep sea (a block whose class has the deep bit).
export const SEC_SEA = 21;

// The level tint's step of each colour a block can hold (the page's TINT): a raised block takes it. Water is never raised, so its entry is
// never read.
export const SEC_TINT = new Uint8Array(48);
SEC_TINT[17] = 18;
SEC_TINT[16] = 17;
SEC_TINT[15] = 16;
SEC_TINT[46] = 47;
SEC_TINT[10] = 9;
SEC_TINT[22] = 23;
SEC_TINT[21] = 22;

// The faded table of the 48 core colours (the page's REMAP[4], the weather level `fade`): where a colour goes when the veil fades it.
export const REALM_FADE = Uint8Array.of(
  3, 3, 3, 3, 4, 46, 5, 5, 47, 5, 5, 46, 4, 3, 3, 4, 4, 16, 17, 5, 3, 21, 21, 46,
  5, 3, 4, 26, 5, 3, 4, 46, 5, 3, 12, 44, 11, 5, 12, 12, 11, 11, 11, 5, 4, 5, 4, 5,
);

// The named colours the map and the expedition's screens read, in the order realm.json lists them.
export const REALM_COLOUR_WORDS = [
  'ink', 'night', 'void', 'sea', 'slate', 'bone', 'orange', 'amber', 'cream', 'white', 'stone', 'bark', 'mist', 'yellow',
];
export const REALM_COLOURS = Uint8Array.of(1, 2, 0, 21, 3, 7, 39, 40, 43, 8, 4, 12, 5, 42);

// The cell's side in pixels on the page's map (realm.json `cell_px`).
export const REALM_CELL_PX = 26;
