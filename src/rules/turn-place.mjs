// The kind of place the turn's lines choose for some cells (the reference's placeKind, :3987): near a cliff or a stair, by the river,
// else the land most of them lie on. The answer is a code of data/turn.mjs (TURN_PLACE_*), whose words are WORD_TURN_PLACE.
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import {
  LAND_WATER, LAND_CLIFF, EDGE_CLIFF, EDGE_RAMP, TURN_PLACE_LANDS, TURN_PLACE_SHALLOWS, TURN_PLACE_CLIFF, TURN_CLIFF_NEAR, TURN_RIVER_NEAR,
} from '../data/turn.mjs';
import { realm_edge } from './realm-edge.mjs';

const COUNTS = new Uint8Array(TURN_PLACE_LANDS);

// A cell with a cliff or a stair on one of its sides.
function steep(realm, x, y) {
  const cell = y * MAP_W + x;
  for (let way = 0; way < 4; way++) {
    const beside_x = x + (way === 2 ? -1 : way === 3 ? 1 : 0);
    const beside_y = y + (way === 0 ? -1 : way === 1 ? 1 : 0);
    if (beside_x < 0 || beside_y < 0 || beside_x >= MAP_W || beside_y >= MAP_H) continue;
    const kind = realm_edge(realm, cell, way);
    if (kind === EDGE_CLIFF || kind === EDGE_RAMP) return true;
  }
  return false;
}

// Whether any cell within `reach` of (mx, my) (the Chebyshev distance) is one `test` says yes to.
function any_near(realm, mx, my, reach, test) {
  for (let y = Math.max(0, my - reach); y <= Math.min(MAP_H - 1, my + reach); y++) {
    for (let x = Math.max(0, mx - reach); x <= Math.min(MAP_W - 1, mx + reach); x++) if (test(realm, x, y)) return true;
  }
  return false;
}

function cliff_at(realm, x, y) {
  return realm.land[y * MAP_W + x] === LAND_CLIFF || steep(realm, x, y);
}

function river_at(realm, x, y) {
  const cell = y * MAP_W + x;
  return realm.land[cell] === LAND_WATER && realm.pass[cell] === 0;
}

// The place kind of the first `n` of `cells`: their middle (each coordinate rounded half up) is looked at for a cliff, then a river.
export function turn_place_kind(realm, cells, n) {
  let sum_x = 0;
  let sum_y = 0;
  for (let i = 0; i < n; i++) {
    sum_x += cells[i] % MAP_W;
    sum_y += (cells[i] / MAP_W) | 0;
  }
  const mx = Math.floor((2 * sum_x + n) / (2 * n));
  const my = Math.floor((2 * sum_y + n) / (2 * n));
  if (any_near(realm, mx, my, TURN_CLIFF_NEAR, cliff_at)) return TURN_PLACE_CLIFF;
  if (any_near(realm, mx, my, TURN_RIVER_NEAR, river_at)) return TURN_PLACE_SHALLOWS;
  COUNTS.fill(0);
  for (let i = 0; i < n; i++) if (realm.land[cells[i]] < TURN_PLACE_LANDS) COUNTS[realm.land[cells[i]]]++;
  let best = 0;
  for (let land = 1; land < TURN_PLACE_LANDS; land++) if (COUNTS[land] > COUNTS[best]) best = land;
  return best;
}
