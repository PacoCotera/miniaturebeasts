// The words of the screens, keyed by a code, as the editor wrote them in the reference (prototypes/exploration/src/data/words.mjs, field-lines.mjs, line-words.mjs, commit f901589).
// None is new. Each row names the code of the thing it says; a screen looks a word up by code and never builds a sentence from parts a rule sent.

export const WORD_CHECK_PICK = 'Pick up the fruit';
export const WORD_CHECK_VEILED = 'Veiled · Call to see';
export const WORD_CHECK_FULL = 'Hands full';
export const WORD_NOTHING_SEEN = 'nothing in sight to take';
export const WORD_EXPLORED = 'explored';
export const WORD_NOTHING_LEFT = 'nothing left to take';
export const WORD_FRUIT = 'fruit';
export const WORD_CLOSE_BY = 'close by';
export const WORD_TOOK_FRUIT = '+1 fruit · in your hand for her';
export const WORD_FRUIT_HELD = 'Fruit · in your hand for her';
export const WORD_FRUIT_NONE = 'Fruit · none · a bush has some';
export const WORD_PLACE_MEADOW = 'Meadow';

// "n to take", for the bottom line's short form.
export const WORD_TO_TAKE = ' to take';
export const WORD_MORE_TO_TAKE = ' more to take';

// The refusals of a step, WORDS.block of the reference, and the one for a thing under the veil.
export const WORD_BLOCK_WATER = 'Water · no way across';
export const WORD_BLOCK_TREE = 'Tree · in the way';
export const WORD_BLOCK_STONE = 'Stone · in the way';
export const WORD_BLOCK_ROCK = 'Steep rock · no way over';
export const WORD_BLOCK_THING = 'In the way';
export const WORD_BLOCK_VEILED = 'Something is there under the veil · ))) Call to see';

// The compass words, in the order of the WAY_* codes (data/walk.mjs).
export const WORD_WAY = ['close by', 'north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
