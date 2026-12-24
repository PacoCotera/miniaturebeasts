// The weather's numbers, each named once (the reference's stormFor, stormRain, stormPeak, stormLevel, startExpeditionNow and advance;
// docs/weather.md). The band's and the bank's positions and speeds are doubles, the reference's own values: whole numbers would not give
// the same game (DECISIONS, weather part 1).
import { MAP_W, MAP_H } from './expedition.mjs';

// The band: one storm crossing the map.
export const BAND_W = 3;                    // columns wide
export const BAND_SPEED = 0.03;             // columns a light, away from the Probe: a crossing (10 light) moves it about as an action did
export const BAND_CRAWL = 0.024;            // columns a light while it covers the Probe's column
export const BAND_BEAT = 8;                 // the band's clock beats once in this many light: one flash and one strike roll a beat
export const STORM_SHARE = 0.17;            // the share of expeditions that have a band (the first always does); a third of 0.5 (day 1800)
export const BAND_FROM_WEST = MAP_W / 2;    // an anchor column this far east or beyond has the band start in the west, moving east
// a start from the west: the west edge is this many columns plus the width upwind of the anchor's column
export const BAND_LEAD = 3;
export const BAND_LEAD_EAST = 4;            // a start from the east: the west edge is the anchor's column plus this
export const BAND_FIRST_LATE = 2;           // the first expedition's band starts this many columns further off
export const BAND_GONE_EAST = MAP_W + 1;    // west edge past this: gone
export const BAND_GONE_WEST = -1;           // east edge before this: gone
export const DIR_EAST = 1;
export const DIR_WEST = -1;

// What the start map says of the storm at a cell (rules/weather.mjs weather_start_gap): a number of light from 1 up, or one of these.
export const GAP_NONE = -3;                 // no storm to speak of
export const GAP_IN = -2;                   // the cell is under the band
export const GAP_BEHIND = -1;               // the band has passed the cell

// Rain, the peak, the lull and the level at his column.
export const RAIN_OFF = 1.5;                // rain while the column's centre is nearer than this to the band's centre
export const NOTE_PRI_FAINT = 0;            // a place's lull in the rain: fxMsg priority 0, under every other note
export const PEAK_OFF = 0.65;               // the peak: nearer than this
export const LULL_CLOCK = 120;              // the band's own clock (light) goes round in this many light ...
export const LULL_FROM = 90;                // ... and the last of them are a lull (30 quiet of every 120)
export const LEVEL_NEAR = 4;                // level 1 while the band's leading edge is less than this many columns away
export const LEVEL_PEAK = 3;                // the level at the peak
export const LEVEL_RAIN = 2;                // the level in rain
export const LEVEL_COVERED = 1;             // the level under the band's edge, in a lull or approaching

// The flash: one cell under the band an action, not in a lull.
export const FLASH_MARK = 4;                // one flash in this many marks the cell for the world turn
export const FLASH_LIT = 7;                 // one in this many shows the cell on the map when it was not shown

// The bank: one fog bank that drifts.
export const BANK_SHARE = 0.15;             // the share of expeditions that have one; a third of 0.45
export const BANK_X_FROM = 2.5;             // its centre x is this plus a draw below BANK_X_N
export const BANK_X_N = 11;
export const BANK_Y_FROM = 3.5;
export const BANK_Y_N = 13;
export const BANK_RADIUS = 2.4;
export const BANK_DRIFT = 0.16;             // the drift on each axis is (a draw as a share less a half) times this
export const BANK_AT_FROM = 14;             // the action it starts at is this plus a draw below BANK_AT_N
export const BANK_AT_N = 16;
export const TRAIL_THIS = 1;                 // a cell of the trail: walked on this expedition
export const TRAIL_KEPT = 2;                 // a cell of the trail: walked on an earlier expedition of the day, kept for the night's turn
export const BANK_NEAR = 2;                // "near": any cell this far round the Probe is in the bank (a 5 x 5 square)
export const BANK_EDGE = 1;                 // the bank's centre is kept this far from the map's edges
export const BANK_X_MAX = MAP_W - BANK_EDGE;
export const BANK_Y_MAX = MAP_H - BANK_EDGE;

