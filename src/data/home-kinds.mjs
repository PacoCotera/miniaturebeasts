// The kinds that live in the home region, in the order the land lists them: the lands each lives on (a mask of land codes, bit n for
// land code n of land/realm-level-k.mjs), whether it keeps off the start cells and the cells beside them (the first hour is the Loika's),
// and its share: of the places it could live in, the part it may take, in whole percent (100 draws nothing). One place in each list for
// each kind. The table is the port's own: the reference has three home kinds (the Loika, the Tuikis, the Untuva), and
// tools/land/kinds-in.mjs checks that the ones kept have the reference's lands. The second is the Peplos, in the Tuikis's
// place (the Tuikis lives in the Cliffs): meadow only, kept off the start, 50 in 100 of her places. The fourth is the Rupar:
// meadow, pond edge and rock field, no nest, kept off
// the start, 30 in 100 of her places on meadow and pond edge and all of them on the rock field, so that it does not stand empty
// (the Azkon lives in the Cliffs).
// land/life.mjs reads the kinds, lands, mark and share, rules/pods.mjs the kinds for a slab with no creature near it.
export const HOME_KINDS = Uint8Array.of(0, 11, 2, 7);
export const HOME_KIND_LANDS = Uint8Array.of(3, 1, 11, 7);
export const HOME_KIND_APART = Uint8Array.of(0, 1, 0, 1);
export const HOME_KIND_SHARE = Uint8Array.of(100, 50, 100, 30);
export const HOME_KIND_SHARE_ROCK = Uint8Array.of(100, 50, 100, 100);   // the share on the rock field
