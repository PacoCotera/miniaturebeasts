// The kinds that have cassettes (data/cassette.mjs holds a cassette's own numbers) and when each of their cassettes lies. Plain numbers
// only, so each line has a C twin. A kind is added here when its cassettes are made (platform/cassettes.mjs).
// The Companion's number of the kind of each block of numbers, the Loika's block first (the Station's `seed:no` keys for her stay 0 to 5):
// SP_LOIKA, SP_UNTUVA, SP_RUPAR, SP_PEPLOS, SP_WICKLE, SP_TULIKO, SP_TUIKIS, SP_AZKON of data/species.mjs. A kind is added at the end.
import { PLACE_DEN, PLACE_ROOST, PLACE_GRASS, PLACE_TULIKO_TRUNK, PLACE_BURROW, PLACE_AZKON_SHELTER } from './round.mjs';
export const CASSETTE_BLOCK_SP = [0, 2, 7, 11, 16, 19, 1, 6];
export const CASSETTE_BLOCK_CODE = ['S01', 'S02', 'S08', 'S12', 'S17', 'S20', 'S03', 'S07'];   // the Station's code of each block's kind
// The place (a PLACE_* of data/round.mjs) a cassette of each block lies beside, -1 where the kind has its own rule (the Loika's bed, the
// Untuva's bush): the tile comes from rules/round.mjs round_places_stand. The Tuliko's saddle is left out until its picture is on main.
export const CASSETTE_BLOCK_PLACE = [-1, -1, PLACE_DEN, PLACE_ROOST, PLACE_GRASS, PLACE_TULIKO_TRUNK, PLACE_BURROW, PLACE_AZKON_SHELTER];
export const CASSETTE_SP_LOIKA = 0;   // her cassettes wait until all three of a Loika's habits are noted, any one of another kind's
// How many of a kind he must know before the next of its cassettes lies: the 1st at 1, then 3, 6, 10, 15, and the rare one at 21 (one
// row to tune; a first guess, not measured in play).
export const CASSETTE_KNOWN_STEPS = [1, 3, 6, 10, 15, 21];
export const CASSETTE_NO_OWNER = -1;  // no wild one owns it yet: it lies by the next one he comes to know
// Where it lies, as the Station's sentence says it: 0 by her place (her bed, her bush), 1 where she stops (no bush in her place).
export const CASSETTE_SPOT_PLACE = 0;
export const CASSETTE_SPOT_STOPS = 1;
// A kind's cassette lies at most this many tiles from the thing its words name (hole, flowers, grass, trunk, burrow, rocks).
export const CASSETTE_REACH = 2;
