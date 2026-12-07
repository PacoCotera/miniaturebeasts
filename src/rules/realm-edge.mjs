// The kind of the edge between a cell of the realm and its neighbour toward a way (the reference's edgeKind over edgeIndex): the east and
// south sides are kept for each cell, so the other two are read from the neighbour. The ways are the walk's directions (data/walk.mjs
// DIR_UP to DIR_RIGHT). The caller keeps to cells whose neighbour is on the map.
import { MAP_W } from '../data/expedition.mjs';
import { DIR_DOWN, DIR_LEFT, DIR_RIGHT } from '../data/walk.mjs';

export function realm_edge(realm, cell, way) {
  if (way === DIR_RIGHT) return realm.edge[2 * cell];
  if (way === DIR_LEFT) return realm.edge[2 * (cell - 1)];
  if (way === DIR_DOWN) return realm.edge[2 * cell + 1];
  return realm.edge[2 * (cell - MAP_W) + 1];
}
