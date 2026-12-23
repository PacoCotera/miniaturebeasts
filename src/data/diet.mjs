// The bottom line's diet forms: which form follows a kind's name, by the kind's eats, drinks and settle
// (data/species.mjs; the reference's dietLine, index.html, commit f901589). Plain numbers only, so each is
// a C table. The kinds' names are data/species-words.mjs; the words are data/diet-words.mjs.

// The diet line's forms, in the order of the words (data/diet-words.mjs WORD_DIET): what follows the kind's name.
export const DIET_UNKNOWN = 0;        // the kind is not identified: the line has no name
export const DIET_EATS_FRUIT = 1;
export const DIET_DEW = 2;
export const DIET_NO_FRUIT = 3;
export const DIET_DEW_SETTLES = 4;
export const DIET_DEW_FOG = 5;
const DIET_NO_FRUIT_SETTLES = 6;
const DIET_NO_FRUIT_FOG = 7;
// The form of a kind that does not eat fruit, at index drinks * 3 + DIET_SETTLE_FORM[its settle]: none, settles, in fog.
export const DIET_FORM = [DIET_NO_FRUIT, DIET_NO_FRUIT_SETTLES, DIET_NO_FRUIT_FOG, DIET_DEW, DIET_DEW_SETTLES, DIET_DEW_FOG];
// The line says "settles" alike for a burrow and for anywhere: by SETTLE_* (data/species.mjs): none, settles, settles, in fog.
export const DIET_SETTLE_FORM = [0, 1, 1, 2];

// The act tag after the diet words of a creature that settles (WORD_ACT_TAG): none, the Data its settle pays, the hold full of Data.
export const TAG_NONE = 0;
export const TAG_DATA = 1;
export const TAG_FULL = 2;

// The haunt hint's forms (WORD_HINT): none, one for each kind of site (data/creatures.mjs SITE_*),
// and her bed at the dusk's end.
export const HINT_NONE = 0;
export const HINT_REED = 1;
export const HINT_SHORE = 2;
export const HINT_SWEEP = 3;
export const HINT_GROVE = 4;
export const HINT_OUTCROP = 5;
export const HINT_BED = 6;
export const HINT_FRUIT = 7;   // an Untuva at a fruit bush of her round
export const HINT_BURROW = 8;  // a Tuikis lighting her tail at her burrow (never kept on her page: a hint under her only)
export const HINT_FOG = 9;     // a Tuikis lighting her tail in a fog bank
// 10 is the Peplos's roost on her page (data/her.mjs HAUNT_ROOST), never a hint
// 11 to 19 are haunts of her page too (data/her.mjs)
export const HINT_STONES = 20; // a Tuikis digging in among the stones: kept on her page and the map by a far note of it
// by SITE_*: plain land has no word
export const HINT_OF_SITE = [HINT_REED, HINT_SHORE, HINT_SWEEP, HINT_GROVE, HINT_OUTCROP, HINT_NONE];
