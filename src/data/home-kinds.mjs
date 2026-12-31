// The kinds that live in the home region, in the order the land lists them: the lands each lives on (a mask of land codes, bit n for
// land code n of land/realm-level-k.mjs), whether it keeps off the start cells and the cells beside them (the first hour is the Loika's),
// and its share: of the places it could live in, the part it may take, in whole percent (100 draws nothing). One place in each list for
// each kind. The table is the port's own: the reference has three home kinds (the Loika, the Tuikis, the Untuva), and
// tools/land/kinds-in.mjs checks that the ones kept have the reference's lands. The second is the Peplos, in the Tuikis's
// place (the Tuikis lives in the Cliffs): meadow only, kept off the start, 50 in 100 of her places. The fourth is the Rupar:
// meadow, pond edge and rock field, no nest, kept off
// the start, 30 in 100 of her places on meadow and pond edge and all of them on the rock field, so that it does not stand empty
// (the Azkon lives in the Cliffs). The fifth is the Wickle: meadow and pond edge, kept off the start; on the meadow she lives in the
// places the Peplos's draw leaves out (HOME_KIND_HALF_OF: the Peplos), on the pond's edge in every place.
// The sixth is the Tuliko: the wood only, kept off the start, 40 in 100 of the wood places
// (the Untuva lives there too; no place holds more than four kinds). Most of the Untuvas and the Tulikos live at home, in the Hills
// and the Tallwood (OPEN_KINDS): the Untuva keeps 25 in 100 of her places here, and a ring of places round the starts on top of the 25.
// land/life.mjs reads the kinds, lands, mark and share, rules/pods.mjs the kinds for a slab with no creature near it.
export const HOME_KINDS = Uint8Array.of(0, 11, 2, 7, 16, 19);
export const HOME_KIND_LANDS = Uint8Array.of(3, 1, 11, 7, 3, 8);
export const HOME_KIND_APART = Uint8Array.of(0, 1, 0, 1, 1, 1);
export const HOME_KIND_SHARE = Uint8Array.of(100, 50, 25, 30, 100, 40);
export const HOME_KIND_SHARE_ROCK = Uint8Array.of(100, 50, 100, 100, 100, 100);   // the share on the rock field
// The ring round each start place (and the start itself) where a kind keeps all of its places whatever its share: the Untuva's, so the
// first hour stands though most of her kind live in the Hills (a ring of 1 is the eight places around; 0: none).
export const HOME_KIND_WHOLE = Uint8Array.of(0, 0, 1, 0, 0, 0);
// The kind whose draw on the meadow this kind takes the other half of: it lives where that kind's draw says no (-1: none).
export const HOME_KIND_HALF_OF = Int8Array.of(-1, -1, -1, -1, 11, -1);
// The home list may hold more kinds than a biome's four (LIFE_KINDS_PER_BIOME stays the row width of the book's tables): at most this many.
export const HOME_KINDS_MAX = 6;

// The Hills and the Tallwood, the two lands beside the Meadows that open with the Cliffs (land/biome.mjs open_two): a land of the
// biome downs (code 4) or tallwood (code 6) keeps these kinds from kind version 3 in place of the book's row for the biome (the
// book's rows also name the Lehten, the Drapet, the Hiljan and the Belatz, which have no pictures and no life on the walk). A row
// is four kinds (places of life-k LIFE_KIND_NAMES; -1 for none), each taking all of its places. The Hills are the Untuva's home and
// the Loika's, the Tallwood the Tuliko's and the Loika's. With the Lehten and the Drapet left out the Hills hold at most 651 creatures
// (the Hills with them came to 1,085; the game's limit in one land is CR_MAX 1024, data/save-limits.mjs).
export const OPEN_KIND_BIOMES = Uint8Array.of(4, 6);
export const OPEN_KINDS = Int8Array.of(2, 0, -1, -1, 19, 0, -1, -1);
// The Cliffs (the biome fells): the kinds of its row, -1 for none; the Station counts the kinds of the game's lands from this and the two
// above (its test keeps this row the one land/life-k.mjs LIFE_BIOME_KINDS_V3 has for the fells).
export const CLIFF_KINDS = Int8Array.of(1, 6, 0, -1);
// The ring round each place a walker comes down on from the home region into the Hills or the Tallwood: the land's own kind (the first
// of its row) lives in every place of the ring that it can live in, so a first visit meets it (land/life.mjs arrival_ring).
export const OPEN_KIND_ARRIVE = 2;
