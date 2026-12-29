// The kinds that have cassettes (data/cassette.mjs holds a cassette's own numbers) and when each of their cassettes lies. Plain numbers
// only, so each line has a C twin. A kind is added here when its cassettes are made (platform/cassettes.mjs).
// The Companion's number of the kind of each block of numbers, the Loika's block first (the Station's `seed:no` keys for her stay 0 to 5):
// SP_LOIKA, SP_UNTUVA, SP_RUPAR, SP_PEPLOS, SP_WICKLE, SP_TULIKO, SP_TUIKIS, SP_AZKON of data/species.mjs. A kind is added at the end.
export const CASSETTE_BLOCK_SP = [0, 2, 7, 11, 16, 19, 1, 6];
export const CASSETTE_BLOCK_CODE = ['S01', 'S02', 'S08', 'S12', 'S17', 'S20', 'S03', 'S07'];   // the Station's code of each block's kind
export const CASSETTE_SP_UNTUVA = 2;   // SP_UNTUVA of data/species.mjs
export const CASSETTE_SP_RUPAR = 7;   // SP_RUPAR: her cassette lies a tile clear of her hole
export const CASSETTE_SP_TUIKIS = 1;   // SP_TUIKIS: and a tile clear of her burrow
export const CASSETTE_SP_LOIKA = 0;   // her cassettes wait until all three of a Loika's habits are noted, any one of another kind's
// How many of a kind he must know before the next of its cassettes lies: the 1st at 1, then 3, 6, 10, 15, and the rare one at 21 (one
// row to tune; a first guess, not measured in play).
export const CASSETTE_KNOWN_STEPS = [1, 3, 6, 10, 15, 21];
export const CASSETTE_NO_OWNER = -1;  // no wild one owns it yet: it lies by the next one he comes to know
// Where it lies, as the Station's sentence says it: 0 by her place (her bed, her bush), 1 where she stops (no bush in her place).
export const CASSETTE_SPOT_PLACE = 0;
export const CASSETTE_SPOT_STOPS = 1;
// a Tuikis's cassette by a plain outcrop: "by Beryl's stone" (her burrow is no hole or hollow there)
export const CASSETTE_SPOT_STONE = 2;
// A kind's cassette lies at most this many tiles from the thing its words name (hole, flowers, grass, trunk, burrow, rocks).
export const CASSETTE_REACH = 2;
