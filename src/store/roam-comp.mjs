// The realm's walkable part (the reference's G.comp, gen7/region.mjs:137-148): the largest set of passable cells joined by open edges
// or ramps (the lowest cell first among equal sizes), water cells inside it. Made from the seed's own tables (realm.pass and the roam's
// edges) once, when the roam is read; it is the reference's for every seed the game ships (parity/check-comp.mjs: 49 of 49 seeds). The
// reference falls back to the largest part that holds a cliff base when the largest holds none; no seed's does.
import { MAP_CELLS, MAP_W } from '../data/expedition.mjs';
import { EDGE_OPEN, EDGE_RAMP } from '../data/turn.mjs';

// The part of each cell, as a tree to the lowest cell of the part: `parent` leads up, `size` is kept at the lowest cell.
function parts_new() {
  const parts = { parent: new Int16Array(MAP_CELLS), size: new Int16Array(MAP_CELLS) };
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    parts.parent[cell] = cell;
    parts.size[cell] = 1;
  }
  return parts;
}

function root_of(parts, cell) {
  let top = cell;
  while (parts.parent[top] !== top) top = parts.parent[top];
  while (parts.parent[cell] !== top) {
    const up = parts.parent[cell];
    parts.parent[cell] = top;
    cell = up;
  }
  return top;
}

// The edge between two passable cells lets him step: the two parts are one, the lower root keeps it.
function join(realm, parts, cell, next, edge) {
  if (realm.pass[cell] === 0 || realm.pass[next] === 0 || (edge !== EDGE_OPEN && edge !== EDGE_RAMP)) return;
  const top_cell = root_of(parts, cell);
  const top_next = root_of(parts, next);
  if (top_cell === top_next) return;
  const low = Math.min(top_cell, top_next);
  const high = Math.max(top_cell, top_next);
  parts.parent[high] = low;
  parts.size[low] += parts.size[high];
}

// Every cell is joined to the cell east and the cell south of it where the edge between them is open or a ramp.
function parts_join(realm, parts) {
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    if (cell % MAP_W < MAP_W - 1) join(realm, parts, cell, cell + 1, realm.edge[2 * cell]);
    if (cell + MAP_W < MAP_CELLS) join(realm, parts, cell, cell + MAP_W, realm.edge[2 * cell + 1]);
  }
}

// The lowest cell of the largest part of cells that can be stood on, or -1 when no part has two cells.
function part_largest(realm, parts) {
  let best = -1;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const top = parts.parent[cell] === cell && realm.pass[cell] !== 0;
    if (top && parts.size[cell] > 1 && (best < 0 || parts.size[cell] > parts.size[best])) best = cell;
  }
  return best;
}

// 1 for each cell of the largest part. A realm with no roam (every edge shut) has none.
export function roam_comp(realm) {
  const parts = parts_new();
  parts_join(realm, parts);
  const best = part_largest(realm, parts);
  const comp = new Uint8Array(MAP_CELLS);
  if (best >= 0) for (let cell = 0; cell < MAP_CELLS; cell++) comp[cell] = root_of(parts, cell) === best ? 1 : 0;
  return comp;
}