// Sight in the bank (the reference's SIGHT_FOG 4: a tile is in sight within 4 and a half, 4.5 squared is 20.25: in whole numbers dx * dx
// + dy * dy <= 20).
export const SIGHT_FOG_SQ = 20;

// The doubles of the record: where each sits in the one Float64Array.
export const WD_BAND_X = 0;
export const WD_BANK_X = 1;
export const WD_BANK_Y = 2;
export const WD_BANK_DX = 3;
export const WD_BANK_DY = 4;
export const WD_N = 5;

export const PUFF_N = 6;

// The outline of the tile a strike is aimed at: 2 px wide inside the tile's four sides, in the palette's yellow (42), and in its cream (43)
// on the blink's second frame; the blink turns every half second.
export const STRIKE_OUTLINE_W = 2;
export const STRIKE_BLINK_MS = 500;
export const COLOUR_YELLOW = 42;

// A strike that landed on a tile of the place (the reference's :5819-5822): the bolt zig-zags from the view's top to the tile's middle for
// PSTRIKE_BOLT_MS (the whole PSTRIKE_MS with less motion), at most PSTRIKE_LEGS legs of PSTRIKE_LEG px down and PSTRIKE_SWING across,
// starting PSTRIKE_START px right of the middle: PSTRIKE_THICK px of cream with a 1 px white core one px right. The ring is the yellow
// 2 px circle at the middle, PSTRIKE_RING px wide and growing a pixel every PSTRIKE_GROW_MS; with less motion it stands at PSTRIKE_STILL.
export const PSTRIKE_MS = 380;
export const PSTRIKE_BOLT_MS = 220;
export const PSTRIKE_LEGS = 9;
export const PSTRIKE_LEG = 34;
export const PSTRIKE_SWING = 9;
export const PSTRIKE_START = 10;
export const PSTRIKE_THICK = 3;
export const PSTRIKE_RING = 10;
export const PSTRIKE_GROW_MS = 30;
export const PSTRIKE_STILL = 18;
export const COLOUR_WHITE = 8;

// The weather art's pack (baked/pack/weather.pack): the rain streak, the bolt in yellow and in cream, the fog's mark (pictures of palette
// numbers, 0 where nothing is drawn), the puffs' tone (a table of three numbers: by day, at dusk, at night) and the PUFF_N puffs' share
// maps (sixteenths a pixel), then the fog bank's whole table at dusk and at night and the storm's whole table at dusk (256 numbers each,
// each in place of the day's own light table).
export const WEATHER_ENTRY_RAIN = 0;
export const WEATHER_ENTRY_BOLT_YELLOW = 1;
export const WEATHER_ENTRY_BOLT_CREAM = 2;
export const WEATHER_ENTRY_FOG_MARK = 3;
export const WEATHER_ENTRY_PUFF_TONE = 4;
export const WEATHER_ENTRY_PUFF = 5;       // PUFF_N pictures from here
export const WEATHER_ENTRY_FOG_DUSK = 11;
export const WEATHER_ENTRY_FOG_NIGHT = 12;
export const WEATHER_ENTRY_STORM_DUSK = 13;
export const WEATHER_ENTRIES = 14;

// Art's signed steps of 2026-12-23 for the storm at dusk, each a flat list of (number, the number it takes): the deep sea's five and the
// pale meadow's three on art's whole table (weatherart_load), and the answers of the veil out of his sight under the storm by day and at
// dusk (the water's, and by day the moss's too; both hold the far earth and sand too: 136, 185 and 141; set on the veil's table once it is made, as the wall's are, render/weather.mjs).
// The day's own steps are in store/light.mjs.
export const STORM_DUSK_STEPS = [
  122, 151, 112, 148, 108, 150, 134, 188, 144, 210,
  227, 174, 217, 169, 240, 193,
];
export const STORM_DAY_OUT = [
  122, 151, 112, 148, 108, 150, 134, 152, 144, 188,
  125, 171, 123, 171, 120, 171, 118, 171, 115, 171, 126, 55, 130, 55, 131, 55, 133, 55,
  136, 53, 185, 53, 141, 180,
];
export const STORM_DUSK_OUT = [122, 148, 112, 158, 108, 249, 134, 151, 144, 152, 136, 53, 185, 53, 141, 180,
  169, 51, 174, 160, 178, 160];
