// The reference's own region laid into the port's record (a region of regionAt, or its realm of realm7 with the regions as the coast
// left them), so a difference in what the port makes
// from it is the port's: the checker's "laid in" mode. The words of the codes are read back here, the same tables the view writes them
// from.
import { BIOME_WORDS } from '../../src/land/biome.mjs';
import { FAIL_WORDS, BK_WORDS } from '../../src/land/region-k.mjs';

const SIDE_WORDS = ['up', 'right', 'down', 'left'];

function lay_lists(port, region) {
  port.ncross = region.cross.length;
  region.cross.forEach((cr, i) => {
    port.cross_c[i] = cr.c;
    port.cross_side[i] = cr.side === 's' ? 1 : 0;
  });
  port.nsp = region.spawns.length;
  region.spawns.forEach((cell, i) => { port.spawns[i] = cell; });
  port.nglow = region.glow.length;
  region.glow.forEach((cell, i) => { port.glow[i] = cell; });
  port.nss = region.startSites.length;
  region.startSites.forEach((cell, i) => { port.start_sites[i] = cell; });
  port.nbc = 0;
  port.bc_mark.fill(0);
  for (const cell of region.beacons.set) {
    port.bc_list[port.nbc++] = cell;
    port.bc_mark[cell] = 1;
  }
  port.ndp = 0;
  port.dp_mark.fill(0);
  for (const cell of region.depots.set) {
    port.dp_list[port.ndp++] = cell;
    port.dp_mark[cell] = 1;
  }
}

function lay_border(port, region) {
  SIDE_WORDS.forEach((side, k) => {
    region.border[side].forEach((entry, i) => {
      const j = k * 20 + i;
      [port.bd_land[j], port.bd_level[j], port.bd_ford[j]] = entry.own;
      port.bd_has[j] = entry.other ? 1 : 0;
      if (entry.other) [port.bd_oland[j], port.bd_olevel[j], port.bd_oford[j]] = entry.other;
      port.bd_kind[j] = BK_WORDS.indexOf(entry.kind);
    });
  });
}

export function lay_region(port, region) {
  port.seed = region.seed;
  [port.ax, port.ay] = region.slot;
  port.biome = BIOME_WORDS.indexOf(region.biome);
  port.attempt = region.attempt;
  for (const k of ['land', 'ford', 'island', 'level', 'wk', 'comp', 'coast', 'edge', 'wbody']) port[k].set(region[k]);
  port.gate = region.gate;
  port.mouth = region.mouth;
  port.deep = region.deep;
  port.swim = region.swim;
  port.swim_dir = region.swimDir === null ? -1 : SIDE_WORDS.indexOf(region.swimDir);
  lay_lists(port, region);
  lay_border(port, region);
  port.stranded = region.stranded;
  port.zones_joined = region.zonesJoined ? 1 : 0;
  port.lost = region.lost;
  port.nfails = region.fails.length;
  port.fail_mask = 0;
  region.fails.forEach((fail, i) => {
    port.fails[i] = FAIL_WORDS.indexOf(fail);
    port.fail_mask |= 1 << port.fails[i];
  });
  return port;
}

// The realm record the regionAt calls read: the snapshot's arrays and its words as codes.
export function lay_realm_for_region(PR, snap, ring) {
  PR.seed = snap.seed;
  PR.tries.set(snap.tries);
  snap.slotBiome.forEach((word, slot) => { PR.slot_biome[slot] = BIOME_WORDS.indexOf(word); });
  for (const k of ['land', 'wkind', 'ford', 'level']) PR[k].set(snap[k]);
  PR.coast = ring;
  PR.coast_on = snap.coast ? 1 : 0;
  return PR;
}
