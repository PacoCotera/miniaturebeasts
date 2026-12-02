// The numbers the land's levels at tile scale read, copied from the reference at f901589 (prototypes/exploration/src/):
//   gen7/world.mjs:15-16    RW, RH (the realm in cells), CW = 24, CH = 28 (a place's tiles)
//   gen7/levels.mjs:15-21   WTW, WTH, RAISE_OFF, BORDER_X, BORDER_Y, COAST_IN, COAST_OUT
//   gen7/levels.mjs:95      RIM, RIM_WOBBLE, RIM_KNOT, RAMP
//   gen7/levels.mjs:191     WET_AT, WET_NOISE, WET_REACH
//   logic/world.mjs:13      L.POND = 1, L.WATER = 4 (the realm's land codes the wet field reads)
// The land rule (land-rule.json) is not here: the baker hands it in as a record (baked/land-rules/land-rule.json).
import { RW, RH } from './realm-k.mjs';

export const CW = 24;
export const CH = 28;
export const CELL_TILES = CW * CH;
export const WTW = RW * CW;
export const WTH = RH * CH;
export const RAISE_OFF = 12;
export const BORDER_X = CW;
export const BORDER_Y = CH;
export const COAST_IN = 3;
export const COAST_OUT = 8;
export const RIM = 22;
export const RIM_WOBBLE = 7;
export const RIM_KNOT = 18;
export const RAMP = 23000;
export const WET_AT = 0.72;
export const WET_NOISE = 0.22;
export const WET_REACH = 14;
export const LAND_POND = 1;
export const LAND_WATER = 4;
export const KEY_SPAN = 1000;
export const KEY_SKEW = 8;
