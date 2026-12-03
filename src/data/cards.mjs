// The dusk, night and dawn cards: the art desk's signed paintings, each the Companion's whole frame (450 x 600), shown at 1:1 over
// everything while a card is up. parity/bake-faces.py bakes them from the reference (baked/cards.json and baked/cards/<name>.bin, one
// colour number a pixel). Each comes up once, when the clock crosses into its part of the day, and the check button passes it.
export const CARD_NONE = -1;
export const CARD_DUSK = 0;
export const CARD_NIGHT = 1;
export const CARD_DAWN = 2;
export const CARD_N = 3;
export const CARD_W = 450;
export const CARD_H = 600;
export const CARD_COLOURS = 256;   // a card holds at most this many colours
export const CARD_NAMES = ['dusk', 'night', 'dawn'];
// The cards' pack (baked/pack/cards.pack): card k's colour numbers (CARD_W x CARD_H) at entry 2 * k and its table of CARD_COLOURS
// colours as 4 bytes each (blue, green, red, alpha) at 2 * k + 1.
export const CARD_ENTRIES = 2 * CARD_N;
