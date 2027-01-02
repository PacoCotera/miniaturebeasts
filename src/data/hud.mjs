import { SCREEN_W } from './walk.mjs';

// The pieces of the reference's top bar and bottom line that the screen shows, and where the reference puts each (its 450 x 600 screen, in
// the state a walk starts in). The pictures are the reference's own still cut into assets/hud/, one per name
// below, at 1:1 (baked/pack/hud.pack is made from them); nothing here draws a picture.
export const HUD_GRID = 0;         // the reach grid: no longer in the bar (the corner map is); the piece keeps its place in the pack
export const HUD_SHIELD = 1;       // one full shield bar
export const HUD_POD_EMPTY = 2;    // a free pod slot, dashed
export const HUD_ENERGY = 3;       // the counters' icons
export const HUD_ZERO = 4;         // the count 0 in the reference's type (other numbers wait for the Companion's own type)
export const HUD_DATA = 5;
export const HUD_ESSENCE = 6;
export const HUD_BATTERY = 7;
export const HUD_RADIO = 8;
// the orange check mark (the bottom line now sets it in the reference's type; the piece stays in the baked file)
export const HUD_CHECK = 9;
export const HUD_LEAVE = 10;       // the arrow and the word "Leave" (likewise)
export const HUD_SUN = 11;         // the small sun of the clock on the bars with no day strip
const HUD_ENERGY2 = 12;      // the supplies' icons at 2x in the Case's tiles, as the reference draws them (the icon's own pixels doubled)
const HUD_DATA2 = 13;
const HUD_ESSENCE2 = 14;
// the supplies' icons on a sealed crate's planks, cut with the planks behind them (a crate's icons stand 32 px under its top)
const HUD_CRATE_ENERGY = 15;
const HUD_CRATE_DATA = 16;
const HUD_CRATE_ESSENCE = 17;
// The goal band's arrow, 9 x 9: for each of the eight compass ways (north first, clockwise) and for "here", a pair of pieces, the way's
// cream one (the target last seen today, or a place he chose) and its mist one (a Loika last seen on an earlier day). These are the
// reference's target-dir files, byte for byte.
export const HUD_DIR_FIRST = 18;
export const HUD_DIR_HERE = 8;     // the pair of "here", after the eight ways
export const HUD_DIR_SIZE = 9;
// The goal band's words stand at x 28 (the mini's chip before them, or the goal mark's empty slot); when the band ends in an arrow, the
// arrow and its margin off the right edge and 4 more take the room the words can have.
export const HUD_BAND_X = 28;
export const HUD_BAND_MARGIN = 8;
export const HUD_BAND_ROOM = SCREEN_W - HUD_BAND_X - HUD_BAND_MARGIN - HUD_DIR_SIZE - 4;
// The three sign pictures of the message box's card, 32 x 32, the pixel desk's signed files byte for byte (docs/assets.md, a sign card).
export const HUD_SIGN_FIRST = 36;
export const HUD_SIGN_SIZE = 32;
// The cassette's icon, 9 x 12, the pixel desk's signed file byte for byte: the card says what it is beside it, the Case holds it.
export const HUD_CASSETTE = 39;
// The card's own icon, 32 x 32 (the pixel desk's signed amber drop, 01-01; the file keeps its name cassette_card_24; 12-11 put it
// "the newly signed card icon"): the small picture centred on the card's darker square.
export const HUD_CASSETTE_CARD = 40;
// The rare cassette's two: the 9 x 12 icon and the 32 x 32 card picture, the pixel desk's signed files
// (the same palette fix as the ordinary pair).
export const HUD_CASSETTE_RARE = 41;
export const HUD_CASSETTE_CARD_RARE = 42;
export const HUD_PIECES = 43;
export const HUD_CRATE = [HUD_CRATE_ENERGY, HUD_CRATE_DATA, HUD_CRATE_ESSENCE];
export const HUD_SUPPLY2 = [HUD_ENERGY2, HUD_DATA2, HUD_ESSENCE2];   // by supply: Energy, Data, Essence
// where each stands in its tile (the reference centres the smaller icon)
export const HUD_SUPPLY2_AT = [[16, 8], [14, 6], [14, 6]];
// The HUD's pack (baked/pack/hud.pack) holds two entries a piece, in the order of HUD_NAMES: entry 2 * i is piece i's picture and
// 2 * i + 1 its colours.
export const HUD_ENTRIES = 2 * HUD_PIECES;
export const HUD_NAMES = [
  'grid', 'shield', 'pod_empty', 'energy', 'zero', 'data', 'essence', 'battery', 'radio', 'check', 'leave', 'sun', 'energy2', 'data2',
  'essence2', 'crate_energy', 'crate_data', 'crate_essence',
  'target-n_seen', 'target-n_last', 'target-ne_seen', 'target-ne_last', 'target-e_seen', 'target-e_last',
  'target-se_seen', 'target-se_last', 'target-s_seen', 'target-s_last', 'target-sw_seen', 'target-sw_last',
  'target-w_seen', 'target-w_last', 'target-nw_seen', 'target-nw_last', 'target-here_seen', 'target-here_last',
  'sign-warn_32px', 'sign-shelter_32px', 'sign-fog_32px', 'cassette_12px', 'cassette_card_24',
  'cassette-rare_12px', 'cassette-rare_card_24',
];

// The corner map of the top bar (render/cornermap.mjs, ui/screen.mjs) where the reach's dot grid stood: his place at one screen pixel a
// tile, 24 x 28 (the grid's room is 23 wide and the bar's plates start at x 31), its top left on the screen.
export const HUD_CORNER_X = 4;
export const HUD_CORNER_Y = 2;

// The top bar, as the reference lays it out at the start of a walk, less its grid: the shield bars, two free pod slots, the three
// counters at 0, then the battery and the radio.
// Each row: piece, x, y on the screen. The day dial and the turn count (x 320 to 407) are the day step's.
export const HUD_TOP = [
  // the shield bars and the pod slots after them are ui/plates.mjs's: as many bars as the tier has plates, and the slots move after them
  // the three counters are ui/counters.mjs's: they climb as the hold fills
  [HUD_BATTERY, 417, 11], [HUD_RADIO, 435, 11],
];

