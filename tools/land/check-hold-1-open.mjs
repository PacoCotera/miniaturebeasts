// The openings part of the hold-1 checker (rewrite-land-hold-1-3): land_openings against the reference's openingsOf (gen7/hold.mjs
// :267) for every cell the checker picked, twice: on the reference's own terrain and decor (the reference's tiles and its isLip laid
// in), then on the port's (its land cell and its decor's lip).
import { land_openings } from '../../src/land/openings.mjs';
import { SIDE_UP, SIDE_DOWN, SIDE_LEFT, SIDE_RIGHT } from '../../src/land/edge.mjs';
import { decor_is_lip } from '../../src/land/decor.mjs';
import { land_cell } from '../../src/land/cell.mjs';
import { fail } from './check-terrain-1-util.mjs';

const SIDE_OF = { N: SIDE_UP, S: SIDE_DOWN, W: SIDE_LEFT, E: SIDE_RIGHT };

function ref_lip(rec, x, y) {
  return rec.isLip(x, y);
}

// null, or the first difference between the reference's list of ways in and the port's record.
export function openings_diff(want, O, what) {
  if (want.length !== O.n) return fail(`openings of ${what}: reference ${want.length}, port ${O.n}`, -1);
  for (let i = 0; i < want.length; i++) {
    const w = want[i];
    if (SIDE_OF[w.side] !== O.side[i] || w.from !== O.from[i] || w.to !== O.to[i] || w.at !== O.at[i]) return fail(`openings of ${what}`,
      i);
  }
  return null;
}

// The port's area of a cell: its terrain copied (a land cell's record is valid only until the next land_cell, and the decor's lip asks
// the cells).
export function port_area(E, X, Y) {
  const c = land_cell(E.C, X, Y);
  return { x0: c.x0, y0: c.y0, w: c.w, h: c.h, terrain: c.terrain.slice(), lip: decor_is_lip, rec: E.D };
}

function open_cell(E, ref, seed, X, Y) {
  const Dr = ref.place.decorOf(seed);
  const ct = ref.place.cellTerrain(seed, X, Y);
  const input = { seed, X, Y, x0: ct.x0, y0: ct.y0, w: ct.w, h: ct.h, terrain: ct.terrain, D: Dr };
  const want = ref.hold.openingsOf(input);
  const on_ref = { x0: ct.x0, y0: ct.y0, w: ct.w, h: ct.h, terrain: ct.terrain, lip: ref_lip, rec: Dr };
  land_openings(E.C, E.O, X, Y, on_ref);
  const a = openings_diff(want, E.O, `${X},${Y} on the reference's terrain`);
  if (a) return a;
  land_openings(E.C, E.O, X, Y, port_area(E, X, Y));
  return openings_diff(want, E.O, `${X},${Y} on the port's terrain`);
}

export function check_openings(E, ref, seed, cells) {
  for (const [X, Y] of cells) {
    const d = open_cell(E, ref, seed, X, Y);
    if (d) return d;
  }
  return null;
}
