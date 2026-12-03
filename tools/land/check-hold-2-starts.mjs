// The starts part of the hold-2 checker (rewrite-land-hold-2-3): land_is_start for every cell of the realm against the reference's
// isStartCell, and the host cell of every start (land_host) against hostOf (gen7/hold.mjs:64), with the strike mark's host test
// (land_hosts_strike) on the cells round each start against the reference's hostsStrike (its rule: a start within one cell whose host the
// cell is). The reference's bareOf is the count of bare tiles of its own cell terrain (place.mjs bareTiles).
import { land_starts, land_is_start, land_host, land_hosts_strike } from '../../src/land/hold-starts.mjs';
import { MW, MH, ATLAS } from '../../src/land/realm-k.mjs';
import { CW, CH } from '../../src/land/levels-k.mjs';
import { fail } from './check-terrain-1-util.mjs';

const BARE = new Set([3, 14, 11, 5, 8]);   // sand, scree, leaf litter, path, raised land: the terrain values of the reference's TV

function ref_bare(ref, seed, X, Y) {
  const c = ref.place.cellTerrain(seed, X, Y);
  let n = 0;
  for (let y = 1; y <= CH; y++) {
    for (let x = 1; x <= CW; x++) n += BARE.has(c.terrain[y * c.w + x]) ? 1 : 0;
  }
  return n;
}

function is_start_diff(E, ref, seed) {
  for (let Y = 0; Y < MH * ATLAS; Y++) {
    for (let X = 0; X < MW * ATLAS; X++) {
      if (ref.hold.isStartCell(seed, X, Y) !== (land_is_start(E.C, E.S.ST, X, Y) === 1)) return fail(`isStartCell ${X},${Y}`, X);
    }
  }
  return null;
}

// The reference's starts, as [X, Y, slot] in the order the port lists them (every region's spawn cells, by region).
function starts_diff(E, ref, seed) {
  const want = [...ref.hold.startsOf(seed).values()];
  const ST = E.S.ST;
  if (want.length !== ST.n) return fail(`starts: reference ${want.length}, port ${ST.n}`);
  for (let i = 0; i < ST.n; i++) {
    const w = want.find((s) => s.X === ST.X[i] && s.Y === ST.Y[i]);
    if (!w) return fail(`start ${i} is no start of the reference`, i);
  }
  return null;
}

function hosts_diff(E, ref, seed) {
  const ST = E.S.ST;
  const bare = (X, Y) => ref_bare(ref, seed, X, Y);
  const hosts = [];
  for (let i = 0; i < ST.n; i++) {
    const st = ref.hold.startsOf(seed).get(ST.X[i] * 1000 + ST.Y[i]);
    const h = ref.hold.hostOf(seed, st, bare);
    land_host(E.C, ST, i);
    if (h[0] !== ST.host_x[i] || h[1] !== ST.host_y[i]) return fail(`host of start ${ST.X[i]},${ST.Y[i]}`, i);
    hosts.push(h);
  }
  for (let i = 0; i < ST.n; i++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const X = ST.X[i] + dx;
        const Y = ST.Y[i] + dy;
        const want = hosts.some((h, k) => h[0] === X && h[1] === Y && Math.abs(ST.X[k] - X) <= 1 && Math.abs(ST.Y[k] - Y) <= 1);
        if (want !== (land_hosts_strike(E.C, ST, X, Y) === 1)) return fail(`hosts the strike ${X},${Y}`, i);
      }
    }
  }
  return null;
}

export function check_starts(E, ref, seed) {
  land_starts(E.C, E.S.ST);
  return is_start_diff(E, ref, seed) || starts_diff(E, ref, seed) || hosts_diff(E, ref, seed);
}
