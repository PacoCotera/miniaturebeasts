// The codes of the once-flags: one number for each key the reference can put in its `found` list (commit f901589).
// Written by parity/bake-once.mjs; never edited by hand. These numbers are in saves and never change:
// a new flag is appended, a code is never reused. 0 is none.
// A tile's `met:` code is ONCE_MET plus the tile's number for the reference's tiles, ONCE_MET_OWN plus the number
// after them for the rest (data/once-met.mjs does it). The codes between are the partner's lines (data/partner.mjs), no tile.
export const ONCE_N = 106;
export const ONCE_FRUIT = 9;            // the fruit sign, key fruithelp
export const ONCE_TEACH_EATS = 50;      // key teach:eats: the teaching line for a Loika eating from his hand
export const ONCE_MET = 54;              // met:tracks; the 36 `met:` codes follow in the order of the tiles
export const ONCE_MET_OWN = 96;          // met:landmark; the rewrite's own tiles' 10 `met:` codes follow
export const ONCE_BEYOND = 106;         // the first pod reached the Station, no tile (the land beyond on the start map)
// The reference's spelling of each code, read only by the converter and the migration.
export const ONCE_KEY = [
  '',
  "shield", "bank", "strayexp", "warn", "hudstorm", "callintro",
  "fogbank", "muffled", "fruithelp", "putdown", "mark!", "mark?",
  "markf", "markfs", "mark…", "warmstone", "tuft", "press",
  "strike", "fogdew", "cmp.hint.untuvaMeal", "calmkeep", "sign:pod", "sign:t",
  "sign:b", "sign:k", "sign:kw", "sign:beacon", "sign:skull", "sign:burrow",
  "sign:water", "sign:soft", "sign:bank", "sign:deep", "sign:pin", "mapintro",
  "odds", "warnMap", "stormdir", "oddsPeak", "callplace", "hudfog",
  "wary", "coach", "callmap", "pinoff", "rider", "wedged",
  "teach:nightpod", "teach:eats", "teach:near", "teach:heard", "teach:tell", "met:tracks",
  "met:beat", "met:strike", "met:bolt", "met:hollow", "met:storm", "met:pin",
  "met:beacon", "met:flag", "met:skull", "met:gate", "met:fogbank", "met:pod",
  "met:ring", "met:trail", "met:wpod", "met:tab", "met:stone", "met:warm",
  "met:charged", "met:warned", "met:call", "met:shield", "met:shelter", "met:full",
  "met:bank", "met:fruit", "met:bubN", "met:bubQ", "met:bubF", "met:bubS",
  "met:tuft", "met:press", "met:dew", "met:untuva", "met:partner", "rw:glowfog",
  "rw:glowdark", "rw:calm", "rw:ringmore", "rw:hide", "rw:nose", "met:landmark",
  "met:landmarkq", "met:bed", "met:keeps", "met:seen", "met:dots", "met:way",
  "met:target", "met:reach", "met:cursor", "rw:beyond",
];
// The tile of data/probe-tiles.mjs each code opens in the Probe's list of signs met (metTiles :1085), -1 for none.
export const ONCE_TILE = [
  -1, 22, 25, 23, 20, 5, 21, 11, 11, 26, 26, 27, 28, 29, 29, 30, 18, 31,
  32, 2, 33, 34, 35, 12, 0, 1, 3, 4, 7, 9, 10, 10, 10, 10, 10, 6,
  8, 23, 20, 5, 5, 21, 11, 27, 29, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17,
  18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35,
  -1, -1, -1, -1, -1, -1, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, -1,
];
