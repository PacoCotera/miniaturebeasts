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

// A note (WORDS.habit): "<name> · <what she does> · <range> · <what it gave>" then the tail. What she does: a plain sight, or asleep.
export const WORD_NOTE_STILL = 'keeping still';
export const WORD_NOTE_ASLEEP = 'asleep, curled up';
export const WORD_NOTE_RANGE = ['from far', 'from mid range', 'from near'];
// What a note gave, by GOT_* bit (coat, face, where she goes), and the shape it says when it gave nothing: a plain sight's, and a sleeper's.
export const WORD_NOTE_GAVE = ['her coat', 'her face', 'where she goes'];
// (A note on the sleep habit in play says where she goes as the card does: WORD_WANT_SLEEP.)
export const WORD_NOTE_SHAPE_STILL = 'a small shape in the grass';
export const WORD_NOTE_SHAPE_SLEEP = 'a round shape low in the grass';
// The tail: the first note of a habit, the day's first sighting of her (each adds 1 Data), a stirring sleeper, a keepsake by item
// (data/hold.mjs ITEM_*, 0 is none), and a full satchel.
export const WORD_NOTE_FIRST = ' · +1 Data';
export const WORD_NOTE_SIGHTING = ' · a sighting · +1 Data';
export const WORD_NOTE_STIRRED = ' · she is stirring · no keepsake until she settles';
export const WORD_NOTE_SAMPLE = ['', '', ' · a whisker for the Station', ' · a shed claw for the Station'];
export const WORD_NOTE_NO_ROOM = ' · The satchel is full · the sample stays';
