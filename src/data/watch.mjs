// The watch view and the field note card (pictures 04 and 05 of walk-pictures-2): where each part stands on the 450 x 600 screen, in page
// pixels (the view starts at BAR_H).
import { BAR_H, VIEW_H } from './walk.mjs';

// Her picture: the pose of the beat she is on, the signed 150 px cut at 2x (the type's grid); the feet of every pose stand on row y + 292.
export const WATCH_PIC = { x: 75, y: 93, w: 300, h: 300 };

// The poses, in the order of the faces' pack from FACE_ENTRY_CUT (data/day.mjs).
export const POSE_STAND = 0;
export const POSE_FOLD = 1;
export const POSE_CURL = 2;
export const POSE_SIT = 3;
export const POSE_ALERT = 4;
export const POSE_SHAKE = 5;
// The Untuva's five, in one coat, after the Loika's six.
export const POSE_U_STAND = 6;
export const POSE_U_SNIFF = 7;
export const POSE_U_CURL = 8;
export const POSE_U_TRUNDLE = 9;
export const POSE_U_EATING = 10;
// The pose of each habit's tell and four beats (the design's table): row of the habit (data/habit.mjs habit_row, not its code), column 0
// the tell, then beats 1 to 4. HAB_NONE has none. A habit row past the last has no watch.
export const WATCH_POSES = [
  [POSE_STAND, POSE_STAND, POSE_STAND, POSE_STAND, POSE_STAND],
  [POSE_STAND, POSE_STAND, POSE_FOLD, POSE_CURL, POSE_CURL],
  [POSE_ALERT, POSE_ALERT, POSE_SIT, POSE_SIT, POSE_SIT],
  [POSE_ALERT, POSE_SHAKE, POSE_SHAKE, POSE_STAND, POSE_STAND],
  [POSE_U_SNIFF, POSE_U_TRUNDLE, POSE_U_TRUNDLE, POSE_U_TRUNDLE, POSE_U_TRUNDLE],
  [POSE_U_SNIFF, POSE_U_EATING, POSE_U_STAND, POSE_U_CURL, POSE_U_CURL],
];
// A pose's mask in the strip's cells: the 300 px cut taken WATCH_MASK_STEP px to a pixel, so its feet stand on row 48 for every pose.
export const WATCH_MASK_STEP = 6;
export const WATCH_MASK = 50;
export const WATCH_CHIP_Y = BAR_H + 12;
export const WATCH_CHIP_H = 26;
export const WATCH_CHIP_PAD = 8;
export const WATCH_CHIP_GAP = 8;
export const WATCH_STAY_Y = BAR_H + 50;
export const WATCH_NOTED_Y = BAR_H + 74;
// The strip along the bottom: the habit and its beat, then one cell for each of the four beats.
export const WATCH_STRIP = { x: 8, y: BAR_H + VIEW_H - 124, w: 434, h: 116 };
export const WATCH_STRIP_TEXT_Y = WATCH_STRIP.y + 10;
export const WATCH_CELL = { x: 20, y: WATCH_STRIP.y + 44, w: 96, h: 56, step: 104 };

// What the field note card says of the habit's sample: nothing, that the note took it, or that it is still to take from near.
export const SAMPLE_NONE = 0;
export const SAMPLE_TAKEN = 1;
export const SAMPLE_COME = 2;

// The field note card: a paper card over the whole view, her picture's slot in the middle and the entry as the Log has it below.
export const NOTE_CARD = { x: 10, y: BAR_H + 10, w: 430, h: VIEW_H - 20 };
// The dark frame round the card, and the dashed box at the card's foot that holds the sample line.
export const NOTE_FRAME = { x: 3, y: BAR_H + 3, w: 444, h: VIEW_H - 6 };
export const NOTE_SAMPLE = { x: 18, y: NOTE_CARD.y + NOTE_CARD.h - 66, w: 414, h: 50 };
export const NOTE_HEAD_Y = NOTE_CARD.y + 12;
export const NOTE_CHIP_Y = NOTE_CARD.y + 42;
export const NOTE_RULE_Y = NOTE_CARD.y + 364;   // her picture (298 above it) starts under the chip row, which ends at +66
export const NOTE_TEXT_Y = NOTE_CARD.y + 376;
export const NOTE_CHIP_H = 24;
export const NOTE_LINES_PER_ROW = 3;   // an entry of the Log is cut to this many lines, as the Log cuts it
export const NOTE_LINE_H = 22;
export const NOTE_LINES_MAX = 6;
export const NOTE_TEXT_X = 26;
export const NOTE_TEXT_W = 398;
