// The kinds that live in the home region, in the order the land lists them, the lands each lives on (a mask of land codes, bit n for
// land code n of land/realm-level-k.mjs) and whether it keeps off the start cells and the cells beside them (the first hour is the
// Loika's), one place in the list for each kind. The table is the port's own: the reference has three home kinds, and
// tools/land/kinds-in.mjs checks that the first three of these are the reference's. The fourth is the Rupar: meadow, pond edge and rock field, no nest,
// kept off the start (the Azkon lives in the Cliffs), and taking 30 in 100 of the places she could live in (the share: a column of its
// own, 100 for the others, which then draw nothing for it).
// land/life.mjs reads the kinds, lands and the mark, rules/pods.mjs the kinds for a slab with no creature near it.
export const HOME_KINDS = Uint8Array.of(0, 1, 2, 7);
export const HOME_KIND_LANDS = Uint8Array.of(3, 12, 11, 7);
export const HOME_KIND_APART = Uint8Array.of(0, 0, 0, 1);
export const HOME_KIND_SHARE = Uint8Array.of(100, 100, 100, 30);
