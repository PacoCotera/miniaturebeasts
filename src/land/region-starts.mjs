// The region's start glints, glows, beacons and outposts (gen7/region.mjs:170-208): one start near the gate, the rest spread out; the
// neighbour of each start that is rock or wood;
// beacons on rock and meadow; outposts spread out. The streams are hash(s0, 'spawn') and the hashes of 'cairn' and 'depot'.
import { L_WATER, L_ROCK, L_WOOD, L_MEADOW } from './realm-level-k.mjs';
import { dice_stream_below } from '../rules/dice.mjs';
import { SIDE_DX, SIDE_DY, L_CLIFF, G2_START_REACH, cell_cheb, cell_dist, can_step_in, BANK_NONE } from './edge.mjs';
import { RW, RH } from './realm-k.mjs';
import { MW, MH, NC, SPAWNS_WANT, DEPOTS_WANT, cell_inner, region_wc } from './region-k.mjs';
import { rng_set, head_tag, hash_tail, first_draw } from './region-hash.mjs';
import { num_sort } from './num.mjs';

const wet = (G, c) => G.land[c] === L_WATER;

// The cell (X, Y) is on the map, passable and on c's level.
function is_peer(G, c, X, Y) {
  if (X < 0 || Y < 0 || X >= MW || Y >= MH) return false;
  const b = Y * MW + X;
  const l = G.land[b];
  return (l !== L_WATER || G.ford[b] === 1) && l !== L_CLIFF && G.level[b] === G.level[c];
}

// The count of cells of the 3 x 3 around c that are passable and on c's level.
function level_peers(G, c) {
  const x = c % MW;
  const y = (c / MW) | 0;
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (is_peer(G, c, x + dx, y + dy)) n++;
    }
  }
  return n;
}

// The cells a 2-cell reach would give from c (the search stops once the reach is enough, only the count is read).
function reach_enough(G, c) {
  const W = G.w;
  const st = ++W.ok_stamp;
  const x = c % MW;
  const y = (c / MW) | 0;
  let qn = 0;
  W.ok_q[qn++] = c;
  W.ok_seen[c] = st;
  for (let h = 0; h < qn && qn < G2_START_REACH; h++) {
    const u = W.ok_q[h];
    for (let k = 0; k < 4; k++) {
      const d = reach_step(G, u, k, st, x, y);
      if (d < 0) continue;
      W.ok_seen[d] = st;
      W.ok_q[qn++] = d;
    }
  }
  return qn >= G2_START_REACH;
}

// The cell one step from u toward side k that the reach from (x, y) takes next, or -1.
function reach_step(G, u, k, st, x, y) {
  const X = (u % MW) + SIDE_DX[k];
  const Y = ((u / MW) | 0) + SIDE_DY[k];
  if (X < 0 || Y < 0 || X >= MW || Y >= MH || Math.max(Math.abs(X - x), Math.abs(Y - y)) > 2) return -1;
  const d = Y * MW + X;
  if (G.w.ok_seen[d] === st || !can_step_in(G, u, k, 0, BANK_NONE) || G.island[d] === 1) return -1;
  return d;
}

function start_ok(G, c) {
  if (G.comp[c] === 0 || c === G.gate || c === G.deep || wet(G, c)) return false;
  return level_peers(G, c) >= 6 && reach_enough(G, c);
}

// The distance of a cell from the realm's edge (the coast keeps starts clear of it).
function rim_gap(realm, ax, ay, c) {
  const w = region_wc(ax, ay, c);
  const x = w % RW;
  const y = (w / RW) | 0;
  return Math.min(x, y, RW - 1 - x, RH - 1 - y);
}

function keep_gap(G, realm, ax, ay, min) {
  const W = G.w;
  let n = 0;
  for (let i = 0; i < G.nss; i++) if (rim_gap(realm, ax, ay, G.start_sites[i]) >= min) W.near[n++] = G.start_sites[i];
  return n;
}

// The sites a start may take, into G.start_sites (the piece pass orders them by the trail).
function find_sites(G, realm, ax, ay) {
  G.nss = 0;
  for (let c = 0; c < NC; c++) if (start_ok(G, c)) G.start_sites[G.nss++] = c;
  if (realm.coast_on !== 1) return;
  const far = keep_gap(G, realm, ax, ay, 3);
  const n = far >= SPAWNS_WANT ? far : keep_gap(G, realm, ax, ay, 2);
  for (let i = 0; i < n; i++) G.start_sites[i] = G.w.near[i];
  G.nss = n;
}

function has_spawn(G, c) {
  for (let i = 0; i < G.nsp; i++) if (G.spawns[i] === c) return true;
  return false;
}

function spread_ok(G, c) {
  for (let i = 0; i < G.nsp; i++) if (cell_dist(G.spawns[i], c) < 5) return false;
  return true;
}

