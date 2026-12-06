// The numbers the realm's fields and raw realm read, copied from the reference at f901589 (prototypes/exploration/src/):
//   logic/world.mjs:10      MW = 16, MH = 20 (a region's cells)
//   logic/regions.mjs       ATLAS = 5 (the realm's slots a side; biome.mjs has it too)
//   gen7/world.mjs:15-17    RW = ATLAS * MW, RH = ATLAS * MH, NR = RW * RH, BLEND = 2
//   gen7/world.mjs:110-118  RAISE_LINE = 70: biomeTargets answers `lv: [RAISE_LINE, ...]` for every biome, so the raising height's
// quantile is the 70% one in every slot, whatever the biome
//   gen7/world.mjs:74       the quantile's share is clamped to 0.04 .. 0.9
// What the realm does not read from logic/world.mjs: BIOME_GROUND (biomeTargets' wood, rock and the other lv entries reach nothing the
// raw realm makes: the realm-2 job reads them), L, G2, WALK_MIN.
// gen7/shape.mjs's tables (ERODE, WIND, SPINE) are in realm-shape.mjs, where they are read.

export const MW = 16;
export const MH = 20;
export const ATLAS = 5;
export const RW = ATLAS * MW;
export const RH = ATLAS * MH;
export const NR = RW * RH;
export const BLEND = 2;
export const SLOT_CELLS = MW * MH;
export const SLOT_COUNT = ATLAS * ATLAS;
export const RAISE_LINE = 70;
export const QUANTILE_MIN = 0.04;
export const QUANTILE_MAX = 0.9;

// logic/world.mjs:37, gen7/shape.mjs:9: the one clamp of the realm's maths
export function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}
