// The words of the Probe screen, as the reference writes them (index.html drawProbe, tuning.mjs PRICE; commit f901589).
// parity/check-probe-words.mjs finds each of them in the reference's text.
export const WORD_PROBE = 'Probe';
export const WORD_TIER = 'tier ';
export const WORD_SHIELD = 'Shield';
export const WORD_REACH = 'Reach';
export const WORD_HOLD = 'Hold';
export const WORD_EXPLORED = [' of ', ' explored'];                       // "<filled> of <total> explored"
export const WORD_LANDMARKS = ['Landmarks · ', ' of ', ' found'];   // "Landmarks · <found> of <total> found"
export const WORD_TIER_TWO = ['Tier 2 · needs ', ' Energy + ', ' Data'];   // with the two prices between; line one of the price band
export const WORD_TIER_TWO_WHERE = 'Station · Companion room · Upgrade';   // line two: the way to the Upgrade panel
export const WORD_MARKS = 'Map marks';
export const WORD_SIGNS = 'Signs you’ve met';
export const WORD_SIGNS_NONE = 'Signs you meet gather here';
export const WORD_GUIDE = 'Field guide';
export const WORD_GUIDE_NONE = 'No species identified yet';
