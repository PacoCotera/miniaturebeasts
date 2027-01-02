// The words of the bottom line for an identified kind, copied letter for letter from the reference
// (index.html dietLine; src/data/line-words.mjs DIET_TEXT; src/data/words.mjs WORDS.haunt,
// WORDS.her.bed and WORDS.creature.holdFull; commit f901589). One is new: the Peplos's long line, which says she settles at dawn too
// (the editor, bus b27a2c2ad0, peplos-dawn-2; docs/differences.md). parity/check-words-diet.mjs finds each other in the reference.

// After the kind's name, by DIET_* (data/diet.mjs); the first is the unknown line, which carries no name.
export const WORD_DIET = [
  'Unknown creature · watch what it does',
  ' · eats fruit',
  ' · drinks dew',
  ' · doesn’t eat fruit',
  ' · drinks dew · settles when you keep still',
  ' · drinks dew · settles at dawn or in fog',
  ' · doesn’t eat fruit · settles when you keep still',
  ' · doesn’t eat fruit · settles in fog when you keep still',
];

// The act tag after the diet words, by TAG_* (data/diet.mjs): the reference's actTag, " · +" ACT_DATA " Data" and " · " holdFull.
export const WORD_ACT_TAG = ['', ' · +1 Data', ' · Data full (20 of 20)'];

// The haunt hint under a wild one, by HINT_*: the word of her haunt, or "her bed" at the dusk's end.
export const WORD_HINT = [
  '', ' · at the reeds', ' · at the water', ' · in the tall grass', ' · in the shade', ' · on the lookout', ' · her bed',
  ' · at a fruit bush', ' · at her burrow', ' · in the fog', '', '', '', '', '', '', '', '', '', '', ' · among the stones',
];

// The teaching line of a named Loika in sight when no fruit is in the hand (the reference's WORDS.pod.fruitTeach and fruitTeachShort):
// the long form's two ends around her name while the whole line is at most TEACH_LONG_MAX letters, else her name and the short end.
export const WORD_TEACH_FRUIT_LONG = ['Fruit from a bush · ', ' eats from your hand'];
export const WORD_TEACH_FRUIT_SHORT = ' eats fruit · pick it from a bush';
export const TEACH_LONG_MAX = 44;

// The top line while his hand is empty, a Loika is met and not fed, by day: it leads to the fruit ("Fruit north · feed Mallow by hand",
// the editor's words, bus 8b6b20; the longest, "Fruit south-west · feed Dunnock by hand", is 39 letters; at the bush it says what to press).
export const WORD_GOAL_FRUIT = ['Fruit ', ' · feed ', ' by hand'];
// The first rung in a rock or wood place of another land, where no Loika lives (rules/follow.mjs follow_any_kind): "Find a creature · keep
// still", or the nearest named one's name and the second.
export const WORD_GOAL_CREATURE = 'Find a creature · keep still';
export const WORD_GOAL_CREATURE_NEAR = ' · keep still near her';
export const WORD_GOAL_FRUIT_HERE = ['Fruit here · press ✓ on the bush', 'Fruit here · press ✓ to pick it up'];   // a bush, the ground
