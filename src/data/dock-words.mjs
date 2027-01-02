// The words of the dock's rules, the reference's own (exploration/src/data/field-lines.mjs DOCK_TEXT first and again; field-words.mjs
// PRESS_TEXT.docked). The text of a code is the editor's; by DOCK_SAY_* number.
export const WORD_DOCK_SAY = [
  'Docked · the field waits · what you carry comes home when the expedition ends, at the start · lift to go on',
  'Docked · lift to go on',
  'Docked · lift the Companion to explore',
  'The Probe is broken · docking mends it free',
];

// What the Station says when it has taken the crates (the reference's syncStation line): "The Station has them · 2 pods", "· 1 pod", or "·
// the supplies" when the crates held none.
export const WORD_STATION_HAS = 'The Station has them · ';
export const WORD_STATION_HAS_PODS = [' pod', ' pods'];
export const WORD_STATION_HAS_SUPPLIES = 'the supplies';

// The chip in the top bar while the field is frozen (DOCK_TEXT.chip), and the sealed screen's check button and middle while docked
// (LINE_OK.lift, LINE_MID.dockedLift): the next expedition starts only undocked.
export const WORD_DOCK_CHIP = 'Docked';
export const WORD_LIFT_TO_EXPLORE = 'Below: Lift the Companion';
export const WORD_LIFT_TO_GO_OUT = 'Lift to go out';   // the sealed screen's check once the Station has the crates
export const WORD_DOCKED_LIFT_OUT = 'docked · lift to go out';
export const WORD_DOCKED_LIFT = 'docked · lift to explore';
export const WORD_PROBE_BROKEN = 'the Probe is broken';   // the sealed screen's middle while the Probe is broken (LINE_MID.probeBroken)

// The docked screen's card (editorial) and the bottom line under it while the Companion is seated in the middle of an expedition.
export const WORD_DOCKED_TITLE = 'Docked at the Station';
export const WORD_DOCKED_HOLD = 'Your finds stay in the hold.';   // under the title when the hold carries pods or supplies
export const WORD_DOCKED_WAIT = 'The field waits for you.';      // under the title when it carries nothing
export const WORD_DOCKED_LINE = 'Lift the Companion to go on';
