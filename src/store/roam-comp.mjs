// The realm's walkable part (the reference's G.comp, gen7/region.mjs:137-148): the largest set of passable cells joined by open edges or
// ramps (the lowest cell first among equal sizes), water cells inside it. Made from the seed's own tables (realm.pass and the roam's
// edges) once, when the roam is read; it is the reference's for every seed the game ships (parity/check-comp.mjs: 49 of 49 seeds). The reference falls
// back to the largest part that holds a cliff base when the largest holds none; no seed's does.
import { MAP_CELLS, MAP_W } from '../data/expedition.mjs';
import { EDGE_OPEN, EDGE_RAMP } from '../data/turn.mjs';

const PARENT = new Int16Array(MAP_CELLS);   // each cell's way to the lowest cell of its part
const SIZE = new Int16Array(MAP_CELLS);     // at the lowest cell of a part: how many cells it has

function root_of(cell) {
  let top = cell;
  while (PARENT[top] !== top) top = PARENT[top];
  while (PARENT[cell] !== top) {
    const up = PARENT[cell];
    PARENT[cell] = top;
    cell = up;
  }
  return top;
}

// The edge between two passable cells lets him step: the two parts are one, the lower root keeps it.
function join(realm, cell, next, edge) {
  if (realm.pass[cell] === 0 || realm.pass[next] === 0 || (edge !== EDGE_OPEN && edge !== EDGE_RAMP)) return;
  const a = root_of(cell);
  const b = root_of(next);
  if (a === b) return;
  const low = a < b ? a : b;
  const high = a < b ? b : a;
  PARENT[high] = low;
  SIZE[low] += SIZE[high];
}

// A realm with no roam (every edge shut) has none: its cells stay each a part of one.
export function roam_comp(realm) {
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    PARENT[cell] = cell;
    SIZE[cell] = 1;
  }
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    if (cell % MAP_W < MAP_W - 1) join(realm, cell, cell + 1, realm.edge[2 * cell]);
    if (cell + MAP_W < MAP_CELLS) join(realm, cell, cell + MAP_W, realm.edge[2 * cell + 1]);
  }
  let best = -1;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    if (PARENT[cell] === cell && realm.pass[cell] !== 0 && (best < 0 || SIZE[cell] > SIZE[best])) best = cell;
  }
  const comp = new Uint8Array(MAP_CELLS);
  if (best >= 0 && SIZE[best] > 1) for (let cell = 0; cell < MAP_CELLS; cell++) comp[cell] = root_of(cell) === best ? 1 : 0;
  return comp;
}
