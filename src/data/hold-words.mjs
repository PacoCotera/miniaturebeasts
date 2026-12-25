// The words of the hold, the Case and the slabs, as the editor wrote them in the reference (prototypes/exploration/src/data/words.mjs
// WORDS.case, WORDS.block, WORDS.slabTake, walk-lines.mjs and index.html's slab lines, commit f901589). None is new. A screen looks a word
// up by code; a line with a number in it is its two halves, the number between them.

import { WORD_LEFT_CHARGE, WORD_LEFT_WARM, WORD_LEFT_DEW, WORD_LEFT_TUFT, WORD_LEFT_STRIKE } from './pieces-words.mjs';

// The check button.
export const WORD_CHECK_PUSH = 'Push the slab';
export const WORD_CHECK_TAKE_MAT = 'Pick up the Essence';
export const WORD_CHECK_TAKE_FIND = 'Pick up the find';
export const WORD_CHECK_POD = 'Take the pod';
export const WORD_CHECK_DIG = 'Dig up the pod';   // the reference's label for a pod that is buried (index.html:2901)

// The refusals of a step onto a slab or a pod, and of a push.
export const WORD_BLOCK_SLAB = 'A slab · in the way';
export const WORD_BLOCK_POD = 'A pod is there';
export const WORD_SLAB_BUDGE = 'The slab won’t budge that way';

// What a first push found.
export const WORD_PUSHED_POD = 'Pushed · a pod lay under it';
export const WORD_TOOK_POD = 'A pod · it goes home in the crate';
export const WORD_PUSHED_MAT = ['Pushed · +', ' Essence · it feeds the Station'];
export const WORD_PUSHED_FIND = ['Pushed · +', ' Data · it reads traits at home'];

// A full supply: "Your Essence is full (20 of 20) · the Probe holds no more". The supplies in the order of MAT_*.
export const WORD_MATS = ['Energy', 'Data', 'Essence'];
export const WORD_FULL = ['Your ', ' is full (20 of 20) · the Probe holds no more'];

// What is left to take in sight, by kind (LEFT_* order): one, then many.
export const WORD_LEFT_ONE = [
  'a pod', WORD_LEFT_CHARGE[0], WORD_LEFT_WARM[0], WORD_LEFT_DEW[0], WORD_LEFT_TUFT[0], WORD_LEFT_STRIKE[0], 'a pushed slab', 'fruit',
  'a slab to push'
];
export const WORD_LEFT_MANY = [
  'pods', WORD_LEFT_CHARGE[1], WORD_LEFT_WARM[1], WORD_LEFT_DEW[1], WORD_LEFT_TUFT[1], WORD_LEFT_STRIKE[1], 'pushed slabs', 'fruit',
  'slabs to push'
];

// The Case (the Cargo screen). The reference's WORDS.case; the places of the pod's ground by its number.
export const WORD_CASE_TITLE = 'Case';
export const WORD_CASE_SEALED = 'Sealed for home';
export const WORD_CASE_GOES_HOME = ['It all goes home when', 'the expedition ends'];
export const WORD_CASE_BACK = 'field';
export const WORD_CASE_SUPPLY = ['Energy', 'Data', 'Essence'];
export const WORD_CASE_SUPPLY_LINE = ' in the hold';
export const WORD_CASE_FRUIT = 'Fruit';
export const WORD_CASE_FRUIT_HELD = 'in your hand for her';
export const WORD_CASE_FRUIT_NONE = 'none · a bush has some';
export const WORD_CASE_CRATE_FREE = 'A free place';
export const WORD_CASE_CRATE_FREE_HOW = 'End expedition seals a crate here';
export const WORD_CASE_CRADLE_FREE = 'Empty cradle';
export const WORD_CASE_CRADLE_FREE_HOW = 'room for a pod';
export const WORD_CASE_PLACE_FREE = 'Empty place';
export const WORD_CASE_PLACE_FREE_HOW = 'nothing here yet';
export const WORD_CASE_POD = 'Unknown pod';
export const WORD_CASE_POD_HOW = 'picked up';
export const WORD_CASE_POD_AT = 'goes to the nursery';
// Putting a pod of the Case down on the ground in front (editorial 12-24): always "pod" and "it", a sleeper's too.
export const WORD_PUT_DOWN = 'Put down the pod';
// one sentence, set on the Case's two lines under the pod's name (it does not fit one)
export const WORD_PUT_NO_ROOM = ['No free ground near you', 'to put it down'];
export const WORD_PUT_ASK = ['Put ', "'s pod down here?", "'s pod down beside you?"];   // [2] when the pod goes to a tile beside him
export const WORD_PUT_ASK_PLAIN = [null, 'Put this pod down here?', 'Put this pod down beside you?'];
export const WORD_PUT_KEEP = '← Keep it';   // under the ask; the bottom line's back word is the same without its arrow
export const WORD_PUT_KEEP_BACK = 'Keep it';
export const WORD_PUT_DONE = ["'s pod · put down"];
export const WORD_PUT_DONE_PLAIN = 'The pod · put down';
export const WORD_CASE_TOOK = [' · the ', ' · day '];
export const WORD_CASE_SLOT = ['', 'bright wisp', 'whisker', 'claw', 'downy feather', 'shed scale', 'tuft of fleece', 'tuft of coat'];
// on the slot's face: "downy feather" is wider than the slot
export const WORD_CASE_CELL = ['', 'wisp', 'whisker', 'claw', 'feather', 'scale', 'fleece', 'coat'];
export const WORD_CASE_STACK = [
  '', 'Bright wisps', 'Whiskers', 'Shed claws', 'Downy feathers', 'Shed scales', 'Tufts of fleece', 'Tufts of coat',
];
export const WORD_GROUND = ['meadow', 'pond', 'rock', 'wood', 'cave'];
// the same by the ground's number: where a pod was taken, in the Case's line
export const WORD_LAND_OF_GROUND = ['meadow', 'pond edge', 'rock field', 'wood', 'cave'];