// Start 0 near the gate (2 to 4 places away), then the shuffled sites that are five or more from every start taken.
function pick_spawns(G) {
  const W = G.w;
  const rs = W.rng;
  G.nsp = 0;
  let n = 0;
  for (let i = 0; i < G.nss; i++) {
    const d = cell_dist(G.start_sites[i], G.gate);
    if (d >= 2 && d <= 4) W.near[n++] = G.start_sites[i];
  }
  if (n > 0) G.spawns[G.nsp++] = W.near[dice_stream_below(rs, n)];
  for (let i = 0; i < G.nss; i++) W.sh[i] = G.start_sites[i];
  for (let i = G.nss - 1; i > 0; i--) {
    const j = dice_stream_below(rs, i + 1);
    const v = W.sh[i];
    W.sh[i] = W.sh[j];
    W.sh[j] = v;
  }
  for (let i = 0; i < G.nss && G.nsp < SPAWNS_WANT; i++) if (spread_ok(G, W.sh[i])) G.spawns[G.nsp++] = W.sh[i];
}

// A neighbour a glow may take: walkable, dry, no piece, not a start, on the start's level.
function glow_peer(G, c, sp) {
  if (G.comp[c] === 0 || G.land[c] === L_WATER || G.land[c] === L_CLIFF || G.island[c] === 1) return false;
  return c !== G.gate && c !== G.deep && c !== G.swim && !has_spawn(G, c) && G.level[c] === G.level[sp];
}

const is_stone = (G, c) => G.land[c] === L_ROCK || G.land[c] === L_WOOD;

// The neighbour of sp at (dx, dy), or -1 when it is off the map, is sp itself or is no glow peer.
function glow_cell(G, sp, dx, dy) {
  const X = (sp % MW) + dx;
  const Y = ((sp / MW) | 0) + dy;
  if ((dx === 0 && dy === 0) || X < 0 || Y < 0 || X >= MW || Y >= MH) return -1;
  return glow_peer(G, Y * MW + X, sp) ? Y * MW + X : -1;
}

// The glow of one start (the first neighbour that is rock or wood, else the first inner one made rock), -1 for none.
export function glow_of(G, sp) {
  let rock = -1;
  let inner = -1;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const c = glow_cell(G, sp, dx, dy);
      if (c < 0) continue;
      if (rock < 0 && is_stone(G, c)) rock = c;
      if (inner < 0 && cell_inner(c)) inner = c;
    }
  }
  if (rock >= 0) return rock;
  if (inner >= 0) G.land[inner] = L_ROCK;
  return inner;
}

export function glows_make(G) {
  G.nglow = 0;
  for (let i = 0; i < G.nsp; i++) {
    const c = glow_of(G, G.spawns[i]);
    if (c < 0) continue;
    let have = false;
    for (let j = 0; j < G.nglow; j++) if (G.glow[j] === c) have = true;
    if (!have) G.glow[G.nglow++] = c;
  }
}

function beacon_near(G, c) {
  for (let i = 0; i < G.nbc; i++) if (cell_cheb(c, G.bc_list[i]) <= 2) return true;
  return false;
}

// Beacons on rock (35 in 100) and meadow (8 in 100) of the walkable part, none within two cells of another.
function make_beacons(G, s0) {
  const hc = head_tag(s0, 'cairn');
  G.nbc = 0;
  G.bc_mark.fill(0);
  for (let c = 0; c < NC; c++) {
    const l = G.land[c];
    if ((l !== L_ROCK && l !== L_MEADOW) || G.comp[c] === 0) continue;
    if (Math.floor(first_draw(hash_tail(hc, c)) * 100) >= (l === L_ROCK ? 35 : 8)) continue;
    if (beacon_near(G, c)) continue;
    G.bc_list[G.nbc++] = c;
    G.bc_mark[c] = 1;
  }
}

function cmp_depot(a, b, W) {
  return W.sort_key[a] - W.sort_key[b] || a - b;
}

function depot_cell(G, c) {
  if (G.comp[c] === 0 || wet(G, c) || G.island[c] === 1 || G.bc_mark[c] === 1) return false;
  return c !== G.gate && c !== G.deep && c !== G.swim;
}

function depot_spread(G, c) {
  for (let i = 0; i < G.ndp; i++) if (cell_cheb(c, G.dp_list[i]) < 5) return false;
  return true;
}

// Outposts: the walkable cells that are no piece, ordered by the hash of 'depot', each five or more from the others; six at most.
function make_depots(G, s0) {
  const W = G.w;
  const hd = head_tag(s0, 'depot');
  let n = 0;
  for (let c = 0; c < NC; c++) {
    if (!depot_cell(G, c)) continue;
    W.sort_key[c] = hash_tail(hd, c);
    W.cand[n++] = c;
  }
  num_sort(W.cand, n, cmp_depot, W, W.tmp);
  G.ndp = 0;
  G.dp_mark.fill(0);
  for (let i = 0; i < n && G.ndp < DEPOTS_WANT; i++) {
    if (!depot_spread(G, W.cand[i])) continue;
    G.dp_list[G.ndp++] = W.cand[i];
    G.dp_mark[W.cand[i]] = 1;
  }
}

// The starts, glows, beacons and outposts of a region that has a gate.
export function region_starts(G, realm, ax, ay, s0) {
  rng_set(G.w.rng, s0, 'spawn');
  find_sites(G, realm, ax, ay);
  pick_spawns(G);
  glows_make(G);
  make_beacons(G, s0);
  make_depots(G, s0);
}
