// The cassettes of a realm (docs/architecture.md, cassettes): old sealed cases that lie at a wild Loika's bed once he has
// noted all three of her habits. A realm holds 3 to 5 of a kind and one rare
// (station/station/src/realm-cassettes.mjs makes the set; platform/cassettes.mjs hands it in).
// Plain numbers only, so each line has a C twin.
export const CASSETTE_MAX = 6;       // the most a realm's set holds: five ordinary and the rare one
export const CASSETTE_LOOKS_MAX = 3; // the most looks one cassette carries (one copy of each)
// Where one cassette is, by its place in the set: it waits for its owner's habits, lies on the ground of a place, rides in the
// satchel, or is at the Station (a dock took it).
export const CASSETTE_WAITS = 0;
export const CASSETTE_GROUND = 1;
export const CASSETTE_CARRIED = 2;
export const CASSETTE_HOME = 3;   // it went to the Station at a dock and waits there; the Companion keeps only that it did
export const CASSETTE_CARD_LINES = 2 + CASSETTE_LOOKS_MAX + 1;   // the card: title, whose bed, a line a look, what ✓ does
export const CASSETTE_NONE = -1;          // no cassette: no card is open, no cassette in front
export const CASSETTE_PIC_W = 18;         // the Case slot's cassette picture, 18 x 24 (the HUD pack's hud/cassette_card_24 and the rare one), centred at 1x
export const CASSETTE_PIC_H = 24;
