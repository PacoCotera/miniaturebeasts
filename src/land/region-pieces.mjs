// The piece pass (gen7/region.mjs piecesOf, F4): starts, outposts, beacons and glows, ordered by the realm's trails. The land pass keeps
// the baseline draw of every piece (the checks read it,
// so a region always has its five starts, six outposts); once the trails are laid every region draws its pieces again by the trail:
// start 0 stays by the gate, starts 1-4 on the trail first,
// then within 3 places of it on their level, then anywhere (a start off the trail gets a branch of 8 places or less); outposts at the
// ends of branches and spurs and at forks first,
// preferring a sheltered cove, a confluence, a fork on open low ground; beacons twice as likely by the trail. A region that cannot make
// a full set keeps its baseline.
//   pieces_new(), pieces_run(P, regions, I, R, F): P holds the work arrays; the branches to the starts are written into P.ex_* (the
// caller lays them into the trail lists).
import { RW, RH, ATLAS } from './realm-k.mjs';
import { L_WATER, L_ROCK, L_MEADOW } from './realm-level-k.mjs';
import { SIDE_DX, SIDE_DY, cell_dist } from './edge.mjs';
import { num_sort } from './num.mjs';
import { ring_dist_into } from './roads-graph.mjs';
import { FK_STREAM, MOUTH_BODY, KIND_RIVER, KIND_LAKE, MOUTH_STREAM } from './features-k.mjs';
import { NC, SPAWNS_WANT, DEPOTS_WANT, region_wc } from './region-k.mjs';
import { head_road, hash_tail } from './region-hash.mjs';
import { glows_make } from './region-starts.mjs';

const NR = RW * RH;
const EX_MAX = 4096;
const EX_LISTS = 128;

export function pieces_new() {
  return {
    cove: new Uint8Array(NR), conf: new Uint8Array(NR), end_m: new Uint8Array(NR), fork_m: new Uint8Array(NR),
    d0: new Int16Array(NR), q: new Int32Array(NR),
    dl: new Int16Array(NR), toward: new Int32Array(NR), q0: new Int32Array(NR),
    ex_cells: new Int32Array(EX_MAX), ex_start: new Int32Array(EX_LISTS), ex_count: new Int32Array(EX_LISTS), nex: 0, nexc: 0,
    band: new Int32Array(NC), key: new Float64Array(NC), cand: new Int32Array(NC), tmp: new Int32Array(NC),
    sp: new Int32Array(8), nsp: 0, pool: new Int32Array(16),
  };
}

const wet_w = (I, w) => I.land[w] === L_WATER && I.ford[w] === 0;
const in_r = (x, y) => x >= 0 && y >= 0 && x < RW && y < RH;

// A sheltered cove: a walkable shore cell with water on one side only.
function make_cove(P, I) {
  P.cove.fill(0);
  for (let w = 0; w < NR; w++) {
    if (I.walk[w] === 0 || I.ford[w] === 1) continue;
    let n = 0;
    for (let k = 0; k < 4; k++) {
      const x = (w % RW) + SIDE_DX[k];
      const y = ((w / RW) | 0) + SIDE_DY[k];
      if (in_r(x, y) && wet_w(I, y * RW + x)) n++;
    }
    if (n === 1) P.cove[w] = 1;
  }
}

// A confluence: a stream joining a stream, a river or a lake marks the nine cells around where it ends.
function make_conf(P, F) {
  P.conf.fill(0);
  const w = F.w;
  for (let i = 0; i < F.nlist; i++) {
    if (F.ls_kind[i] !== FK_STREAM) continue;
    const s = F.ls_n[i];
    const mk = w.st_mouth_kind[s];
    if (mk !== MOUTH_BODY + KIND_RIVER && mk !== MOUTH_BODY + KIND_LAKE && mk !== MOUTH_STREAM) continue;
    const c = mk === MOUTH_STREAM ? w.st_mouth_c[s] : F.ls_cells[F.ls_start[i] + F.ls_count[i] - 1];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = (c % RW) + dx;
        const y = ((c / RW) | 0) + dy;
        if (in_r(x, y)) P.conf[y * RW + x] = 1;
      }
    }
  }
}

