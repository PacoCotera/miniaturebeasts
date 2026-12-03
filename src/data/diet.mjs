// How each kind lives at the bottom line: what it eats or drinks and whether it settles when he keeps
// still, by the game's species number (the reference's species.mjs and walk-data.mjs rows, commit f901589).
// Plain numbers only, so each is a C table. The kinds' names are SPECIES_NAME (data/probe-tiles.mjs);
// the words are data/diet-words.mjs.

export const DIET_KINDS = 20;
// takes the fruit (pays no Data for it)
export const DIET_EATS = Uint8Array.from([1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1]);
// drinks dew
export const DIET_DRINKS = Uint8Array.from([0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0]);
// settles when he keeps still: 0 never, 1 anywhere, 2 in fog only
export const DIET_SETTLE = Uint8Array.from([0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 0]);

// The diet line's forms, in the order of the words (data/diet-words.mjs WORD_DIET): what follows the kind's name.
export const DIET_UNKNOWN = 0;        // the kind is not identified: the line has no name
export const DIET_EATS_FRUIT = 1;
export const DIET_DEW = 2;
export const DIET_NO_FRUIT = 3;
export const DIET_DEW_SETTLES = 4;
export const DIET_DEW_FOG = 5;
export const DIET_NO_FRUIT_SETTLES = 6;
export const DIET_NO_FRUIT_FOG = 7;
// The form of a kind that does not eat fruit, at index drinks * 3 + settle.
export const DIET_FORM = [DIET_NO_FRUIT, DIET_NO_FRUIT_SETTLES, DIET_NO_FRUIT_FOG, DIET_DEW, DIET_DEW_SETTLES, DIET_DEW_FOG];

// The act tag's forms (WORD_ACT): nothing, the Data it pays, the hold-full line.
export const TAG_NONE = 0;
export const TAG_DATA = 1;
export const TAG_FULL = 2;
export const TAG_PAYS = 1;            // the Data one act pays

// The haunt hint's forms (WORD_HINT): none, one for each kind of site (data/creatures.mjs SITE_*),
// and her bed at the dusk's end.
export const HINT_NONE = 0;
export const HINT_REED = 1;
export const HINT_SHORE = 2;
export const HINT_SWEEP = 3;
export const HINT_GROVE = 4;
export const HINT_OUTCROP = 5;
export const HINT_BED = 6;
// by SITE_*: plain land has no word
export const HINT_OF_SITE = [HINT_REED, HINT_SHORE, HINT_SWEEP, HINT_GROVE, HINT_OUTCROP, HINT_NONE];
