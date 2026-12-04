// The words of the bottom line under a named Loika in sight, copied letter for letter from the reference (index.html wildCtx and
// hearLineOf; src/data/words.mjs WORDS.ease; commit f901589). None is new. parity/check-words-ease.mjs finds each in the reference.

// Her stage word, by EASE_WORD_* (data/ease.mjs): the first four are her ease (the bolted one reads "ears up": the bar never says
// "gone" of one he can see), then a curled or settling sleeper, then one he has fed today.
export const WORD_EASE_STAGE = ['grazing', 'ears up', 'watching', 'ears up', 'asleep', 'fed'];

// Whether the step in front would be heard, by the gait and then 0 unheard, 1 heard ("creep heard", "walk unheard").
export const WORD_HEAR_CREEP = ['creep unheard', 'creep heard'];
export const WORD_HEAR_WALK = ['walk unheard', 'walk heard'];

// The line a hold ends on, by KEEP_* why (data/ease.mjs; the reference's WORDS.ease.hold less the beat, which says nothing, and the
// one the rewrite cannot reach: the day ends).
export const WORD_KEPT = [
  'Kept still · ten light gone', 'Kept still · its ease changed', 'Kept still · something is starting', 'Kept still · the weather turned',
  'Kept still · the day turned', 'Kept still · lightning is warned', 'Kept still · a plate was lost',
];

// The check button's label at camp by day: the part of day the hold runs to follows (the reference's WORDS.ease.keepTo).
export const WORD_KEEP_TO = 'Keep still · until ';
// The menu's Wait row at camp by day, the same way (WORDS.ease.waitTo); the plain row says "Wait". The screen draws it (ui-2).
export const WORD_WAIT_TO = 'Wait · until ';

// The check button facing a creature it has no hold for: a kind he has not met, and a kind he has met with nothing in the hand (the
// reference's patchAction :2881-2893); the line the second says when pressed, round the kind's name.
export const WORD_CHECK_UNKNOWN = 'Unknown creature';
export const WORD_CHECK_BRING = 'Bring fruit, or Call';
export const WORD_BRING_LINE = ['The ', ' watches you · bring fruit, or Call'];

// Within 2 tiles, the light she still lets him stay: "stay 7" (the number follows).
export const WORD_STAY = 'stay ';
