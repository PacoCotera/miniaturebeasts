// The words of the bottom line under a named Loika in sight, copied letter for letter from the reference (index.html wildCtx and
// hearLineOf; src/data/words.mjs WORDS.ease; commit f901589). None is new. parity/check-words-ease.mjs finds each in the reference.

// Her stage word, by EASE_WORD_* (data/ease.mjs): the first four are her ease (the bolted one reads "ears up": the bar never says
// "gone" of one he can see), then a curled or settling sleeper, then one he has fed today.
export const WORD_EASE_STAGE = ['grazing', 'ears up', 'watching', 'ears up', 'asleep', 'fed'];

// Whether the step in front would be heard, by the gait and then 0 unheard, 1 heard ("creep heard", "walk unheard").
export const WORD_HEAR_CREEP = ['creep unheard', 'creep heard'];
export const WORD_HEAR_WALK = ['walk unheard', 'walk heard'];

// What the message box says when her ease changes in sight, by EASE_SAY_* (data/ease.mjs): [what follows her name, the whole line of
// one with no name]. The sleeper's line says no name (the reference's WORDS.ease.heard, stayHeard, heardTwice, stirred and settled).
export const WORD_EASE_SAY = [
  [' heard that · she is watching', 'It heard that · it is watching'],
  [' looked up · you stayed too long', 'It looked up · you stayed too long'],
  [' heard that again · she is going', 'It heard that again · it is going'],
  ['', 'She stirred · ears up, still curled'],
  [' settles again', 'It settles again'],
  [' only lifts her ears.', 'The Loika only lifts her ears.'],
  [' only lifts her ears.', 'The Loika only lifts her ears.'],
];

// What the message box says of a creature's meal and its settle (the reference's seek case and awardMoment, index.html :3742 and
// :3120-3128): the kind's name goes between the two ends. The first is said when it comes to the fruit, the second when it has eaten, the
// third when it settled and the hold took its Data (the Data's number goes before the first end), the fourth when the hold was full
// (WORD_ACT_TAG's " · Data full (20 of 20)" follows).
export const WORD_MEAL_EATING = ['The ', ' is eating the fruit'];
export const WORD_MEAL_ATE = ['The ', ' ate your fruit'];
// A meal off the screen (the reference's seek case, :3742): the first word, then where, by WHERE_* (data/where.mjs; the reference's
// whereWord, logic/creatures.mjs :16-24). The nine sides name a side of him, "to the side" when it is none.
// [copy: editor] bus b556d2e688 and 62fe9a44d4 (the editor's words, exactly)
export const WORD_NAP = ['The ', ' eats very well, and naps where she ate. Let her sleep.'];
// A named napper is her pod where she lies, and can be taken up until she wakes: her name goes before it.
export const WORD_NAP_NAMED = ' eats very well, and naps where she ate. Take her up while she sleeps.';
// The verb of her going is her kind's own (the editor, design 12-22): by kind, "trundles" for the Untuva and the kinds with no word of
// their own yet, "plods" for the Azkon, "ambles" for the Rupar. It follows her kind whether or not the Station knows it.
export const WORD_NAP_POD = ['The ', ' wakes and ', ' on.'];
export const WORD_NAP_WOKEN = ['Your step wakes the ', '. She ', ' off, and leaves no pod.'];
export const WORD_NAP_GAIT = [
  'trundles', 'trundles', 'trundles', 'trundles', 'trundles', 'trundles', 'plods', 'ambles', 'trundles', 'trundles',
  'trundles', 'trundles', 'trundles', 'trundles', 'trundles', 'trundles', 'trundles', 'trundles', 'trundles', 'trundles',
];
// The same line for a named napper: her name goes after it, then WORD_NAP_WOKEN[1].
export const WORD_NAP_WOKEN_NAMED = 'Your step wakes ';
// A strike wakes her: the editor's words. The kind's name (or her name) goes after the first, then the second.
export const WORD_NAP_STRUCK = ['The strike wakes the ', '. She stays put, and leaves no pod.'];
export const WORD_NAP_STRUCK_NAMED = 'The strike wakes ';
// An Untuva eats at a bush of her round, in his sight: the editor's words (design, lead ruling 12-20). Her name goes before the second.
// Under her name on her page, for a kind with a round (the editor is to check it): the Untuva.
export const WORD_HER_KIND_UNTUVA = 'a wild Untuva';
export const WORD_HER_KIND_TUIKIS = 'a wild Tuikis';
export const WORD_HER_KIND_PEPLOS = 'a wild Peplos';
export const WORD_HER_KIND_RUPAR = 'a wild Rupar';
export const WORD_HER_KIND_AZKON = 'a wild Azkon';
export const WORD_HER_KIND_WICKLE = 'a wild Wickle';
export const WORD_HER_KIND_TULIKO = 'a wild Tuliko';
export const WORD_ROUND_EAT = ' noses under the bush and eats what lies there.';
export const WORD_ROUND_BURIED = 'She stops, face to the moss. Something\'s buried here.';   // the editor's words (design 12-28)
export const WORD_MEAL_AWAY = 'Something ate the fruit ';
// The same for a kind that drinks at a full dew cup (rules/seek.mjs): the editor's words (design 12-18).
export const WORD_DREW_EATING = ['The ', ' is drinking the dew'];
export const WORD_DREW_AWAY = 'Something drank the dew ';
export const WORD_WHERE = [
  'near the overhang', 'under a tree', 'by a bush', 'by a hole', 'by the water',
  'to the side', 'to the east', 'to the west', 'to the north', 'to the north-east', 'to the north-west',
  'to the south', 'to the south-east', 'to the south-west',
];
export const WORD_SETTLED_PAID = ['+', ' Data · the ', ' settled'];
export const WORD_SETTLED_FULL = ['The ', ' settled'];
// A bonded settler (the Tuikis, the Peplos) is named and sleeps in her pod tonight (the editor 12-28): the Data before her name when it
// was paid, the hold's tag (data/diet-words.mjs WORD_ACT_TAG) after the line when the hold is full. The whole fits the message box with
// the longest name of either kind (ui/moment-lines.test.mjs).
export const WORD_SETTLED_POD = [' Data · ', ' settled · she sleeps in her pod tonight']

