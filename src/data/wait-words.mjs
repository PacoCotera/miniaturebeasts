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
