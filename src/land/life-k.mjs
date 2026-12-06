// The tables the life of a region reads, copied by tools/land/kinds-in.mjs (never edited by hand) from the reference at f901589:
// logic/regions.mjs (BIOME_KINDS, BIOME_KINDS_V2, SP_ORDER, STARTERS, KIND_INFO, regionKinds)
// and logic/world.mjs (ROSTER, FAMILY_GROUND, HERD, groundName).
// sha256 of the lines below: fbd548d789abfbb72bd471c3158994cf21a69a96f68a0254d975e9a5de81c36b
export const LIFE_KIND_COUNT = 20;
// the kinds' ids, by place: written only by the baker
export const LIFE_KIND_WORDS = [
  "S01", "S03", "S02", "S04", "S05", "S06",
  "S07", "S08", "S09", "S10", "S11", "S12",
  "S13", "S14", "S15", "S16", "S17", "S18",
  "S19", "S20",
];
// a spawn area's species word
export const LIFE_KIND_NAMES = [
  "loika", "tuikis", "untuva", "hiljan", "tepor", "pesko",
  "azkon", "rupar", "belatz", "igara", "kilpo", "peplos",
  "oskol", "usvel", "lehten", "blikur", "wickle", "drapet",
  "curlop", "tuliko",
];
export const LIFE_KINDS_PER_BIOME = 4;
export const LIFE_NONE = -1;
// the land's word, by land code
export const LIFE_GROUND_WORDS = [
  "meadow", "pond", "rock", "wood", "pond", "rock",
];
export const LIFE_HERD_SIZE = 3;
export const LIFE_HERD_FLOOR = 2;
// the lands of each kind by its family, as a mask of land codes
export const LIFE_FAMILY_LANDS = Uint8Array.of(9, 12, 3, 8, 9, 9, 4, 1, 8, 2, 8, 1, 6, 2, 1, 4, 1, 5, 2, 8);
// the roster's lands of kinds 0, 1, 2 (the home region's)
export const LIFE_STARTER_LANDS = Uint8Array.of(3, 12, 11);
// the home region's kinds, in order
export const LIFE_STARTERS = Int8Array.of(0, 1, 2);
// the Loika's lands from version 3: the roster's, not its family's
export const LIFE_LOIKA_LANDS = 3;
// 1: the kind holds the glow cells and the cave under the cliff
export const LIFE_NEST = Uint8Array.of(0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
// the kind version from which the lists below are read
export const LIFE_V3 = 3;
export const LIFE_BIOME_KINDS_OLD = Int8Array.of(
  7, 11, 16, -1,   // mixed
  0, 4, -1, -1,   // woods
  1, 6, -1, -1,   // fells
  13, -1, -1, -1,   // marsh
  2, 14, 17, -1,   // downs
  5, 10, -1, -1,   // thickets
  3, 8, 19, -1,   // tallwood
  12, 15, -1, -1,   // tarns
  9, 18, -1, -1,   // meres
);
export const LIFE_BIOME_KINDS_V3 = Int8Array.of(
  7, 11, 16, 0,   // mixed
  4, 0, -1, -1,   // woods
  1, 6, 0, -1,   // fells
  13, 0, -1, -1,   // marsh
  2, 14, 17, 0,   // downs
  5, 10, 0, -1,   // thickets
  3, 8, 19, 0,   // tallwood
  12, 15, 0, -1,   // tarns
  9, 18, 0, -1,   // meres
);
