// One region (gen7/region.mjs regionAt, pinned f901589): the 16 x 20 cells at an atlas slot, as a window onto the realm's one land. A
// region adds what only exists inside one region: the
// swim island, the stairs (a spanning tree over the level zones), the walkable part, the gate, the deep stone, the swim gate, five
// starts with their glows, beacons and outposts, and
// the region's checks. Every decision is a hash of the realm seed and a world position (and the region's attempt number), never of the
// order regions were opened in.
//   land_region(realm, ax, ay, pt, G)   fills the record G of land_region_new (region-rec.mjs) for the realm record of land_realm
// (realm.mjs, with realm.coast_on set by the caller:
//                                       1 once the realm has its coast ring), and answers G. pt is a piece attempt: a rim region made
// again with its coast draws its pieces afresh.
import { SLOT_COUNT, ATLAS } from './realm-k.mjs';
import { hash_piece } from './region-hash.mjs';
import { region_copy, region_bodies, region_fords, region_island } from './region-land.mjs';
import { region_edges } from './region-edges.mjs';
import { region_comp } from './region-comp.mjs';
import { region_gate } from './region-gate.mjs';
import { region_starts } from './region-starts.mjs';
import { region_border, region_stranded, region_check } from './region-check.mjs';

export { land_region_new } from './region-rec.mjs';

function region_pieces(G, realm, ax, ay, s0) {
  G.nsp = 0;
  G.nglow = 0;
  G.nss = 0;
  G.nbc = 0;
  G.ndp = 0;
  G.bc_mark.fill(0);
  G.dp_mark.fill(0);
  G.w.ok_seen.fill(0);
  G.w.ok_stamp = 0;
  if (region_gate(G, s0)) region_starts(G, realm, ax, ay, s0);
}

export function land_region(realm, ax, ay, pt, G) {
  const s = ay * ATLAS + ax;
  if (s >= SLOT_COUNT) return G;
  G.seed = realm.seed;
  G.ax = ax;
  G.ay = ay;
  G.attempt = realm.tries[s];
  G.biome = realm.slot_biome[s];
  const s0 = hash_piece(realm.seed, ax, ay, G.attempt, pt);
  region_copy(G, realm, ax, ay);
  region_bodies(G);
  region_fords(G, ax, ay);
  region_island(G, ax, ay);
  region_edges(G, realm, ax, ay, s0);
  region_comp(G);
  region_pieces(G, realm, ax, ay, s0);
  region_border(G, realm, ax, ay);
  region_stranded(G);
  region_check(G);
  return G;
}
