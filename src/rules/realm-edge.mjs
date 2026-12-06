// The kind of the edge between a cell of the realm and its neighbour toward a way (the reference's edgeKind over edgeIndex): the east and
// south sides are kept for each cell, so the other two are read from the neighbour. The ways are the roam's (data/turn.mjs ROAM_DX): up,
// down, left, right. The caller keeps to cells whose neighbour is on the map.
import { MAP_W } from '../data/expedition.mjs';

export function realm_edge(realm, cell, way) {
  if (way === 3) return realm.edge[2 * cell];
  if (way === 2) return realm.edge[2 * (cell - 1)];
  if (way === 1) return realm.edge[2 * cell + 1];
  return realm.edge[2 * (cell - MAP_W) + 1];
}
