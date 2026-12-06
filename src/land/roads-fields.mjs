// The trail network's three fields over the realm's cells: the wander (whole-number noise on a 4-cell lattice), the cells beside deep
// water, and the range belts that cost more away from a pass.
import { P } from './roads-k.mjs';
import { DK_PASS } from './features-k.mjs';
import { noise_fbm } from './noise-q.mjs';
import { deep_water } from './roads-ctx.mjs';
import { nb_at } from './features-grid.mjs';

// 0 .. WANDER from the noise at the cell's centre.
export function make_wander(R) {
  for (let c = 0; c < R.nr; c++) {
    const v = noise_fbm(256 * (c % R.rw) + 128, 256 * ((c / R.rw) | 0) + 128, 2, 2, R.ns);
    R.wander[c] = Math.max(0, Math.min(P.WANDER, ((v + 65536) * (P.WANDER + 1)) >> 17));
  }
}

function beside_deep(R, c) {
  for (let k = 0; k < 4; k++) {
    const n = nb_at(R, c, k);
    if (n >= 0 && deep_water(R, n)) return true;
  }
  return false;
}

// A walkable cell beside deep water.
export function make_side(R) {
  for (let c = 0; c < R.nr; c++) if (R.walk[c] && beside_deep(R, c)) R.side[c] = 1;
}

function clear_near(R, c) {
  for (let dy = -P.PASS_NEAR; dy <= P.PASS_NEAR; dy++) {
    for (let dx = -P.PASS_NEAR; dx <= P.PASS_NEAR; dx++) {
      const x = (c % R.rw) + dx;
      const y = ((c / R.rw) | 0) + dy;
      if (x >= 0 && x < R.rw && y >= 0 && y < R.rh) R.belt[y * R.rw + x] = 0;
    }
  }
}

// K3: a cell of a range costs RANGE_COST more, except within PASS_NEAR cells of a pass (a pass is one of the features' destinations).
export function make_belt(R) {
  const F = R.F;
  for (let c = 0; c < R.nr; c++) if (F.rid[c] >= 0) R.belt[c] = 1;
  for (let i = 0; i < F.ndest; i++) if (F.ds_kind[i] === DK_PASS) clear_near(R, F.ds_c[i]);
}
