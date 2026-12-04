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
export function openings_diff(want, openings, what) {
  if (want.length !== openings.n) return fail(`openings of ${what}: reference ${want.length}, port ${openings.n}`, -1);
  for (let i = 0; i < want.length; i++) {
    const want_opening = want[i];
    if (SIDE_OF[want_opening.side] !== openings.side[i] || want_opening.from !== openings.from[i] || want_opening.to !== openings.to[i]
      || want_opening.at !== openings.at[i]) return fail(`openings of ${what}`,
      i);
  }
  return null;
}

// The port's area of a cell: its terrain copied (a land cell's record is valid only until the next land_cell, and the decor's lip asks
// the cells).
export function port_area(env, slot_x, slot_y) {
  const cell = land_cell(env.C, slot_x, slot_y);
  return { x0: cell.x0, y0: cell.y0, w: cell.w, h: cell.h, terrain: cell.terrain.slice(), lip: decor_is_lip, rec: env.D };
}

function open_cell(env, ref, seed, slot_x, slot_y) {
  const Dr = ref.place.decorOf(seed);
  const ct = ref.place.cellTerrain(seed, slot_x, slot_y);
  const input = { seed, X: slot_x, Y: slot_y, x0: ct.x0, y0: ct.y0, w: ct.w, h: ct.h, terrain: ct.terrain, D: Dr };
  const want = ref.hold.openingsOf(input);
  const on_ref = { x0: ct.x0, y0: ct.y0, w: ct.w, h: ct.h, terrain: ct.terrain, lip: ref_lip, rec: Dr };
  land_openings(env.C, env.O, slot_x, slot_y, on_ref);
  const difference = openings_diff(want, env.O, `${slot_x},${slot_y} on the reference's terrain`);
  if (difference) return difference;
  land_openings(env.C, env.O, slot_x, slot_y, port_area(env, slot_x, slot_y));
  return openings_diff(want, env.O, `${slot_x},${slot_y} on the port's terrain`);
}

export function check_openings(env, ref, seed, cells) {
  for (const [slot_x, slot_y] of cells) {
    const difference = open_cell(env, ref, seed, slot_x, slot_y);
    if (difference) return difference;
  }
  return null;
}
