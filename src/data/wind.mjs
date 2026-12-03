// The wind: the constants of the hash its heading comes from (the reference's logic/ease.mjs mix), and the words and marks the screens
// show. Plain numbers only.
export const WIND_START = 2166136261;
export const WIND_PRIME = 16777619;
export const WIND_PART_MIX = 0x9e37;
export const WIND_FOLD_MUL = 2246822519;
export const WIND_TURN_UNDER = 1503238554;   // a share under 0.35 of 2^32

// The words that name each hash, as character codes: 'wind', 'wind-turn', 'wind-to'.
export const WIND_TAG = [119, 105, 110, 100];
export const WIND_TAG_TURN = [119, 105, 110, 100, 45, 116, 117, 114, 110];
export const WIND_TAG_TO = [119, 105, 110, 100, 45, 116, 111];

export const WIND_N = 0;
export const WIND_E = 1;
export const WIND_S = 2;
export const WIND_W = 3;
export const WIND_NONE = -1;                  // no wind to show (the place is no land of the realm's)
export const WIND_DIRS = 4;
export const WIND_WORDS = ['wind N', 'wind E', 'wind S', 'wind W'];   // the reference's WORDS.windShort
