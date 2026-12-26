import { SP_LOIKA, SP_TUIKIS, SP_UNTUVA, SP_AZKON, SP_RUPAR, SP_PEPLOS, SP_TULIKO } from './species.mjs';
// The Riding page's words when no mibi is home yet (the reference's drawRidingNone and WORDS.riding, commit f901589). None is new.
export const WORD_RIDING_NONE = 'No mibi yet';
export const WORD_RIDING_BRING = ['Bring a pod home,', 'raise it at the Station.'];
export const WORD_RIDING_ALSO = 'also riding';       // the row of the three places beside the one who leads
export const WORD_RIDING_PAGES = '◀ ▶ pages';        // the bottom line's middle
// The page when a mibi is with you (working words for the editor, riding-page-1): nobody along but the Station holds mibis; no grown one
// along but young ones ride; where she is; and what her kind does for you on the trip, by kind (the short forms of the game's own words:
// the Loika's calm, the Tuikis's fog and dark, the Untuva's buried pods, the Rupar's earth banks, the Tuliko's water and scree, the
// Peplos's weather, the Azkon's lee). A kind with no help in the game has no line.
export const WORD_RIDING_NOBODY = 'Nobody is with you';
export const WORD_RIDING_TAKE = 'take one along at the Station';
export const WORD_RIDING_NO_HEEL = 'None at your heel';
export const WORD_RIDING_HEEL = 'at your heel';
export const WORD_RIDING_WAITS = 'waiting here';
export const WORD_RIDING_HELP = [];
WORD_RIDING_HELP[SP_LOIKA] = 'calming a wary one';
WORD_RIDING_HELP[SP_TUIKIS] = 'lighting fog and dark';
WORD_RIDING_HELP[SP_UNTUVA] = 'smelling buried pods';
WORD_RIDING_HELP[SP_AZKON] = 'sheltering you from storms';
WORD_RIDING_HELP[SP_RUPAR] = 'digging up earth banks';
WORD_RIDING_HELP[SP_PEPLOS] = 'reading the weather';
WORD_RIDING_HELP[SP_TULIKO] = 'crossing water and scree';
