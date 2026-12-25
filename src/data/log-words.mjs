// The words of the Log and the tabs of the Companion's faces, as the reference's WORDS.book, WORDS.case, WORDS.riding and WORDS.her give
// them (commit f901589; parity/check-words-11b.mjs compares each with the reference's own). Their order of joining is the reference's: the
// day heading "Day 1", an entry's head "T1 · dawn · the meadow", the met line "A Loika keeps her own places. You call her Mallow.".
export const WORD_LOG_TITLE = 'Log';
export const WORD_LOG_EMPTY = 'Nothing written yet.';
export const WORD_LOG_DAY = 'Day ';
export const WORD_LOG_EARLIER = 'earlier pages';
export const WORD_LOG_MOVES = '▲▼';
export const WORD_LOG_AT_FLAG = 'at the flag';
export const WORD_LOG_FROM_FLAG = ' of the flag';
export const WORD_LOG_WAYS = ['north', 'east', 'south', 'west'];   // by FROM_NORTH .. FROM_WEST, less one
export const WORD_LOG_THE = 'the ';
// Why a Loika has a name, and why the other kinds have none (the owner's #204; the editor desk keeps these two lines).
export const WORD_LOG_MET = ['A Loika keeps her own places. You call her ', '.'];
// A named one of a kind with no routine: its kind's line by species number (a kind not here has none), then the name line.
export const WORD_LOG_MET_KIND = [
  '', 'A Tuikis keeps to her stones. ', 'An Untuva never hurries. ', '', '', '', 'An Azkon stays where she stands. ',
  'A Rupar digs in soft ground. ', '', '', '', 'A Peplos is never still for long. ', '', '', '', '', 'A Wickle sways with the stems. ',
];
export const WORD_LOG_CALL = ['You call this one ', '.'];
export const WORD_LOG_KIND = ' move as a herd · you know them by kind';   // after the kind's plural
export const WORD_LOG_FED = ' took fruit from your hand.';   // after her name: the reference's WORDS.fruit.log
// The rows a note writes (WORDS.book.habit, .near and .find): "<name>, <what she did>, <range>: <what it said>.", the crept-near
// row, and the keepsake row ("<name> left a <item>. In the case.", item by data/hold.mjs ITEM_*).
export const WORD_LOG_NOTE = [', ', ', ', ': ', '.'];
export const WORD_LOG_NEAR = ['Crept to two steps from ', '.'];
export const WORD_LOG_FIND = [' left a ', '. In the case.'];
// by item_noun
export const WORD_LOG_ITEM = ['', 'bright wisp', 'whisker', 'shed claw', 'downy feather', 'shed scale', 'tuft of fleece', 'tuft of coat'];
export const WORD_LOG_HER_PAGE = 'Her page';       // the check button on a marked entry about a wild one met
export const WORD_RIDING_TITLE = 'Riding';
// the Case's middle on its bottom line, the long form first
export const WORD_CASE_PAGES = ['◀ Log, her pages · ▶ Riding', '◀ Log · ▶ Riding'];
export const WORD_CASE_PAGES_LOG = ['◀ Log, her pages', '◀ Log'];   // the same while Riding cannot be opened
export const WORD_NEXT_PAGE = '▶ ';                // the Log's way on to the Case
