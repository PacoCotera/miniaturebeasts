// The reference's own region laid into the port's record (a region of regionAt, or its realm of realm7 with the regions as the coast
// left them), so a difference in what the port makes
// from it is the port's: the checker's "laid in" mode. The words of the codes are read back here, the same tables the view writes them
// from.
import { BIOME_WORDS } from '../../src/land/biome.mjs';
import { FAIL_WORDS, BK_WORDS } from '../../src/land/region-k.mjs';

const SIDE_WORDS = ['up', 'right', 'down', 'left'];

function lay_lists(P, G) {
  P.ncross = G.cross.length;
  G.cross.forEach((cr, i) => {
    P.cross_c[i] = cr.c;
    P.cross_side[i] = cr.side === 's' ? 1 : 0;
  });
  P.nsp = G.spawns.length;
  G.spawns.forEach((c, i) => { P.spawns[i] = c; });
  P.nglow = G.glow.length;
  G.glow.forEach((c, i) => { P.glow[i] = c; });
  P.nss = G.startSites.length;
  G.startSites.forEach((c, i) => { P.start_sites[i] = c; });
  P.nbc = 0;
  P.bc_mark.fill(0);
  for (const c of G.beacons.set) {
    P.bc_list[P.nbc++] = c;
    P.bc_mark[c] = 1;
  }
  P.ndp = 0;
  P.dp_mark.fill(0);
  for (const c of G.depots.set) {
    P.dp_list[P.ndp++] = c;
    P.dp_mark[c] = 1;
  }
}

function lay_border(P, G) {
  SIDE_WORDS.forEach((side, k) => {
    G.border[side].forEach((e, i) => {
      const j = k * 20 + i;
      [P.bd_land[j], P.bd_level[j], P.bd_ford[j]] = e.own;
      P.bd_has[j] = e.other ? 1 : 0;
      if (e.other) [P.bd_oland[j], P.bd_olevel[j], P.bd_oford[j]] = e.other;
      P.bd_kind[j] = BK_WORDS.indexOf(e.kind);
    });
  });
}

export function lay_region(P, G) {
  P.seed = G.seed;
  [P.ax, P.ay] = G.slot;
  P.biome = BIOME_WORDS.indexOf(G.biome);
  P.attempt = G.attempt;
  for (const k of ['land', 'ford', 'island', 'level', 'wk', 'comp', 'coast', 'edge', 'wbody']) P[k].set(G[k]);
  P.gate = G.gate;
  P.mouth = G.mouth;
  P.deep = G.deep;
  P.swim = G.swim;
  P.swim_dir = G.swimDir === null ? -1 : SIDE_WORDS.indexOf(G.swimDir);
  lay_lists(P, G);
  lay_border(P, G);
  P.stranded = G.stranded;
  P.zones_joined = G.zonesJoined ? 1 : 0;
  P.lost = G.lost;
  P.nfails = G.fails.length;
  P.fail_mask = 0;
  G.fails.forEach((f, i) => {
    P.fails[i] = FAIL_WORDS.indexOf(f);
    P.fail_mask |= 1 << P.fails[i];
  });
  return P;
}

// The realm record the regionAt calls read: the snapshot's arrays and its words as codes.
export function lay_realm_for_region(PR, snap, ring) {
  PR.seed = snap.seed;
  PR.tries.set(snap.tries);
  snap.slotBiome.forEach((w, s) => { PR.slot_biome[s] = BIOME_WORDS.indexOf(w); });
  for (const k of ['land', 'wkind', 'ford', 'level']) PR[k].set(snap[k]);
  PR.coast = ring;
  PR.coast_on = snap.coast ? 1 : 0;
  return PR;
}
