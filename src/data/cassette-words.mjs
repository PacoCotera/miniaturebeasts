// The words of a cassette: the check button's, the card before it is taken (picture 1 of the walkthrough, owner 12-11), and the answers.
export const WORD_CHECK_LOOK_CASSETTE = 'Look at it';
export const WORD_CHECK_TAKE_CASSETTE = 'Take it';
export const WORD_CASSETTE_TITLE = 'A cassette';
export const WORD_CASSETTE_BY = ' · one copy of each';   // after the place the card names
export const WORD_CASSETTE_RARE_TITLE = 'A rare cassette';   // the rare one carries one look: "one copy"
export const WORD_CASSETTE_RARE_BY = ' · one copy';
// The kind of a cassette, the small second word after the title (data/species.mjs numbers).
export const WORD_CASSETTE_KIND = {
  0: 'Loika', 1: 'Tuikis', 2: 'Untuva', 6: 'Azkon', 7: 'Rupar', 11: 'Peplos', 16: 'Wickle', 19: 'Tuliko',
};
// The place a cassette lies, the owner's name between, by the kind's number (the editor's words): by her bed; by her bush, or where she
// naps when her place has no bush.
export const WORD_CASSETTE_PLACE = {
  0: ['by ', "'s bed"], 1: ['by ', "'s burrow"], 2: ['by ', "'s bush"], 6: ['by ', "'s rocks"], 7: ['by ', "'s hole"],
  11: ['by ', "'s flowers"],
  16: ['in ', "'s long grass"], 19: ['by ', "'s trunk"],
};
export const WORD_CASSETTE_PLACE_STOPS = { 2: ['where ', ' naps'] };
export const WORD_CASSETTE_PLACE_STONE = { 1: ['by ', "'s stone"] };   // a Tuikis's cassette by a plain outcrop, where no hole or hollow is
export const WORD_CASSETTE_TAKE = '✓ take it · one satchel place';
export const WORD_CASSETTE_FULL = 'The satchel is full · the cassette stays where it is';
export const WORD_TOOK_CASSETTE = 'The cassette is in your satchel';
// The line said once when a cassette comes to lie: it, then the place (WORD_CASSETTE_PLACE).
export const WORD_CASSETTE_LIES = 'Something lies ';
// The nightfall line, the owner's name between (picture 2 of the walkthrough, owner 12-11).
export const WORD_NIGHT_CASSETTE = ['Nightfall · ', "'s cassette rides home in the satchel"];
