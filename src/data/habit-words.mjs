// The words of a habit that plays, copied letter for letter from the reference (prototypes/exploration/src/data/words.mjs WORDS.habit,
// commit f901589). None is new.
// The tell's line is "<tell> · <card>": the card names the habit and what is still to learn of it.

// The tell of the sleep habit, and its four beats.
export const WORD_TELL_SLEEP = 'she walks a small circle';
export const WORD_BEAT_SLEEP = ['she goes round once', 'she folds her legs', 'her nose goes under her tail', 'her breathing slows'];

// Said when the habit is lost to a heard step, in sight.
export const WORD_LOST = 'It heard you · the habit is lost';

// The card: the habit's name, then what is still to learn ("curling up to sleep · still to learn: her coat"), or "learned".
export const WORD_NAME_SLEEP = 'curling up to sleep';
export const WORD_CARD_JOIN = ' · ';
export const WORD_CARD_STILL = 'still to learn: ';
export const WORD_CARD_KNOWN = ' · learned';
// What is still to learn, by want (data/habit.mjs WANT_*): her coat, her face, and for the sleep card where she goes at first light.
export const WORD_WANT_SLEEP = ['her coat', 'her face', 'where she goes at first light'];
