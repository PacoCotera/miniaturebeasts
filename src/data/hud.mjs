// The pieces of the reference's top bar and bottom line that the screen shows, and where the reference puts each (its 450 x 600 screen, in the state a walk starts in). The pictures are baked
// from the reference's own still by parity/bake-hud.py into baked/hud-art.json, one per name below, at 1:1; nothing here draws a picture.
export const HUD_GRID = 0;         // the reach grid: one dot a cell in the probe's range, the explorer's cell orange
export const HUD_SHIELD = 1;       // one full shield bar
export const HUD_POD_EMPTY = 2;    // a free pod slot, dashed
export const HUD_ENERGY = 3;       // the counters' icons
export const HUD_ZERO = 4;         // the count 0 in the reference's type (other numbers wait for the Companion's own type)
export const HUD_DATA = 5;
export const HUD_ESSENCE = 6;
export const HUD_BATTERY = 7;
export const HUD_RADIO = 8;
export const HUD_CHECK = 9;        // the orange check mark before what the check button does
export const HUD_LEAVE = 10;       // the arrow and the word "Leave"
export const HUD_PIECES = 11;
export const HUD_NAMES = ['grid', 'shield', 'pod_empty', 'energy', 'zero', 'data', 'essence', 'battery', 'radio', 'check', 'leave'];

// The top bar, as the reference lays it out at the start of a walk: the partner's grid, three shield bars, two free pod slots, the three counters at 0, then the battery and the radio.
// Each row: piece, x, y on the screen. The day dial and the turn count (x 320 to 407) are the day step's.
export const HUD_TOP = [
  [HUD_GRID, 5, 4],
  [HUD_SHIELD, 31, 9], [HUD_SHIELD, 40, 9], [HUD_SHIELD, 49, 9],
  [HUD_POD_EMPTY, 62, 6], [HUD_POD_EMPTY, 80, 6],
  [HUD_ENERGY, 222, 10], [HUD_ZERO, 239, 9], [HUD_DATA, 252, 9], [HUD_ZERO, 270, 9], [HUD_ESSENCE, 283, 9], [HUD_ZERO, 301, 9],
  [HUD_BATTERY, 417, 11], [HUD_RADIO, 435, 11],
];

// The bottom line (the reference's drawLine): the check mark, then its words 5 px on, then 7 px, a 2 px dot, 7 px and the arrow with "Leave"; 8 px on, a 1 px divider, 8 px on, the place's words.
// Offsets are from the line's top. With no check words the arrow stands first, at the line's left padding.
export const HUD_LINE_CHECK_Y = 12;
export const HUD_LINE_LEAVE_Y = 12;
export const HUD_CHECK_GAP = 5;
export const HUD_DOT_GAP = 7;
export const HUD_DOT_SIZE = 2;
export const HUD_DOT_Y = 20;
export const HUD_DIVIDER_Y = 10;
export const HUD_DIVIDER_H = 20;
export const HUD_DIVIDER_GAP = 8;
