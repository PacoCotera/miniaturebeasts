// The raw realm (gen7/world.mjs:144-173, rawRealm): the fields of every cell of the 80 x 100 realm, the height with every depression
// filled and the flow, and the height worn by water.
// The record the caller holds: { seed, E, Ee, M, T, F, K, Z, acc, down } (nine arrays of NR doubles and down, whole numbers, -1 where a
// cell drains off the realm or in a flat), made by land_raw_new
// and filled by land_raw(r, seed). The reference keeps a Map of eight realms by seed; a caller that wants a cache keeps one record per
// seed.
// The reference runs its Priority-Flood here and again in shape.mjs with the same lines; here both are shape_drainage.

import { shape_drainage, shape_accumulate, shape_erode } from './realm-shape.mjs';
import { land_fields_new, land_fields, land_fields_at } from './realm-fields.mjs';
import { fields_spined } from './realm-fields-spine.mjs';
import { NR, RW, RH } from './realm-k.mjs';

export function land_raw_new() {
  return {
    seed: 0,
    E: new Float64Array(NR),
    Ee: new Float64Array(NR),
    M: new Float64Array(NR),
    T: new Float64Array(NR),
    F: new Float64Array(NR),
    K: new Float64Array(NR),
    Z: new Float64Array(NR),
    acc: new Float64Array(NR),
    down: new Int32Array(NR),
    f: land_fields_new(),
    wet: new Float64Array(NR),
    es: new Float64Array(NR),
  };
}

function raw_fields(r, seed) {
  const f = r.f;
  const at = { height: 0, temperature: 0, humidity: 0, wildness: 0, rockiness: 0 };
  land_fields(f, seed);
  for (let Y = 0; Y < RH; Y++) {
    for (let X = 0; X < RW; X++) {
      const c = Y * RW + X;
      land_fields_at(f, X, Y, at);
      r.E[c] = at.height;
      r.M[c] = at.humidity;
      r.T[c] = at.temperature;
      r.F[c] = at.wildness;
      r.K[c] = at.rockiness;
    }
  }
}

// Z is the height with every depression filled, the flow goes to the lowest filled neighbour, and the catchment
// counts each cell's 0.4 + humidity.
function raw_flow(r) {
  const ws = r.f.ws;
  shape_drainage(ws, r.E, RW, RH);
  for (let c = 0; c < NR; c++) {
    r.Z[c] = ws.z[c];
    r.down[c] = ws.down[c];
    r.wet[c] = 0.4 + r.M[c];
  }
  shape_accumulate(ws.order, ws.down, r.wet, NR, r.acc);
}

// Fills the record for a realm seed: Ee is the spined height (the ranges first drawn as spines, then worn by water).
export function land_raw(r, seed) {
  r.seed = seed;
  raw_fields(r, seed);
  raw_flow(r);
  fields_spined(r.f, r.E, r.es);
  shape_erode(r.f.ws, r.es, r.wet, RW, RH, r.Ee);
}
