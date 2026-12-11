// The kinds that live in the home region, in the order the land lists them, and the lands each lives on (a mask of land codes, bit
// n for land code n of land/realm-level-k.mjs), one place in the list for each kind. The table is the port's own: the reference has
// three home kinds, and tools/land/kinds-in.mjs checks that the first three of these are the reference's. land/life.mjs reads the
// kinds and lands, rules/pods.mjs the kinds for a slab with no creature near it.
export const HOME_KINDS = Uint8Array.of(0, 1, 2);
export const HOME_KIND_LANDS = Uint8Array.of(3, 12, 11);