// The line a hold ends on, by KEEP_* why (data/ease.mjs; the reference's WORDS.ease.hold less the beat, which says nothing, and the
// one the rewrite cannot reach: the day ends).
// By code from data/ease.mjs KEEP_SAY_FIRST: what a creature in sight did that is no habit (the editor, 12-26).
export const WORD_KEPT_SAY = [
  'falling asleep where she stopped', 'curling up against the rain', 'starting to glow', 'finishing up',
];
export const WORD_KEPT_LEAD = 'Kept still · ';   // the lead of a hold that ended on a tell, before whose habit it was
export const WORD_KEPT = [
  'Kept still · ten light gone', 'Kept still · her ease changed', 'Kept still · something is starting', 'Kept still · the weather turned',
  'Kept still · the day turned', 'Kept still · lightning is warned', 'Kept still · a plate was lost',
];

// The check button's label at camp: the part of day the hold runs to follows (the reference's WORDS.ease.keepTo).
export const WORD_KEEP_TO = 'Keep still · until ';
// The same label at night while a fed Loika's pod lies untaken (the top line says "Take her up"): the press leaves her there.
export const WORD_LEAVE_TO = 'Leave her until ';
// The menu's Wait row at camp, the same way (WORDS.ease.waitTo); the plain row says "Wait". The screen draws it (ui-2).
export const WORD_WAIT_TO = 'Wait · until ';

// The check button facing a creature it has no hold for: a kind he has not met, and a kind he has met with nothing in the hand (the
// reference's patchAction :2881-2893); the line the second says when pressed, round the kind's name.
export const WORD_CHECK_UNKNOWN = 'Unknown creature';
export const WORD_CHECK_BRING = 'Bring fruit, or Call';
export const WORD_BRING_LINE = ['The ', ' watches you · bring fruit, or Call'];

// Within 2 tiles, the light she still lets him stay: "stay 7" (the number follows).
export const WORD_STAY = 'stay ';
