// The words of her prints as the reference's WORDS.prints, WORDS.book.prints and WORDS.haunt give them (commit f901589,
// src/data/words.mjs). A line with a name or a time in it is its pieces, the value between them.
export const WORD_PRINTS_READ = 'Read her prints';                  // the check button's label
export const WORD_PRINTS_READ_CTX = 'read the prints she left';     // its short context, beside the label
export const WORD_PRINTS_WAS_HERE = ' was here ';                   // "<name> was here <when>"
export const WORD_PRINTS_BOLTED = ' was here · she bolted';         // after her name
export const WORD_PRINTS_PAGE = ' · her page has it';               // the read is on her page
export const WORD_PRINTS_BED = 'her bed';
export const WORD_PRINTS_ANY = 'another haunt';
export const WORD_HAUNT_EMPTY = ' · empty';                         // after the haunt's name on its card (a stand-in)
export const WORD_PRINTS_FOLLOW = 'Follow';                         // the card's check button, her prints pointing (a stand-in)
export const WORD_PRINTS_TRAIL = ' has her trail: toward ';  // "<name> has her trail: toward <place>", the card's orange line (a stand-in)
export const WORD_PRINTS_WENT = [' and left for ', ' '];            // "... and left for <place> <when she left>": the dew's prints point

// When she was there, by part of day (dawn to night), today's prints and yesterday's.
export const WORD_PRINTS_WHEN = ['at first light', 'this morning', 'at midday', 'this afternoon', 'at dusk', 'in the night'];
export const WORD_PRINTS_WHEN_YDAY = [
  'at first light yesterday', 'yesterday morning', 'at midday yesterday', 'yesterday afternoon', 'at dusk yesterday', 'in the night',
];
// When she left for the haunt the dew's prints point to, by part of day.
export const WORD_PRINTS_LEFT_AT = ['at first light', 'in the morning', 'at midday', 'in the afternoon', 'at dusk', 'at nightfall'];
// Where she went, by the haunt's kind (data/diet.mjs HINT_REED to HINT_OUTCROP, from 1; none for her bed, which has its own word).
export const WORD_PRINTS_PLACE = ['', 'the reed bank', 'the shore', 'the tall grass', 'the grove', 'the rocks'];

// The Log's entry for her prints: "Prints in the grass. <name> was here <when>."
export const WORD_LOG_PRINTS = ['Prints in the grass. ', '.'];

// Her page's rows of where she keeps, by the haunt's kind (data/diet.mjs HINT_*: none, reeds, water, tall grass, shade, lookout, her bed).
export const WORD_HER_HAUNT = [
  '', 'at the reeds', 'at the water', 'in the tall grass', 'in the shade', 'on the lookout', 'her bed', 'at a fruit bush',
  'where the dew is', 'at her flowers', 'asleep at her flowers', 'by her rocks', 'asleep at her rock', 'out among the rocks',
  'in her grass', 'where her grass ends', 'asleep in her grass', 'out in the wood', 'out in the open', 'asleep in the wood',
  'among the stones', 'at her hole', 'in the sun', 'at her bank', 'asleep at her burrow', 'by her stones',
];
// The morning find's words (working words; editorial's table, release-b-words-morning-find): her prints by the camp, in the night. Her
// way at first light reads as the plain print's words.
export const WORD_PRINTS_CAMP = 'Prints by the camp';   // the heading of the card of the find's night print (editor's words)
export const WORD_DOT = ' · ';                           // where the card's row breaks
export const WORD_PRINTS_CAME_BY = ' came by in the night';   // "<name> came by in the night"
