// The cassettes of a realm (docs/architecture.md, cassettes): old sealed cases that lie by a wild one's place once he knows enough of her
// kind. A realm holds 3 to 5 of a kind and one rare (station/station/src/realm-cassettes.mjs makes the set; platform/cassettes.mjs
// hands it in). Plain numbers only, so each line has a C twin.
import { SP_LOIKA, SP_UNTUVA } from './species.mjs';
export const CASSETTE_BLOCK = 6;     // the most one kind's set holds: five ordinary and the rare one
export const CASSETTE_KINDS_MAX = 8; // the kinds that may have cassettes: all eight
export const CASSETTE_MAX = CASSETTE_BLOCK * CASSETTE_KINDS_MAX;   // a cassette's number is its kind's block x CASSETTE_BLOCK + its place
// The Companion's number of the kind of each block, the Loika's block first (the Station's `seed:no` keys for her stay 0 to 5). A kind
// is added here when its cassettes are made (platform/cassettes.mjs).
export const CASSETTE_BLOCK_SP = [SP_LOIKA, SP_UNTUVA];
export const CASSETTE_NO_OWNER = -1;  // no wild one owns it yet: it lies by the next one he comes to know
// Where it lies, as the Station's sentence says it: 0 by her place (her bed, her bush), 1 where she stops, for an Untuva whose place has no bush.
export const CASSETTE_SPOT_PLACE = 0;
export const CASSETTE_SPOT_STOPS = 1;
// How many of a kind he must know before the next of its cassettes lies: the 1st at 1, then 3, 6, 10, 15, and the rare one at 21 (one row
// to tune; a first guess, not measured in play).
export const CASSETTE_KNOWN_STEPS = [1, 3, 6, 10, 15, 21];
export const CASSETTE_LOOKS_MAX = 3; // the most looks one cassette carries (one copy of each)
// Where one cassette is, by its place in the set: it waits for its owner's habits, lies on the ground of a place, rides in the
// satchel, or is at the Station (a dock took it).
export const CASSETTE_WAITS = 0;
export const CASSETTE_GROUND = 1;
export const CASSETTE_CARRIED = 2;
export const CASSETTE_HOME = 3;   // it went to the Station at a dock and waits there; the Companion keeps only that it did
export const CASSETTE_CARD_LINES = 2 + CASSETTE_LOOKS_MAX + 1;   // the card: title, whose bed, a line a look, what ✓ does
export const CASSETTE_NONE = -1;          // no cassette: no card is open, no cassette in front
export const CASSETTE_PIC_W = 18;         // the Case slot's cassette picture, 18 x 24 (the HUD pack's cassette_card_24 and the rare one)
export const CASSETTE_PIC_H = 24;