// dl: steps on one level from the trail (4 ways over walkable cells, at most 8), and the step toward it.
function dl_step(P, I, u, k) {
  const x = (u % RW) + SIDE_DX[k];
  const y = ((u / RW) | 0) + SIDE_DY[k];
  if (!in_r(x, y)) return -1;
  const n = y * RW + x;
  if (I.walk[n] === 0 || I.ford[n] === 1 || I.level[n] !== I.level[u] || P.dl[n] <= P.dl[u] + 1) return -1;
  return n;
}

function make_dl(P, I, R) {
  const on = R.g.on;
  P.dl.fill(999);
  P.toward.fill(-1);
  let qn = 0;
  for (let w = 0; w < NR; w++) {
    if (on[w] === 0) continue;
    P.dl[w] = 0;
    P.q0[qn++] = w;
  }
  for (let h = 0; h < qn; h++) {
    const u = P.q0[h];
    for (let k = 0; k < 4 && P.dl[u] < 8; k++) {
      const n = dl_step(P, I, u, k);
      if (n < 0) continue;
      P.dl[n] = P.dl[u] + 1;
      P.toward[n] = u;
      P.q0[qn++] = n;
    }
  }
}

export function pieces_prepare(P, I, R, F) {
  make_cove(P, I);
  make_conf(P, F);
  make_dl(P, I, R);
  ring_dist_into(P.d0, P.q, R.g.on, RW, RH);
  P.end_m.fill(0);
  P.fork_m.fill(0);
  for (let i = 0; i < R.nends; i++) P.end_m[R.ends[i]] = 1;
  for (let i = 0; i < R.nforks; i++) P.fork_m[R.forks[i]] = 1;
  P.nex = 0;
  P.nexc = 0;
}

// ---- starts ----

function cmp_bkc(a, b, P) {
  return P.band[a] - P.band[b] || P.key[a] - P.key[b] || a - b;
}

const start_band = (P, w) => (P.dl[w] === 0 ? 0 : P.dl[w] <= 3 ? 1 : 2);

function sp_ok(P, c) {
  for (let i = 0; i < P.nsp; i++) if (cell_dist(P.sp[i], c) < 5) return false;
  return true;
}

// Starts 1-4 by the trail, five cells apart; when fewer than five, the baseline's starts fill in. Answers true when there are five.
function pick_road_starts(P, G, seed) {
  const ax = G.ax;
  const ay = G.ay;
  const h = head_road(seed, 'spawn-road', ax, ay);
  let n = 0;
  for (let i = 0; i < G.nss; i++) {
    const c = G.start_sites[i];
    if (c === G.spawns[0]) continue;
    P.band[c] = start_band(P, region_wc(ax, ay, c));
    P.key[c] = hash_tail(h, c);
    P.cand[n++] = c;
  }
  num_sort(P.cand, n, cmp_bkc, P, P.tmp);
  P.nsp = 1;
  P.sp[0] = G.spawns[0];
  for (let i = 0; i < n && P.nsp < SPAWNS_WANT; i++) if (sp_ok(P, P.cand[i])) P.sp[P.nsp++] = P.cand[i];
  for (let i = 0; i < G.nsp && P.nsp < SPAWNS_WANT; i++) if (!sp_has(P, G.spawns[i]) && sp_ok(P, G.spawns[i])) P.sp[P.nsp++] = G.spawns[i];
  return P.nsp === SPAWNS_WANT;
}

function sp_has(P, c) {
  for (let j = 0; j < P.nsp; j++) if (P.sp[j] === c) return true;
  return false;
}

// The branch of a start to the trail: its cells from the start along `toward`, when it is one to eight places off the trail.
function add_branches(P, G) {
  for (let i = 0; i < SPAWNS_WANT; i++) {
    const w = region_wc(G.ax, G.ay, G.spawns[i]);
    if (P.dl[w] <= 0 || P.dl[w] > 8) continue;
    P.ex_start[P.nex] = P.nexc;
    for (let u = w; u >= 0; u = P.toward[u]) P.ex_cells[P.nexc++] = u;
    P.ex_count[P.nex] = P.nexc - P.ex_start[P.nex];
    P.nex++;
  }
}

// ---- outposts and beacons ----

function open_low(P, I, w) {
  if (I.level[w] !== 0) return false;
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const m = w + dy * RW + dx;
      if (in_r((w % RW) + dx, ((w / RW) | 0) + dy) && I.walk[m] === 1 && I.ford[m] === 0 && I.level[m] === I.level[w]) n++;
    }
  }
  return n >= 6;
}

