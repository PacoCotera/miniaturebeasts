// The cassettes of a realm (docs/architecture.md, cassettes): old sealed cases that lie by a wild one's place once he knows enough of her
// kind. A realm holds 3 to 5 of a kind and one rare (station/station/src/realm-cassettes.mjs makes the set; platform/cassettes.mjs
// hands it in). Plain numbers only, so each line has a C twin.
export const CASSETTE_BLOCK = 6;     // the most one kind's set holds: five ordinary and the rare one
export const CASSETTE_MAX = CASSETTE_BLOCK * 8;   // eight kinds may have cassettes; a cassette's number is its kind's block x CASSETTE_BLOCK + its place
export const CASSETTE_CARD_ROOM = 350;   // the screen pixels a card's text lines have (box 434 wide, text from 72, 12 spare at the right)
export const CASSETTE_LOOKS_MAX = 3; // the most looks one cassette carries (one copy of each)
// Where one cassette is, by its place in the set: it waits for its owner's habits, lies on the ground of a place, rides in the
// satchel, or is at the Station (a dock took it).
export const CASSETTE_WAITS = 0;
export const CASSETTE_GROUND = 1;
export const CASSETTE_CARRIED = 2;
export const CASSETTE_HOME = 3;   // it went to the Station at a dock and waits there; the Companion keeps only that it did
export const CASSETTE_SEALED = 4;   // it was sealed into a crate at an End and waits there for the dock to take it
export const CASSETTE_CRATE_MAX = 8;   // the most one crate carries: the satchel's places (data/hold.mjs SATCHEL)
export const CASSETTE_CARD_LINES = 2 + CASSETTE_LOOKS_MAX + 1;   // the card: title, whose bed, a line a look, what ✓ does
export const CASSETTE_NONE = -1;          // no cassette: no card is open, no cassette in front
export const CASSETTE_PIC_W = 32;         // the Case slot's cassette picture, 32 x 32: the signed amber drop (HUD pack, cassette_card_24 and the rare)
export const CASSETTE_PIC_H = 32;
