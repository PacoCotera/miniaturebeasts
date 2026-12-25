// The words of her page, as the editor wrote them in the reference (WORDS.her, WORDS.pod and WORDS.book in
// prototypes/exploration/src/data/words.mjs, commit f901589). parity/check-probe-words.mjs finds each of them in the reference's text. A
// line with a number or a name in it is its pieces, the value between them.
export const WORD_HER_KIND = 'a wild Loika';
export const WORD_HER_COUNT = ' of ';                          // "<i> of <n>" at the right of the name when more than one is met
export const WORD_HER_MET = ['Met day ', ' · '];               // "Met day <d> · T<t> · <part>"
export const WORD_HER_TURN = 'T';
export const WORD_HER_PLACE = 'the ';                          // before the place's word ("the meadow")
export const WORD_HER_AT_FLAG = 'at the flag';
export const WORD_HER_FROM_FLAG = [' of the flag'];            // "<way> of the flag"
export const WORD_HER_WAYS = ['north', 'east', 'south', 'west'];
export const WORD_HER_FED = 'Fed today';
export const WORD_HER_ASLEEP = 'asleep in her pod';
export const WORD_HER_IN_CASE = 'in the Case';
// "Last seen <today / on an earlier day> · T<t>"; the place is its own line
export const WORD_HER_SEEN = ['Last seen ', 'today', 'on an earlier day'];
export const WORD_HER_GONE = 'Gone home · day ';
export const WORD_HER_POD = 'Her young · a pod ';
export const WORD_HER_POD_BED = 'at her bed';
export const WORD_HER_HOME = 'gone home';
export const WORD_HER_OTHERS = '◀▶ others met';
export const WORD_HER_BACK = 'back';
export const WORD_HER_ROW = ' · her page';                     // "<name> · her page", the field menu's first row
export const WORD_HER_OPEN = 'Her page';
export const WORD_HER_KEEPS = 'Where she keeps';
// The habits' block (WORDS.habit.name, .rooms, .sampleName): a habit's name by row (data/habit.mjs ROW_*), what she has given
// by GOT_* bit order (where she goes, her coat, her face: the order they are drawn in), and the keepsake's item by ITEM_* (0 none).
export const WORD_HER_HABIT = [
  '', 'curling up to sleep', 'calming a wary one', 'shaking dry', 'trundling to fruit', 'napping', 'lighting her tail tip', 'finding dew',
  'slats to the sun', 'bouncing about', 'gazing straight up', 'digging in the stones', 'digging up a bank', 'swaying with the stems',
  'airing her scales', 'hopping down a slope', 'standing firm', 'lumbering to the next fruit',
];
export const WORD_HER_ROOMS = ['where she goes', 'her coat', 'her face'];
// by item_noun
export const WORD_HER_SAMPLE = ['', 'gold fleck', 'whisker', 'shed claw', 'downy feather', 'shed scale', 'tuft of fleece', 'tuft of coat'];
// The keepsake's own noun by habit row ('' says the item's): the Wickle's tuft of her plume.
export const WORD_HER_SAMPLE_OWN = [
  '', '', '', '', '', '', '', '', '', '', 'tuft of her plume', '', '', 'tuft of her plume', '', '', 'tuft of coat', '',
];
export const WORD_HER_SAMPLE_JOIN = ' · ';
