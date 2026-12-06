// What a wait says of the weather (the reference's waitChanges, index.html:3249-3259): one table, a code and its words copied letter for
// letter. A part is a code (the low five bits) with the way the part names above them (WAIT_WAY_*); the line is the parts in order, joined
// by " · " with the first letter a capital (ui/wait-lines.mjs). Further parts (the cups', the creatures') add codes below WAIT_COUNT and a
// row each in WAIT_WORDS; WAIT_PART_BITS and WAIT_WAY_SHIFT hold up to 31 codes.
export const WAIT_NONE = 0;
export const WAIT_STORM_PASSED = 1;      // "the storm has passed"
export const WAIT_RAIN_SETS_IN = 2;      // the level rises to 2 or more from under 2
export const WAIT_STORM_MOVES = 3;       // the level rises otherwise: way
export const WAIT_STORM_MOVES_OFF = 4;   // the level falls to 0: way
export const WAIT_RAIN_EASES = 5;        // the level falls otherwise
export const WAIT_STORM_CREEPS = 6;      // the same level: way
export const WAIT_FOG_ROLLS_IN = 7;
export const WAIT_FOG_DRIFTS_OFF = 8;
export const WAIT_COUNT = 9;

export const WAIT_WAY_SHIFT = 5;         // a part: code | way << 5
export const WAIT_CODE_MASK = 31;
export const WAIT_WAY_NONE = 0;
export const WAIT_WAY_EAST = 1;
export const WAIT_WAY_WEST = 2;

export const WAIT_WORDS = [
  '',
  'the storm has passed',
  'the rain sets in',
  'the storm moves',
  'the storm moves off',
  'the rain eases',
  'the storm creeps',
  'the fog bank rolls in',
  'the fog bank drifts off',
];

// The way a part names, by WAIT_WAY_*: the word after the part's own ("the storm moves east").
export const WAIT_WAY_WORDS = ['', ' east', ' west'];

// ---- the creatures' parts: what a wait says a creature in view did (the reference's VERB and ROUTINE, walk-lines.mjs) ----
// A creature part is 15 bits: the verb (WCR_*), how many did it (1 to 31), the kind, and whether the Station knows the kind.
// The wait's message numbers hold the weather's parts in their low 16 bits and one creature part each above (CREATURE_MASK).
export const CREATURE_SHIFT = 16;
export const CREATURE_MASK = 0x7fff;
export const WCR_VIEW = 0;
export const WCR_ATE = 1;
export const WCR_EAT = 2;
export const WCR_SEEK = 3;
export const WCR_RUN = 4;
export const WCR_COVER = 5;
export const WCR_SETTLE = 6;
export const WCR_WANDER = 7;
export const WCR_HOLE = 8;
export const WCR_GONE = 9;
export const WCR_ROUTINE = 10;   // back to its routine: the words are the kind's (WORD_WCR_ROUTINE)
export const WCR_N_SHIFT = 4;
export const WCR_N_MASK = 31;
export const WCR_SP_SHIFT = 9;
export const WCR_SP_MASK = 31;
export const WCR_KNOWN_SHIFT = 14;

// What follows "the Loika" (one) and "two Loikas" (several), by WCR_* up to WCR_GONE.
export const WORD_WCR_VERB = [
  ['comes into view', 'come into view'], ['finished its meal', 'finished their meals'], ['is eating', 'are eating'],
  ['heads for the fruit', 'head for the fruit'], ['runs off', 'run off'], ['heads for cover', 'head for cover'],
  ['settles a little more', 'settle a little more'], ['wanders', 'wander'], ['ducks into a hole', 'duck into holes'],
  ['moves out of sight', 'move out of sight'],
];

// Back to its routine, by kind (data/species.mjs): [one, several]; and for a kind the Station has not identified.
export const WORD_WCR_ROUTINE = [
  ['grazes again', 'graze again'], ['pokes about again', 'poke about again'],
  ['potters about again', 'potter about again'], ['climbs about again', 'climb about again'],
  ['waddles about again', 'waddle about again'], ['noses about again', 'nose about again'],
  ['lumbers about again', 'lumber about again'], ['pushes on again', 'push on again'],
  ['strides about again', 'stride about again'], ['is at play again', 'are at play again'],
  ['plods on again', 'plod on again'], ['flutters about again', 'flutter about again'],
  ['picks its way about again', 'pick their way about again'], ['slides along again', 'slide along again'],
  ['walks on again', 'walk on again'], ['floats about again', 'float about again'],
  ['sways along again', 'sway along again'], ['glides about again', 'glide about again'],
  ['hops about again', 'hop about again'], ['rambles about again', 'ramble about again'],
];
export const WORD_WCR_ROUTINE_ANY = ['is at ease again', 'are at ease again'];

// Who it was: "the Loika", "a Loika" (one coming into view), "two Loikas", and for a kind not identified "the creature", "five creatures".
export const WORD_WCR_THE = 'the ';
export const WORD_WCR_A = 'a ';
export const WORD_WCR_AN = 'an ';
export const WORD_WCR_CREATURE = 'creature';
export const WORD_WCR_CREATURES = 'creatures';
