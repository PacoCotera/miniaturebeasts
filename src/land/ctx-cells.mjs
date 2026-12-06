// The two questions the shore asks of the realm's cells (reference gen7/place.mjs:78-79: the closures wideAt and waterAt of the context),
// as functions of the context record.
// The caller's cell is clamped to the realm, as the reference does.
import { RW, RH, clamp } from './realm-k.mjs';
import { L_WATER } from './realm-level-k.mjs';

// The index of a world cell, the cell clamped to the realm (the reference's cellIdx).
export function land_cell_idx(X, Y) {
  return clamp(Y, 0, RH - 1) * RW + clamp(X, 0, RW - 1);
}

// A map cell of water that is no ford.
export function land_wide_at(C, cx, cy) {
  return C.wideC[land_cell_idx(cx, cy)] === 1;
}

// Any water cell, ford or not: the shore stands where water meets land.
export function land_water_at(C, cx, cy) {
  return C.landC[land_cell_idx(cx, cy)] === L_WATER;
}
