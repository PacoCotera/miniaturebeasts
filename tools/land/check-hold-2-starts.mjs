// The starts part of the hold-2 checker (rewrite-land-hold-2-3): land_is_start for every cell of the realm against the reference's
// isStartCell, and the host cell of every start (land_host) against hostOf (gen7/hold.mjs:64), with the strike mark's host test
// (land_hosts_strike) on the cells round each start against the reference's hostsStrike (its rule: a start within one cell whose host the
// cell is). The reference's bareOf is the count of bare tiles of its own cell terrain (place.mjs bareTiles).
import { land_starts, land_is_start, land_host, land_hosts_strike } from '../../src/land/hold-starts.mjs';
import { MW, MH, ATLAS } from '../../src/land/realm-k.mjs';
import { CW, CH } from '../../src/land/levels-k.mjs';
import { fail } from './check-terrain-1-util.mjs';

const BARE = new Set([3, 14, 11, 5, 8]);   // sand, scree, leaf litter, path, raised land: the terrain values of the reference's TV

function ref_bare(ref, seed, slot_x, slot_y) {
  const terrain = ref.place.cellTerrain(seed, slot_x, slot_y);
  let count = 0;
  for (let y = 1; y <= CH; y++) {
    for (let x = 1; x <= CW; x++) count += BARE.has(terrain.terrain[y * terrain.w + x]) ? 1 : 0;
  }
  return count;
}

function is_start_diff(env, ref, seed) {
  for (let slot_y = 0; slot_y < MH * ATLAS; slot_y++) {
    for (let slot_x = 0; slot_x < MW * ATLAS; slot_x++) {
      if (ref.hold.isStartCell(seed, slot_x, slot_y) !== (land_is_start(env.C, env.S.ST, slot_x,
        slot_y) === 1)) return fail(`isStartCell ${slot_x},${slot_y}`, slot_x);
    }
  }
  return null;
}

// The reference's starts, as [X, Y, slot] in the order the port lists them (every region's spawn cells, by region).
function starts_diff(env, ref, seed) {
  const want = [...ref.hold.startsOf(seed).values()];
  const ST = env.S.ST;
  if (want.length !== ST.n) return fail(`starts: reference ${want.length}, port ${ST.n}`);
  for (let i = 0; i < ST.n; i++) {
    const want_start = want.find((start) => start.X === ST.X[i] && start.Y === ST.Y[i]);
    if (!want_start) return fail(`start ${i} is no start of the reference`, i);
  }
  return null;
}

function hosts_diff(env, ref, seed) {
  const ST = env.S.ST;
  const bare = (slot_x, slot_y) => ref_bare(ref, seed, slot_x, slot_y);
  const hosts = [];
  for (let i = 0; i < ST.n; i++) {
    const st = ref.hold.startsOf(seed).get(ST.X[i] * 1000 + ST.Y[i]);
    const want_host = ref.hold.hostOf(seed, st, bare);
    land_host(env.C, ST, i);
    if (want_host[0] !== ST.host_x[i] || want_host[1] !== ST.host_y[i]) return fail(`host of start ${ST.X[i]},${ST.Y[i]}`, i);
    hosts.push(want_host);
  }
  for (let i = 0; i < ST.n; i++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const slot_x = ST.X[i] + dx;
        const slot_y = ST.Y[i] + dy;
        const want = hosts.some((host, k) => host[0] === slot_x && host[1] === slot_y && Math.abs(ST.X[k] - slot_x) <= 1
          && Math.abs(ST.Y[k] - slot_y) <= 1);
        if (want !== (land_hosts_strike(env.C, ST, slot_x, slot_y) === 1)) return fail(`hosts the strike ${slot_x},${slot_y}`, i);
      }
    }
  }
  return null;
}

export function check_starts(env, ref, seed) {
  land_starts(env.C, env.S.ST);
  return is_start_diff(env, ref, seed) || starts_diff(env, ref, seed) || hosts_diff(env, ref, seed);
}