// The outposts' band: the lower the better.
function depot_band(P, I, w) {
  const camp = P.cove[w] === 1 || P.conf[w] === 1;
  const end = P.end_m[w] === 1;
  const fork = P.fork_m[w] === 1;
  if ((end || fork) && camp) return 0;
  if (fork && open_low(P, I, w)) return 1;
  if (end) return 2;
  return trail_band(P.d0[w], camp);
}

// The band of a cell off the ends and forks, by its distance d from the trail.
function trail_band(d, camp) {
  if (d <= 1 && camp) return 3;
  if (d === 0) return 4;
  return d <= 1 ? 5 : 6;
}

function is_start(G, c) {
  for (let i = 0; i < G.nsp; i++) if (G.spawns[i] === c) return true;
  return false;
}

function depot_ok(G, c) {
  if (G.comp[c] === 0 || G.land[c] === L_WATER || G.island[c] === 1) return false;
  return c !== G.gate && c !== G.deep && c !== G.swim && !is_start(G, c);
}

function pool_ok(P, n, c) {
  for (let i = 0; i < n; i++) if (cell_dist(P.pool[i], c) < 5) return false;
  return true;
}

// Six outposts, five apart, by band, then the hash of 'depot-road'; a region that cannot make six keeps its baseline.
function make_depots_road(P, G, I, seed) {
  const h = head_road(seed, 'depot-road', G.ax, G.ay);
  let n = 0;
  for (let c = 0; c < NC; c++) {
    if (!depot_ok(G, c)) continue;
    P.band[c] = depot_band(P, I, region_wc(G.ax, G.ay, c));
    P.key[c] = hash_tail(h, c);
    P.cand[n++] = c;
  }
  num_sort(P.cand, n, cmp_bkc, P, P.tmp);
  let np = 0;
  for (let i = 0; i < n && np < DEPOTS_WANT; i++) {
    if (pool_ok(P, np, P.cand[i])) P.pool[np++] = P.cand[i];
  }
  if (np !== DEPOTS_WANT) return;
  G.dp_mark.fill(0);
  G.ndp = np;
  for (let i = 0; i < np; i++) {
    G.dp_list[i] = P.pool[i];
    G.dp_mark[P.pool[i]] = 1;
  }
}

function bc_clear(G, c) {
  for (let i = 0; i < G.nbc; i++) if (cell_dist(G.bc_list[i], c) <= 2) return false;
  return true;
}

// Beacons: the chance (rock 35, meadow 8 in 100) two and a half times as likely within a cell of the trail, a quarter as likely off it;
// none within 2 cells of another.
function make_beacons_road(P, G, seed) {
  const h = head_road(seed, 'cairn-road', G.ax, G.ay);
  G.nbc = 0;
  G.bc_mark.fill(0);
  for (let c = 0; c < NC; c++) {
    const l = G.land[c];
    if ((l !== L_ROCK && l !== L_MEADOW) || G.comp[c] === 0 || G.dp_mark[c] === 1) continue;
    const pct = (l === L_ROCK ? 35 : 8) * (P.d0[region_wc(G.ax, G.ay, c)] <= 1 ? 2.5 : 0.25);
    if (hash_tail(h, c) % 100 >= pct) continue;
    if (!bc_clear(G, c)) continue;
    G.bc_list[G.nbc++] = c;
    G.bc_mark[c] = 1;
  }
}

function piece_region(P, G, I, seed) {
  if (G.nsp === 0 || G.gate < 0) return;
  if (pick_road_starts(P, G, seed)) {
    for (let i = 0; i < SPAWNS_WANT; i++) G.spawns[i] = P.sp[i];
    G.nsp = SPAWNS_WANT;
    add_branches(P, G);
  }
  glows_make(G);
  make_depots_road(P, G, I, seed);
  make_beacons_road(P, G, seed);
}

// The piece pass over the 25 regions in order (the regions array of 25 records).
export function pieces_run(P, regions, I, R, F) {
  pieces_prepare(P, I, R, F);
  for (let ay = 0; ay < ATLAS; ay++) for (let ax = 0; ax < ATLAS; ax++) piece_region(P, regions[ay * ATLAS + ax], I, I.seed);
}

