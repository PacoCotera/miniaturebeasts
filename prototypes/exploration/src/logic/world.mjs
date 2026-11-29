// The grid the Companion's world stands on and the rules read off it: the cell and tile kinds, the seeded hash, what is passable and what a step may cross, soft ground
// and earth banks, the life of a region by its land, and the generated place (the cave under the cliff; the stand-in for a land cell while the tile set loads).
// Pure: it never reads the page's state, the DOM, storage, the clock or Math.random, and never draws. The land itself is generator 7's (src/gen7).

import { mulberry32 } from "../../../core/base/random.mjs";

export const NEW_GEN = 7;         // the generator a new world is made with (src/gen7), written on its region's record
export const GENS = [7];  // the generators the page can play: since the generator 7 reset every save is generator 7 (a generator 6 save is copied to <key>.gen6 and a new world starts)

export const MW = 16, MH = 20;                       // world map, cells
export const PW = 28, PH = 32;
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const L = { MEADOW: 0, POND: 1, ROCK: 2, WOOD: 3, WATER: 4, CLIFF: 5 };
export const T = { GRASS: 0, TALL: 1, FLOWERS: 2, DARK: 3, SAND: 4, WATER: 5, REEDS: 6, ROCK: 7, TRUNK: 8, CLIFF: 9, CFLOOR: 10, CWALL: 11, STEP: 12, DEEP: 13, ISLE: 14, FACE: 15, LIP: 16, STAIR: 17, APRON: 18, WADE: 19, SCREE: 20, BANK: 21 };
export const T_BLOCK = [0, 0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1];   // 15–18 are generator 2's: faces and lips block, stairs and aprons are walked on; 19–21 (a wade, loose scree, an earth bank) block until a partner crosses them

export function hash() {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < arguments.length; i++) {
    const v = arguments[i];
    if (typeof v === 'string') {
      for (let j = 0; j < v.length; j++) { h ^= v.charCodeAt(j); h = Math.imul(h, 16777619); }
    } else {
      const n = Math.floor(v) | 0;
      for (let k = 0; k < 4; k++) { h ^= (n >>> (k * 8)) & 255; h = Math.imul(h, 16777619); }
    }
    h ^= 0x5bd1e995; h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
export function rnd() { return hash.apply(null, arguments) / 4294967296; }
export function makeRng(seed) {
  const s = mulberry32(seed), f = () => s.next() / 4294967296;   // the core's one random module; f is the draw as a share, for the land maker's fractions
  return { f, int: n => s.below(n), range: (a, b) => s.range(a, b), pick: a => s.pick(a), chance: p => f() < p, shuffle: a => s.shuffle(a) };
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const man = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const cxy = c => ({ x: c % MW, y: (c / MW) | 0 });
export const cdist = (a, b) => man(cxy(a), cxy(b));

export function passableIn(G, c, opts = {}) { const l = G.land[c]; return (l !== L.WATER || G.ford[c] === 1 || (!!opts.sure && !!G.soft && G.soft.wade[c] === 1)) && l !== L.CLIFF; }


const FEAT_MIX = {
  [L.MEADOW]: { b: [2, 3], h: .13, u: [0, 1], k: [1, 2], s: [1, 1], n: [0, 1] },
  [L.POND]: { b: [1, 2], h: .09, u: [2, 3], k: [1, 1], s: [0, 1], n: [0, 1] },
  [L.ROCK]: { b: [0, 1], h: .25, u: [0, 1], k: [2, 3], s: [1, 2], n: [1, 2] },
  [L.WOOD]: { b: [2, 3], h: .09, u: [1, 2], k: [0, 1], s: [1, 1], n: [1, 2] },
  [L.WATER]: { b: [1, 1], h: .2, u: [2, 2], k: [1, 1], s: [0, 0], n: [0, 1] },
};
export const DECOR = 'oemi';   // feature kinds that are scenery: never acted on, never block


// Beacons for the whole world, chosen once: the same seeded roll per cell as before, but a beacon is kept only
// if no beacon already stands within 2 cells (a spacing of at least 3), so two never sit side by side.
export function beaconCells(G, seed) {
  if (G.beacons && G.beacons.seed === seed) return G.beacons.set;
  const set = new Set();
  for (let c = 0; c < MW * MH; c++) { const land = G.land[c]; if (land !== L.ROCK && land !== L.MEADOW) continue;
    const cr = makeRng(hash(seed, 'cairn', c)); if (!cr.chance(land === L.ROCK ? .35 : .08)) continue;
    const p = cxy(c); let near = false; for (const b of set) { const q = cxy(b); if (Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) <= 2) { near = true; break; } }
    if (!near) set.add(c); }
  G.beacons = { seed, set }; return set;
}
// Depots: about six per world, never two in one 5×5 area (Chebyshev distance 5 or more), on open land.
export function depotCells(G, seed) {
  if (G.depots && G.depots.seed === seed) return G.depots.set;
  const set = new Set(), R = makeRng(hash(seed, 'depots')), cand = [];
  for (let c = 0; c < MW * MH; c++) if (passableIn(G, c) && G.land[c] !== L.WATER && !G.island[c] && c !== G.gate && c !== G.deep && c !== G.swim && !beaconCells(G, seed).has(c)) cand.push({ c, r: R.f() });
  cand.sort((a, b) => a.r - b.r);
  for (const { c } of cand) { if (set.size >= 6) break; const p = cxy(c);
    if ([...set].every(d => { const q = cxy(d); return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) >= 5; })) set.add(c); }
  G.depots = { seed, set }; return set;
}


export function genPlace(G, seed, key) {
  const lay = key[0] === 'c' ? genCave2(seed, +key.slice(1)) : genPatch2(G, seed, +key);
  lay.w = PW; lay.h = PH;   // a place carries its own size in tiles; the generated ones, caves included, are 28×32
  return lay;
}

// ---- generator 2 (integer only) ----
// Terrain levels and stairs: today's meadow with three height levels, one-level steps, cliff edges and stairs (ramp edges) on a spanning
// tree. Integers only, so a C port gives the same worlds: every random number comes from hash() or makeRng(...).int(n), every
// sort breaks ties by the lower index, arrays are of fixed size and queues are capped at 320. No generator 2 world writes L.CLIFF.

export const EDGE = { OPEN: 0, CLIFF: 1, RAMP: 2 };          // 3 LEDGE, 4 RIVER, 5 FOREST, 6 GATE reserved for phases 2–5
export const G2 = { TRIES: 8, P1: 8, P2: 4, WOOD_N: 80, ROCK_N: 48, RAMP_Q: 16384, LV_PCT: [15, 45, 40],
                    ZONE_MIN: 4, MIN_SHARE_PCT: 10, MIN_COMP_PCT: 70, START_REACH: 12, SADDLE_SCANS: 64 };
// The terrain layer of a generator 2 place: the piece kind in lay.terr, its mask or part in lay.tmask.
export const TERR = { NONE: 0, LIP: 1, FACE: 2, SIDE: 3, SHADOW: 4, STAIR: 5, LANDING: 6, FOOT: 7, APRON_TOP: 8 };

const NC = MW * MH;
const NB8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];   // N, NE, E, SE, S, SW, W, NW: a lip's mask bits
const SIDES = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];

// Value noise in Q15 (0–32767) at integer x, y >= 0 on a lattice of P.
const sm = f => (((f * f) >>> 15) * (98304 - 2 * f)) >>> 15;          // smoothstep in Q15
const lerpQ = (a, b, w) => a + (((b - a) * w) >> 15);                  // arithmetic shift (floor)
export function noiseQ(s, x, y, P) {
  const ix = (x / P) | 0, iy = (y / P) | 0, fx = (((x % P) * 32768) / P) | 0, fy = (((y % P) * 32768) / P) | 0;
  const v = (i, j) => hash(s, i, j) >>> 17, sx = sm(fx), sy = sm(fy);
  return lerpQ(lerpQ(v(ix, iy), v(ix + 1, iy), sx), lerpQ(v(ix, iy + 1), v(ix + 1, iy + 1), sx), sy); }
// noiseQ over a place's tiles (0 <= x < PW, 0 <= y < PH) with each lattice value hashed once: the same numbers as noiseQ(s, x, y, P).
function noiseTab(s, P) {
  const gw = (((PW - 1) / P) | 0) + 2, gh = (((PH - 1) / P) | 0) + 2, g = new Int32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) g[j * gw + i] = hash(s, i, j) >>> 17;
  return (x, y) => { const ix = (x / P) | 0, iy = (y / P) | 0, sx = sm((((x % P) * 32768) / P) | 0), sy = sm((((y % P) * 32768) / P) | 0), k = iy * gw + ix;
    return lerpQ(lerpQ(g[k], g[k + 1], sx), lerpQ(g[k + gw], g[k + gw + 1], sx), sy); };
}

// Edges (D10): edge[2c] is the kind of cell c's east side, edge[2c + 1] of its south side.
export function edgeIndex(a, dir) {   // a is a cell, dir a DIRS key; the caller has checked the neighbour is on the map
  return dir === 'right' ? 2 * a : dir === 'left' ? 2 * (a - 1) : dir === 'down' ? 2 * a + 1 : 2 * (a - MW) + 1; }
export function edgeKindIn(G, a, dir) { return G.edge[edgeIndex(a, dir)]; }
// opts (all optional; with none the result is today's, bit for bit): opts.sure lets a wade cell and a scree edge pass (G.soft); opts.bank is "all" (every earth bank, for reach) or a Set of dug edge indices (G.banks).
export function canStepIn(G, a, dir, opts = {}) {
  const [dx, dy] = DIRS[dir], x = a % MW + dx, y = ((a / MW) | 0) + dy;
  if (x < 0 || y < 0 || x >= MW || y >= MH) return false;
  const b = y * MW + x, k = edgeKindIn(G, a, dir);
  if (!passableIn(G, b, opts)) return false;
  if (k === EDGE.OPEN || k === EDGE.RAMP) return true;   // an unknown kind blocks
  if (k !== EDGE.CLIFF || (!opts.sure && !opts.bank)) return false;
  const i = edgeIndex(a, dir);
  if (opts.sure && G.soft && G.soft.scree[i] === 1) return true;
  return !!opts.bank && !!G.banks && G.banks[i] === 1 && (opts.bank === 'all' || (opts.bank.has && opts.bank.has(i))); }

// ---- soft ground and earth banks (pure overlays: the page attaches G.soft and G.banks after mounting; no genWorld calls them, so no world changes) ----
// Wades: a water cell that is not a ford, with land on two opposite sides. Scree: a one-level cliff edge with rock on at least one side. Banks: a one-level cliff edge of soil on both sides.
export const SOFT = { WADE_N: 2, WADE_N_WET: 4, SCREE_N: 2, SCREE_N_HIGH: 3, SCREE_N_WET: 1, SHORTCUT_MIN: 6, POCKET_MIN: 2 };
const SOFT_DIRS = ['up', 'down', 'left', 'right'];
const stepCellOf = (c, dir) => { const [dx, dy] = DIRS[dir], x = c % MW + dx, y = ((c / MW) | 0) + dy; return x < 0 || y < 0 || x >= MW || y >= MH ? -1 : y * MW + x; };
function floodFrom(G, src) {   // walking distance over the world as it is today (no opts), islands left out
  const dist = new Int16Array(NC).fill(-1), q = [src]; dist[src] = 0;
  for (let h = 0; h < q.length; h++) { const c = q[h];
    for (const dir of SOFT_DIRS) { const d = stepCellOf(c, dir); if (d < 0 || dist[d] >= 0 || G.island[d] || !canStepIn(G, c, dir)) continue; dist[d] = dist[c] + 1; q.push(d); } }
  return dist;
}
// What crossing between cells a and b would open: { kind: 0 pocket, v: cells outside G.comp } or { kind: 1 shortcut, v: walking steps today }, or null.
function softValue(G, a, b) {
  if (G.island[a] || G.island[b]) return null;
  const da = floodFrom(G, a);
  if (da[b] >= 0) return da[b] >= SOFT.SHORTCUT_MIN ? { kind: 1, v: da[b] } : null;
  if (!!G.comp[a] === !!G.comp[b]) return null;
  const f = G.comp[a] ? floodFrom(G, b) : da; let n = 0; for (let c = 0; c < NC; c++) if (f[c] >= 0 && !G.comp[c]) n++;
  return n >= SOFT.POCKET_MIN ? { kind: 0, v: n } : null;
}
// An edge i (cells a and its east or south neighbour b): its cells and whether it touches the gate or any stair edge of those two cells.
const edgeCells = i => { const a = i >> 1, b = i & 1 ? a + MW : a + 1; return [a, b]; };
function edgeOk(G, i) {
  const a = i >> 1, x = a % MW, y = (a / MW) | 0; if (i & 1 ? y >= MH - 1 : x >= MW - 1) return false;
  const [c, d] = edgeCells(i); return c !== G.gate && d !== G.gate; }
function nearRamp(G, i) {
  for (const c of edgeCells(i)) for (const dir of SOFT_DIRS) if (stepCellOf(c, dir) >= 0 && G.edge[edgeIndex(c, dir)] === EDGE.RAMP) return true;
  return false; }
export function softGround(G, seed) {
  const wade = new Uint8Array(NC), scree = new Uint8Array(2 * NC), wet = G.biome === 'marsh' || G.biome === 'meres', high = G.biome === 'fells' || G.biome === 'tarns';
  const pick = (cands, n) => { cands.sort((p, q) => p.kind - q.kind || q.v - p.v || p.k - q.k || p.i - q.i); return cands.slice(0, n); };
  const wc = [];
  for (let c = 0; c < NC; c++) {
    if (G.land[c] !== L.WATER || G.ford[c] === 1 || G.island[c]) continue;
    const x = c % MW, y = (c / MW) | 0; let bad = false;
    for (const [dx, dy] of NB8) { const X = x + dx, Y = y + dy; if (onMapXY(X, Y) && G.island[Y * MW + X]) bad = true; }
    for (const dir of SOFT_DIRS) { const d = stepCellOf(c, dir); if (d >= 0 && (G.ford[d] === 1 || (G.edge && G.edge[edgeIndex(c, dir)] === EDGE.RAMP))) bad = true; }
    if (bad) continue;
    const dry = d => d >= 0 && G.land[d] !== L.WATER && G.land[d] !== L.CLIFF && !G.island[d];
    for (const [d1, d2] of [['left', 'right']]) {   // west to east only: a place's river runs north to south and its crossing row runs across it
      const a = stepCellOf(c, d1), b = stepCellOf(c, d2); if (!dry(a) || !dry(b)) continue;
      if (G.edge && (G.edge[edgeIndex(c, d1)] !== EDGE.OPEN || G.edge[edgeIndex(c, d2)] !== EDGE.OPEN)) continue;
      const v = softValue(G, a, b); if (v) { wc.push({ i: c, kind: v.kind, v: v.v, k: hash(seed, 'soft', 'w', c) }); break; } }
  }
  for (const w of pick(wc, wet ? SOFT.WADE_N_WET : SOFT.WADE_N)) wade[w.i] = 1;
  if (G.edge && G.level) {
    const sc = [];
    for (let i = 0; i < 2 * NC; i++) {
      if (G.edge[i] !== EDGE.CLIFF || !edgeOk(G, i)) continue;
      const [a, b] = edgeCells(i), la = G.land[a], lb = G.land[b];
      if (Math.abs(G.level[a] - G.level[b]) !== 1 || la === L.WATER || lb === L.WATER || la === L.CLIFF || lb === L.CLIFF || (la !== L.ROCK && lb !== L.ROCK) || nearRamp(G, i)) continue;
      const v = softValue(G, a, b); if (v) sc.push({ i, kind: v.kind, v: v.v, k: hash(seed, 'soft', 's', i) });
    }
    for (const s of pick(sc, wet ? SOFT.SCREE_N_WET : high ? SOFT.SCREE_N_HIGH : SOFT.SCREE_N)) scree[s.i] = 1;
  }
  return { wade, scree };
}
// Earth banks: a few per world (BANK_MIN to BANK_MAX, fewer where no candidate qualifies), picked the way softGround picks its features. A candidate is a one-level
// cliff edge with soil on both sides (no rock, cliff cell or water), never the gate's, that opens a pocket or a shortcut of SHORTCUT_MIN steps or more that the
// plain cliffs and stairs do not. Pockets first, then the larger value; no two banks within two cells of each other. Every other soil cliff stays a cliff. Indexed like G.edge.
export const BANK = { MIN: 3, MAX: 5, APART: 2 };
export const BANK_IN = 3;   // rows between a place's border and a bank's face in the place (the bank piece itself is the art desk's 2 x 2 block, unchanged)
export function bankEdges(G, seed = 0) {
  const bank = new Uint8Array(2 * NC); if (!G.edge || !G.level) return bank;
  if (G.gen === 7) return bank;   // a generator 7 region has no bank on a cell edge: its banks are tile sites in the land (levels.mjs banksIn), drawn in the places, never picked by cell
  const cands = [];
  for (let i = 0; i < 2 * NC; i++) {
    if (G.edge[i] !== EDGE.CLIFF || !edgeOk(G, i)) continue;
    const [a, b] = edgeCells(i), bad = c => G.land[c] === L.ROCK || G.land[c] === L.CLIFF || G.land[c] === L.WATER;
    if (Math.abs(G.level[a] - G.level[b]) !== 1 || bad(a) || bad(b)) continue;
    const v = softValue(G, a, b); if (v) cands.push({ i, kind: v.kind, v: v.v, k: hash(seed, 'bank', i) });
  }
  cands.sort((p, q) => p.kind - q.kind || q.v - p.v || p.k - q.k || p.i - q.i);
  const n = BANK.MIN + hash(seed, 'bank', 'n') % (BANK.MAX - BANK.MIN + 1), took = [];
  for (const c of cands) {
    if (took.length >= n) break;
    const cc = edgeCells(c.i);
    if (took.some(t => edgeCells(t).some(u => cc.some(w => Math.max(Math.abs(u % MW - w % MW), Math.abs(((u / MW) | 0) - ((w / MW) | 0))) <= BANK.APART)))) continue;
    took.push(c.i); bank[c.i] = 1;
  }
  return bank;
}
// A stair's first tile along its side: i is the edge index, len PW on north and south sides, PH on east and west; seed is the world seed.
// What a side of a cell is in the world, the one word every view draws: 'mapend' (no cell beyond), 'open' (a passable cell, edge open), 'stair' (a ramp edge), 'cliff' (a one-level or higher
// drop), 'scree' and 'bank' (a cliff edge a partner can cross), 'wade' (a mud cell, west or east only) or 'water' (a cell nobody walks). Needs G.edge (generator 2 and later).
export function sideKind(G, c, dir) {
  const [dx, dy] = DIRS[dir], x = (c % MW) + dx, y = ((c / MW) | 0) + dy;
  if (x < 0 || y < 0 || x >= MW || y >= MH) return 'mapend';
  const n = y * MW + x, k = edgeKindIn(G, c, dir), ei = G.edge ? edgeIndex(c, dir) : -1;
  if (G.land[n] === L.CLIFF) return 'water';
  if (k === EDGE.RAMP) return 'stair';
  if (k === EDGE.CLIFF) return G.soft && G.soft.scree[ei] ? 'scree' : G.banks && G.banks[ei] ? 'bank' : 'cliff';
  if (!canStepIn(G, c, dir)) return G.soft && G.soft.wade[n] ? 'wade' : 'water';
  return 'open';
}
export function stairPos(seed, i, len) { return (len / 2 - 1) + (hash(seed, 'stair', i) % 9) - 4; }

const onMapXY = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;








// finishLayout with squared distances, ties by tile index; faces and lips count as wet beside a slab.
function finishLayout2(lay, spawnPt0) {
  let spawnPt = spawnPt0;
  const { tiles, feats } = lay, I = (x, y) => y * PW + x, NP = PW * PH, FAR = 1 << 30, DV = Object.values(DIRS);
  const solid = new Uint8Array(NP);
  for (let i = 0; i < NP; i++) solid[i] = T_BLOCK[tiles[i]];
  for (const f of feats) if (!DECOR.includes(f.kind)) solid[I(f.x, f.y)] = 1;
  const comp = new Int16Array(NP).fill(-1); let best = -1, bestN = 0;
  for (let s0 = 0; s0 < NP; s0++) {
    if (solid[s0] || comp[s0] >= 0) continue; let n = 0; const st = [s0]; comp[s0] = s0;
    while (st.length) { const i = st.pop(), x = i % PW, y = (i / PW) | 0; n++;
      for (const [dx, dy] of DV) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= PW || Y >= PH) continue; const j = I(X, Y); if (!solid[j] && comp[j] < 0) { comp[j] = s0; st.push(j); } } }
    if (n > bestN) { bestN = n; best = s0; }
  }
  const reach = new Uint8Array(NP);
  for (let i = 0; i < NP; i++) if (comp[i] === best && best >= 0) reach[i] = 1;
  if (!reach[I(spawnPt.x, spawnPt.y)]) { let bd = FAR, bp = spawnPt;
    for (let i = 0; i < NP; i++) if (reach[i]) { const x = i % PW, y = (i / PW) | 0, d = (x - spawnPt.x) * (x - spawnPt.x) + (y - spawnPt.y) * (y - spawnPt.y); if (d < bd) { bd = d; bp = { x, y }; } }
    spawnPt = bp; }
  { const wet = t => t === T.WATER || t === T.DEEP || t === T.CLIFF || t === T.CWALL || t === T.ISLE || t === T.FACE || t === T.LIP;
    const ok = (x, y) => { if (x < 2 || y < 2 || x >= PW - 2 || y >= PH - 2) return false;
      let w = 0; for (const [dx, dy] of DV) if (wet(tiles[I(x + dx, y + dy)])) w++;
      if (w > 1) return false;
      return DV.some(([dx, dy]) => { const tx = x + dx, ty = y + dy, sx = x - dx, sy = y - dy; return !solid[I(tx, ty)] && tiles[I(tx, ty)] !== T.STEP && tx >= 1 && ty >= 1 && tx < PW - 1 && ty < PH - 1 && reach[I(sx, sy)] && !solid[I(sx, sy)]; }); };
    for (const f of feats) { if (f.kind !== 's' || ok(f.x, f.y)) continue;
      solid[I(f.x, f.y)] = 0; let bd = FAR, bp = null;
      for (let i = 0; i < NP; i++) { const x = i % PW, y = (i / PW) | 0; if (solid[i] || !reach[i] || tiles[i] === T.STEP || (x === spawnPt.x && y === spawnPt.y)) continue; solid[i] = 1; const good = ok(x, y); solid[i] = 0;
        if (good) { const d = Math.abs(x - f.x) + Math.abs(y - f.y); if (d < bd) { bd = d; bp = { x, y }; } } }
      if (bp) { f.x = bp.x; f.y = bp.y; } solid[I(f.x, f.y)] = 1; reach[I(f.x, f.y)] = 0; } }
  lay.feats = feats.filter(f => DECOR.includes(f.kind) || f.kind === 'g' ||
    DV.some(([dx, dy]) => { const x = f.x + dx, y = f.y + dy; return x >= 0 && y >= 0 && x < PW && y < PH && reach[I(x, y)]; }));
  lay.reach = reach; lay.spawnPt = spawnPt;
  const sd = new Int16Array(NP).fill(999), sq = [];
  for (let i = 0; i < NP; i++) if (lay.shelter[i] && !T_BLOCK[tiles[i]]) { sd[i] = 0; sq.push(i); }
  for (let h = 0; h < sq.length; h++) { const i = sq[h], x = i % PW, y = (i / PW) | 0;
    for (const [dx, dy] of DV) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= PW || Y >= PH) continue; const j = I(X, Y); if (sd[j] > sd[i] + 1 && !T_BLOCK[tiles[j]]) { sd[j] = sd[i] + 1; sq.push(j); } } }
  lay.sdist = sd;
  return lay;
}

// The terrain bands of a place: kind, mask and tile code for each tile on the outer two rows and columns.
function g2Bands(G, cell, tiles, terr, tmask, w = PW, h = PH) {
  const cx = cell % MW, cy = (cell / MW) | 0, l = G.level[cell], I = (x, y) => y * w + x;
  const onMap = (dx, dy) => onMapXY(cx + dx, cy + dy);
  const lvAt = (dx, dy) => onMap(dx, dy) ? G.level[(cy + dy) * MW + cx + dx] : l;   // off the map, the edge is never a drop
  const N = lvAt(0, -1), S = lvAt(0, 1), W = lvAt(-1, 0), E = lvAt(1, 0), NW = lvAt(-1, -1), NE = lvAt(1, -1), SW = lvAt(-1, 1), SE = lvAt(1, 1);
  const set = (x, y, kind, m, code) => { const i = I(x, y); terr[i] = kind; tmask[i] = m; if (code >= 0) tiles[i] = code; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x > 1 && x < w - 2 && y > 1 && y < h - 2) continue;
    let m = 0;
    for (let b = 0; b < 8; b++) { const X = x + NB8[b][0], Y = y + NB8[b][1], dx = X < 0 ? -1 : X >= w ? 1 : 0, dy = Y < 0 ? -1 : Y >= h ? 1 : 0;
      if ((dx || dy) && lvAt(dx, dy) < l) m |= 1 << b; }
    if (m) { set(x, y, TERR.LIP, m, T.LIP); continue; }
    if (y <= 1 && N > l) { let b = y === 1 ? 1 : 0;
      if (x === 0) { if (W > l) b |= 8; else if (!(W === l && NW > l)) b |= 2; }
      if (x === w - 1) { if (E > l) b |= 16; else if (!(E === l && NE > l)) b |= 4; }
      set(x, y, TERR.FACE, b, T.FACE); continue; }
    const west = x === 0 && W > l, east = x === w - 1 && E > l;
    if (west || east) { let b = west ? 1 : 0; const hiN = west ? NW : NE, hiS = west ? SW : SE;
      if (y === 0 && !(N === l && hiN > l)) b |= 2;
      if (y === h - 1 && !(S === l && hiS > l)) { b |= 4; if (S === l && onMap(west ? -1 : 1, 1) && hiS === l) b |= 8; }
      set(x, y, TERR.SIDE, b, T.FACE); continue; }
    if (y <= 1 && x === 0 && NW > l && N === l && onMap(-1, 0) && W === l) { set(x, y, TERR.SIDE, 1 | 16 | (y === 1 ? 4 : 0), T.FACE); continue; }   // bit 4: the side tail
    if (y <= 1 && x === w - 1 && NE > l && N === l && onMap(1, 0) && E === l) { set(x, y, TERR.SIDE, 16 | (y === 1 ? 4 : 0), T.FACE); continue; }
    if (y === h - 1 && S > l) set(x, y, TERR.SHADOW, 0, -1);
  }
}
// The stairs of a place, one per ramp side, with their entry tiles.
function g2Stairs(G, seed, cell, tiles, terr, tmask, w = PW, h = PH, stairAt = null) {
  const cx = cell % MW, cy = (cell / MW) | 0, l = G.level[cell], stairs = [];
  for (const [dir, dx, dy] of SIDES) {
    if (!onMapXY(cx + dx, cy + dy)) continue;
    const i = edgeIndex(cell, dir); if (G.edge[i] !== EDGE.RAMP) continue;
    const lo = G.level[(cy + dy) * MW + cx + dx] > l;
    const facing = dir === 'up' ? (lo ? 'S' : 'N') : dir === 'down' ? (lo ? 'N' : 'S') : dir === 'left' ? (lo ? 'E' : 'W') : (lo ? 'W' : 'E');
    const vertical = dir === 'up' || dir === 'down', s = stairAt ? stairAt(dir, i, vertical ? w : h) : stairPos(seed, i, vertical ? w : h);
    const xy = (k, d) => ({ x: dir === 'left' ? d : dir === 'right' ? w - 1 - d : k, y: dir === 'up' ? d : dir === 'down' ? h - 1 - d : k });
    const put = (k, d, kind, m, code) => { const p = xy(k, d), j = p.y * w + p.x; terr[j] = kind; tmask[j] = m; tiles[j] = code; };
    const fc = { S: 0, N: 1, E: 2, W: 3 }[facing] << 4;
    const stair = depth => { const ps = []; for (let d = 0; d < depth; d++) for (let k = s; k <= s + 1; k++) ps.push(xy(k, d));
      const x0 = Math.min(...ps.map(p => p.x)), y0 = Math.min(...ps.map(p => p.y));
      for (const p of ps) { const j = p.y * w + p.x; terr[j] = TERR.STAIR; tmask[j] = fc | ((p.y - y0) * 2 + (p.x - x0)); tiles[j] = T.STAIR; } };
    let ed;
    if (lo && facing === 'N') { put(s, 0, TERR.FOOT, 0, T.APRON); put(s + 1, 0, TERR.FOOT, 1, T.APRON); ed = 0; }
    else if (lo) { stair(2); put(s, 2, TERR.FOOT, 0, T.APRON); put(s + 1, 2, TERR.FOOT, 1, T.APRON); ed = 2; }
    else if (facing === 'N') { stair(1); put(s, 1, TERR.APRON_TOP, 0, T.APRON); put(s + 1, 1, TERR.APRON_TOP, 1, T.APRON); ed = 1; }
    else { put(s, 0, TERR.LANDING, 0, T.APRON); put(s + 1, 0, TERR.LANDING, 1, T.APRON); ed = 0; }
    stairs.push({ dir, facing, role: lo ? 'lo' : 'hi', s, entry: xy(s, ed) });
  }
  return stairs;
}

// The edges of a place, laid as the world has them: the ONE source every place is built from (a generated place here, a baked one through places/src/adapter.mjs), so the
// map, the reach view and the cell show the same land. Over a w x h grid of tiles (the page's 28 x 32, or a template's own size) it writes the water bands toward water
// neighbours and the swimmer's side, the cliff lips, faces and sides (G.level), the stairs of every ramp edge, and the scree and bank crossings of every soft edge.
// o: { w, h, tiles, terr, tmask } (arrays of w * h, written), ns (the place's noise seed), stairAt(dir, edgeIndex, len) the stair's first column (default stairPos),
// crossAt likewise for a crossing, waterDepth: { min, span } (default 3 and 4 tiles, the swimmer's side deeper). Returns { stairs, cross }.
export function edgeLayer(G, seed, cell, o) {
  const w = o.w || PW, h = o.h || PH, { tiles, terr, tmask } = o, ns = o.ns != null ? o.ns : hash(seed, 'pn2', cell);
  const { x: cx, y: cy } = cxy(cell), isFord = G.land[cell] === L.WATER, I = (x, y) => y * w + x, setT = (x, y, t) => { if (x >= 0 && y >= 0 && x < w && y < h) tiles[I(x, y)] = t; };
  const wd = o.waterDepth || { min: 3, span: 5 }, sw = o.swimDepth || { min: 7, span: 3 };
  // 2. Water bands and the swimmer side (no cell is L.CLIFF in generator 2).
  const nbLand = (dx, dy) => { const x = cx + dx, y = cy + dy; if (!onMapXY(x, y)) return -1; const c = y * MW + x;
    if (G.land[c] === L.WATER) return G.ford[c] ? L.POND : L.WATER; return G.land[c]; };
  for (const [dn, dx, dy] of SIDES) {
    const swimSide = cell === G.swim && dn === G.swimDir;
    const nl = nbLand(dx, dy); if (!swimSide && nl !== L.WATER) continue;
    if (isFord && dx === 0) continue;
    const len = dx === 0 ? w : h;
    for (let k = 0; k < len; k++) {
      const depth = swimSide ? sw.min + ((noiseQ(ns + 61, k, 0, 4) * sw.span + 32768) >> 16) : wd.min + ((noiseQ(ns + dx * 7 + dy * 13 + 99, k, 0, 4) * wd.span + 32768) >> 16);
      for (let d = 0; d <= depth; d++) {
        const x = dn === 'left' ? d : dn === 'right' ? w - 1 - d : k, y = dn === 'up' ? d : dn === 'down' ? h - 1 - d : k;
        if (swimSide) { if (d < 3) setT(x, y, T.ISLE); else if (d < depth) setT(x, y, T.DEEP); else if (!T_BLOCK[tiles[I(x, y)]]) setT(x, y, hash(ns, x, y, 2) & 1 ? T.REEDS : T.SAND); }
        else if (d < depth) { if (tiles[I(x, y)] !== T.DEEP && tiles[I(x, y)] !== T.ISLE) setT(x, y, T.WATER); }
        else if (nl === L.WATER && !T_BLOCK[tiles[I(x, y)]]) setT(x, y, hash(ns, x, y, 2) & 1 ? T.REEDS : T.SAND);
      }
    }
  }
  // 3. Terrain bands, then stairs.
  g2Bands(G, cell, tiles, terr, tmask, w, h);
  const stairs = g2Stairs(G, seed, cell, tiles, terr, tmask, w, h, o.stairAt || null);
  // Soft ground and banks (G.soft, G.banks: attached by the page, absent in every golden): a scree or bank edge gets a crossing two tiles wide through the outer two rows, laid like a stair's.
  const cross = [];
  if (G.soft || G.banks) for (const [dir, dx, dy] of SIDES) {
    if (!onMapXY(cx + dx, cy + dy)) continue;
    const ei = edgeIndex(cell, dir); if (G.edge[ei] !== EDGE.CLIFF) continue;
    const kind = G.soft && G.soft.scree[ei] ? 'scree' : G.banks && G.banks[ei] ? 'bank' : null; if (!kind) continue;
    const vertical = dir === 'up' || dir === 'down', s = o.crossAt ? o.crossAt(dir, ei, vertical ? w : h) : stairPos(seed, ei, vertical ? w : h);
    const xy = (k, d) => ({ x: dir === 'left' ? d : dir === 'right' ? w - 1 - d : k, y: dir === 'up' ? d : dir === 'down' ? h - 1 - d : k });
    // A bank stands BANK_IN rows in from the place's border, so its whole face lies inside the view (on the border it showed as a strip at the edge); scree stays on the border rows.
    const off = kind === 'bank' ? BANK_IN : 0;
    for (let d = 0; d < off + 2; d++) for (let k = s; k <= s + 1; k++) { const p = xy(k, d), j = I(p.x, p.y); if (d >= off) tiles[j] = kind === 'scree' ? T.SCREE : T.BANK; terr[j] = 0; tmask[j] = 0; }
    cross.push({ dir, kind, s, ei, off, entry: xy(s, off + 2) });
  }
  return { stairs, cross };
}

export function genPatch2(G, seed, cell) {
  const R = makeRng(hash(seed, 'p2', cell)), ns = hash(seed, 'pn2', cell), NP = PW * PH;
  const land = G.land[cell], { x: cx, y: cy } = cxy(cell), isFord = land === L.WATER;
  const tiles = new Uint8Array(NP), shelter = new Uint8Array(NP), feats = [], occ = new Uint8Array(NP);
  const terr = new Uint8Array(NP), tmask = new Uint8Array(NP), resv = new Uint8Array(NP);
  const I = (x, y) => y * PW + x, inb = (x, y) => x >= 0 && y >= 0 && x < PW && y < PH;
  const setT = (x, y, t) => { if (inb(x, y)) tiles[I(x, y)] = t; };
  const base = land === L.WOOD ? T.DARK : land === L.ROCK ? T.SAND : T.GRASS;
  // 1. Base tiles.
  { const q5 = noiseTab(hash(ns, 1), 5), q3 = noiseTab(hash(ns, 2), 3);   // n2 with lattices 5 and 3
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      let t = base; const n = ((2 * q5(x, y) + q3(x, y)) / 3) | 0;
      if (base === T.GRASS) { if (n > 20644) t = T.TALL; else if (hash(ns, x, y, 1) % 1000 < 45) t = T.FLOWERS; }
      else if (base === T.DARK) { if (n > 19661) t = T.TALL; }
      else if (n < 11141) t = T.GRASS;
      tiles[I(x, y)] = t;
    } }
  // 2 and 3. The edges: water bands and the swimmer side, terrain bands, stairs, scree and bank crossings (edgeLayer, above); from here on no random placement touches the terrain layer or the ring around a stair.
  const { stairs, cross } = edgeLayer(G, seed, cell, { w: PW, h: PH, tiles, terr, tmask, ns });
  for (const q of cross) for (let d = 0; d < q.off + 3; d++) for (let k = q.s - 1; k <= q.s + 2; k++) {
    const x = q.dir === 'left' ? d : q.dir === 'right' ? PW - 1 - d : k, y = q.dir === 'up' ? d : q.dir === 'down' ? PH - 1 - d : k; if (inb(x, y)) resv[I(x, y)] = 1; }
  for (let i = 0; i < NP; i++) if (terr[i] >= TERR.STAIR) { const x = i % PW, y = (i / PW) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inb(x + dx, y + dy)) resv[I(x + dx, y + dy)] = 1; }
  const free = i => !terr[i] && !resv[i];
  // 4. Ford river.
  if (isFord) {
    for (let y = 0; y < PH; y++) { const w = (noiseQ(ns + 3, 0, y, 4) - 16384 + 4096) >> 13;
      for (let x = 9 + w; x <= 18 + w; x++) setT(x, y, T.WATER); setT(8 + w, y, T.REEDS); setT(19 + w, y, T.SAND); }
    const stepT = G.soft && G.soft.wade[cell] === 1 ? T.WADE : T.STEP;   // a wade is mud across the row, never the ford's stones
    for (let x = 0; x < PW; x++) if (tiles[I(x, 16)] === T.WATER) setT(x, 16, stepT);
  }
  const keep = i => tiles[i] === T.DEEP || tiles[i] === T.ISLE || terr[i] !== 0;
  // 5. Pond.
  if (land === L.POND) {
    const px = 6 + R.int(16), py = 5 + R.int(16), rxq = 56 + R.int(41), ryq = 56 + R.int(49), q = noiseTab(ns + 5, 3);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const i = I(x, y); if (keep(i) || resv[i]) continue;
      const X = (x - px) * 16, Y = (y - py) * 16;
      const v = ((X * X * 4096 / (rxq * rxq)) | 0) + ((Y * Y * 4096 / (ryq * ryq)) | 0) + ((q(x, y) / 10) | 0) - 1638;
      if (v < 4096) setT(x, y, T.WATER); else if (v < 6554 && tiles[i] !== T.WATER) setT(x, y, hash(ns, x, y, 3) % 100 < 55 ? T.REEDS : T.SAND);
    }
  }
  const walk = (x, y) => inb(x, y) && !T_BLOCK[tiles[I(x, y)]] && free(I(x, y));
  // 6. Overhangs, boulders, trees.
  const fellsRock = G.biome === 'fells' && land === L.ROCK, footN = fellsRock && cy > 0 && G.level[cell - MW] > G.level[cell];
  // Under a stair from a cliff (the north one first, then south, west, east), the other half of the stones falls as a fan below the stair, opening away from the cliff: a row is the stair's foot row plus the smallest of three rolls over the place's depth, and the stones are single tiles, alternately on the two sides of the stair's columns, within the fan's width.
  const fanSt = fellsRock ? ['up', 'down', 'left', 'right'].map(dn => stairs.find(st => st.dir === dn && st.role === 'lo')).find(Boolean) || null : null;
  // On a Fells stair place no overhang stands within 5 columns and 6 rows of the stair's entry or on its screen, and none lies on a path that step 9 will carve (a cut overhang reads as two pillars).
  const ovBar = new Set(), pathCells = new Set();   // pathCells: the tiles step 9 will carve, which clear any stone on them
  if (fanSt) {
    for (let dy = -6; dy <= 6; dy++) for (let dx = -5; dx <= 5; dx++) if (inb(fanSt.entry.x + dx, fanSt.entry.y + dy)) ovBar.add(I(fanSt.entry.x + dx, fanSt.entry.y + dy));
    const cx0 = Math.max(0, Math.min(PW * 48 - 450, fanSt.entry.x * 48 + 24 - 225)), cy0 = Math.max(0, Math.min(PH * 48 - 532, fanSt.entry.y * 48 + 24 - 266));   // the stair's screen (450 x 532, the camera clamped to the place): no overhang on it either
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const sx = x * 48 + 24 - cx0, sy = y * 48 + 24 - cy0; if (sx >= 0 && sx < 450 && sy >= 0 && sy < 532) ovBar.add(I(x, y)); }
    const mark = (x0, y0, x1, y1) => { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) { ovBar.add(I(x0, y)); pathCells.add(I(x0, y)); } for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) { ovBar.add(I(x, y1)); pathCells.add(I(x, y1)); } };
    for (const st of stairs) { const k = st.s, p = st.dir === 'up' ? { x: k, y: 3 } : st.dir === 'down' ? { x: k, y: PH - 4 } : st.dir === 'left' ? { x: 3, y: k } : { x: PW - 4, y: k };
      mark(st.entry.x, st.entry.y, p.x, p.y); mark(p.x, p.y, 14, p.y); mark(14, p.y, 14, PH - 3); }
  }
  const ovN = Math.max(G.glow.includes(cell) ? 1 : 0, land === L.ROCK ? 2 : land === L.MEADOW ? 1 : R.int(100) < 45 ? 1 : 0);
  for (let k = 0, tries = 0; k < ovN && tries < 400; tries++) {
    const ox = 2 + R.int(PW - 7), oy = 2 + R.int(PH - 8); let okO = true;
    for (let dy = 0; dy <= 3 && okO; dy++) for (let dx = -1; dx <= 3; dx++) if (!walk(ox + dx, oy + dy)) { okO = false; break; }
    if (okO && fanSt) for (let dy = 0; dy <= 2 && okO; dy++) for (let dx = 0; dx < 3; dx++) if (ovBar.has(I(ox + dx, oy + dy))) { okO = false; break; }
    if (!okO) continue;
    for (let dx = 0; dx < 3; dx++) { setT(ox + dx, oy, T.ROCK); setT(ox + dx, oy + 1, T.ROCK); shelter[I(ox + dx, oy + 2)] = 1; occ[I(ox + dx, oy + 2)] = 1; }
    feats.push({ id: 'o' + k, kind: 'o', x: ox, y: oy }); k++;
  }
  // Generator 4's Fells: a rock place has four times the stone placements (eight times on a stair place), half of them gathered at the foot of a cliff on the stair's side (north when there is a cliff but no stair).
  const rockN = land === L.ROCK ? (6 + R.int(4)) * (fellsRock ? (fanSt ? 8 : 7) : 1) : R.int(2) + (land === L.MEADOW ? 1 : 0);
  const fdir = fanSt ? fanSt.dir : footN ? 'up' : null, fvert = fdir === 'up' || fdir === 'down', fspan = fvert ? PW : PH, fext = fvert ? PH : PW;
  const fxy = (k, d) => ({ x: fdir === 'left' ? d : fdir === 'right' ? PW - 1 - d : k, y: fdir === 'up' ? d : fdir === 'down' ? PH - 1 - d : k });
  const edDepth = fanSt ? (fdir === 'up' ? fanSt.entry.y : fdir === 'down' ? PH - 1 - fanSt.entry.y : fdir === 'left' ? fanSt.entry.x : PW - 1 - fanSt.entry.x) : 0;
  // the stair's screen (450 x 532, the camera centred on the entry and clamped to the place), as the columns (rows, for a west or east stair) across the stair it shows
  const scrX0 = fanSt ? Math.max(0, Math.min(PW * 48 - 450, fanSt.entry.x * 48 + 24 - 225)) : 0, scrY0 = fanSt ? Math.max(0, Math.min(PH * 48 - 532, fanSt.entry.y * 48 + 24 - 266)) : 0;
  const onScr = (x, y) => { const sx = x * 48 + 24 - scrX0, sy = y * 48 + 24 - scrY0; return sx >= 0 && sx < 450 && sy >= 0 && sy < 532; };
  const acrossOn = k => fvert ? onScr(k, fanSt.entry.y) : onScr(fanSt.entry.x, k);
  let fanN = 0, footN2 = 0, onCount = 0; const rowCnt = new Map();
  // A fan stone's column: in the walk-in (the first 3 rows below the stair) the fan keeps clear of the stair's columns; past it, the left half reaches from s - w to s and the right half from s + 1 to s + 1 + w, the stair's own columns included (w is the fan's width at that row).
  const fanCol = (side, dd) => { const w = 1 + dd - edDepth; return dd >= edDepth + 3 ? (side ? fanSt.s + 1 + R.int(w + 1) : fanSt.s - R.int(w + 1)) : (side ? fanSt.s + 2 + R.int(w) : fanSt.s - 1 - R.int(w)); };
  const fanOn = [];   // the fan stones placed on the screen, last last: the backstop lifts the last one when the screen is full
  const depthOf = (x, y) => fdir === 'up' ? y : fdir === 'down' ? PH - 1 - y : fdir === 'left' ? x : PW - 1 - x; const footSide = [0, 0];
  // the foot-row stones of a stair place alternate sides of the stair's columns too, each at a random column of its side (a side with fewer than 3 columns of room is skipped), so neither side of the screen is bare
  const footLo = fanSt ? 2 : 0, footHi = fanSt ? fspan - 3 : 0, roomL = fanSt ? fanSt.s - footLo : 0, roomR = fanSt ? footHi - (fanSt.s + 2) + 1 : 0;
  // No stone of a Fells rock place makes a straight run of 3 or more on one row or one column, inside any group (a run reads laid even with a stone hanging off its end): such a stone takes its next roll, and is dropped after 4. Carved-path tiles count as clear and overhang tiles are left out.
  const ovTiles = new Set(); for (const f of feats) if (f.kind === 'o') for (let dx = 0; dx < 3; dx++) for (let dy = 0; dy < 2; dy++) ovTiles.add(I(f.x + dx, f.y + dy));
  const lineBad = (x, y) => { const i0 = I(x, y); if (tiles[i0] === T.ROCK) return false;
    if (pathCells.has(i0)) return true;   // a stone on the path is carved away: roll again
    const rock = (u, v) => inb(u, v) && tiles[I(u, v)] === T.ROCK && !ovTiles.has(I(u, v)) && !pathCells.has(I(u, v));
    let h = 1, w = 1; for (let u = x - 1; rock(u, y); u--) h++; for (let u = x + 1; rock(u, y); u++) h++; for (let v = y - 1; rock(x, v); v--) w++; for (let v = y + 1; rock(x, v); v++) w++;
    return h >= 3 || w >= 3; };
  for (let k = 0; k < rockN; k++) {
    const footRow = footN || fanSt ? k % 2 : 0, fan = fanSt && !footRow;
    let kk, dd, s = 0;
    if (fanSt) {
      let side;
      if (fan) { side = fanN++ % 2 ? 1 : 0; }
      else { side = footN2++ % 2 ? (roomR < 3 ? 0 : 1) : (roomL >= 3 ? 0 : 1); }
      if (!fan) footSide[side]++;
      for (let tr = 0; tr < 4; tr++) {
        if (fan) { dd = Math.min(edDepth + Math.min(R.int(fext - 4), R.int(fext - 4), R.int(fext - 4)), fext - 3); kk = fanCol(side, dd); }
        else { const lo = side ? fanSt.s + 2 : footLo, len = side ? roomR : roomL, vis = [];   // the first 3 foot-row stones of a side fall in its columns on the screen
          if (footSide[side] <= 3) for (let c = lo; c < lo + len; c++) if (acrossOn(c)) vis.push(c);
          kk = footSide[side] <= 3 && vis.length ? vis[R.int(vis.length)] : lo + R.int(len); dd = 2 + R.int(3); }
        const { x, y } = fxy(kk, dd);
        if (!walk(x, y)) break;
        if (lineBad(x, y)) continue;
        if (onScr(x, y) && tiles[I(x, y)] !== T.ROCK) { if (onCount >= 20) break; if ((rowCnt.get(fvert ? y : x) || 0) >= 4) continue; onCount++; rowCnt.set(fvert ? y : x, (rowCnt.get(fvert ? y : x) || 0) + 1); }   // the 21st stone on the stair's screen is skipped, and a 5th in a row (a column, for a west or east stair) rolls again
        if (fan && onScr(x, y) && tiles[I(x, y)] !== T.ROCK) fanOn.push({ x, y, prev: tiles[I(x, y)] });
        setT(x, y, T.ROCK); break;
      }
      continue;
    }
    else if (fellsRock) {   // a plain Fells rock place: 55% single tiles and 45% small heaps (a tile and 1 to 3 of its 8 neighbours), no tile making a straight run of 3 and none completing a full 2 x 2
      const heap = R.int(100) >= 55, fullAt = (X, Y) => { const rk = (u, v) => (tiles[I(u, v)] === T.ROCK && !ovTiles.has(I(u, v))) || (u === X && v === Y);
        for (const [ax, ay] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) if (rk(X + ax, Y + ay) && rk(X + ax + 1, Y + ay) && rk(X + ax, Y + ay + 1) && rk(X + ax + 1, Y + ay + 1)) return true; return false; };
      let sx = -1, sy = -1;
      for (let tr = 0; tr < 4; tr++) {
        kk = 2 + R.int(fdir ? fspan - 4 : PW - 4); dd = footRow ? 2 + R.int(3) : 2 + R.int(fdir ? fext - 4 : PH - 4);
        const { x, y } = fdir ? fxy(kk, dd) : { x: kk, y: dd };
        if (!walk(x, y)) break;
        if (tiles[I(x, y)] === T.ROCK || lineBad(x, y) || fullAt(x, y)) continue;
        setT(x, y, T.ROCK); sx = x; sy = y; break;
      }
      if (heap && sx >= 0) { const nb = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]], take = 1 + R.int(3);
        for (let j = 0, got = 0; j < nb.length && got < take; j++) { const m = j + R.int(nb.length - j), t = nb[m]; nb[m] = nb[j]; nb[j] = t;
          const X = sx + t[0], Y = sy + t[1]; if (!walk(X, Y) || tiles[I(X, Y)] === T.ROCK || lineBad(X, Y) || fullAt(X, Y)) continue; setT(X, Y, T.ROCK); got++; } }
      continue; }
    else { kk = 2 + R.int(fdir ? fspan - 4 : PW - 4); dd = footRow ? 2 + R.int(3) : 2 + R.int(fdir ? fext - 4 : PH - 4); s = R.int(100) < 45 && !footRow ? 1 : 0; }   // a foot-row stone is a single tile
    const { x, y } = fdir ? fxy(kk, dd) : { x: kk, y: dd };
    for (let dy = -s; dy <= s; dy++) for (let dx = -s; dx <= s; dx++) if (walk(x + dx, y + dy) && (s === 0 || R.int(100) < 80)) setT(x + dx, y + dy, T.ROCK); }
  // A stair screen that ends with fewer than 10 stones gets fan stones on the screen until it holds 10, each under the same line rule.
  for (let tr = 0; fanSt && onCount < 10 && tr < 120; tr++) {
    const side = fanN++ % 2 ? 1 : 0, dd = Math.min(edDepth + Math.min(R.int(fext - 4), R.int(fext - 4), R.int(fext - 4)), fext - 3), kk = fanCol(side, dd), { x, y } = fxy(kk, dd);
    if (!inb(x, y) || !onScr(x, y) || !walk(x, y) || tiles[I(x, y)] === T.ROCK || (rowCnt.get(fvert ? y : x) || 0) >= 4 || lineBad(x, y)) continue;
    setT(x, y, T.ROCK); onCount++; rowCnt.set(fvert ? y : x, (rowCnt.get(fvert ? y : x) || 0) + 1);
  }
  // The backstop: the 4 columns s - 1 to s + 2 hold a stone 5 or more rows out on the screen; if not, one more fan stone goes there (the last fan stone on a full screen is lifted first).
  if (fanSt) {
    const inBand = (x, y) => { const k = fvert ? x : y; return k >= fanSt.s - 1 && k <= fanSt.s + 2; };
    let has = false; for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) if (tiles[I(x, y)] === T.ROCK && !ovTiles.has(I(x, y)) && onScr(x, y) && depthOf(x, y) >= 5 && inBand(x, y)) has = true;
    if (!has) {
      if (onCount >= 20 && fanOn.length) { const f = fanOn.pop(); tiles[I(f.x, f.y)] = f.prev; onCount--; rowCnt.set(fvert ? f.y : f.x, rowCnt.get(fvert ? f.y : f.x) - 1); }
      for (let tr = 0; tr < 120; tr++) {
        const kk = fanSt.s - 1 + R.int(4), dd = 5 + R.int(fext - 8), { x, y } = fxy(kk, dd);
        if (!inb(x, y) || !onScr(x, y) || !walk(x, y) || tiles[I(x, y)] === T.ROCK || (rowCnt.get(fvert ? y : x) || 0) >= 4 || lineBad(x, y)) continue;
        setT(x, y, T.ROCK); onCount++; rowCnt.set(fvert ? y : x, (rowCnt.get(fvert ? y : x) || 0) + 1); break;
      }
    }
  }
  const treeN = land === L.WOOD ? 11 + R.int(5) : land === L.MEADOW ? 1 + R.int(2) : R.int(2);
  for (let k = 0, tries = 0; k < treeN && tries < 200; tries++) {
    const x = 2 + R.int(PW - 4), y = 2 + R.int(PH - 4); let okT = true;
    for (let dy = -1; dy <= 1 && okT; dy++) for (let dx = -1; dx <= 1; dx++) if (!walk(x + dx, y + dy)) { okT = false; break; }
    for (let dy = -2; dy <= 2 && okT; dy++) for (let dx = -2; dx <= 2; dx++) if (inb(x + dx, y + dy) && tiles[I(x + dx, y + dy)] === T.TRUNK) { okT = false; break; }
    if (okT) { setT(x, y, T.TRUNK); k++; }
  }
  // 7. The burrow, on the bottom row of the gate's south-facing face.
  const spawnPt = { x: 14, y: PH - 3 };
  const carve2 = (x0, y0, x1, y1) => {
    const fix = (x, y) => { if (!inb(x, y) || terr[I(x, y)]) return; const t = tiles[I(x, y)]; if (t === T.WATER) setT(x, y, T.STEP); else if (T_BLOCK[t]) setT(x, y, base === T.DARK ? T.DARK : T.SAND); occ[I(x, y)] = 1; };
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) fix(x0, y);
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) fix(x, y1);
  };
  if (cell === G.gate) {
    const gx = 11 + R.int(6);
    for (let dx = -1; dx <= 1; dx++) { setT(gx + dx, 2, T.SAND); occ[I(gx + dx, 2)] = 1; }
    carve2(gx, 2, spawnPt.x, spawnPt.y);
    feats.push({ id: 'g', kind: 'g', x: gx, y: 1 });
  }
  // 8. The swimmer island and the dry strip (which never opens the terrain layer).
  if (cell === G.swim) {
    const m = G.swimDir, ix = m === 'left' ? 2 : m === 'right' ? PW - 3 : 13, iy = m === 'up' ? 2 : m === 'down' ? PH - 3 : 15;
    feats.push({ id: 'i', kind: 'i', x: ix, y: iy });
    for (let k = 0; k < (m === 'up' || m === 'down' ? PW : PH); k++) {
      for (let d = 10; d <= 12; d++) { const x = m === 'left' ? d : m === 'right' ? PW - 1 - d : k, y = m === 'up' ? d : m === 'down' ? PH - 1 - d : k;
        if (inb(x, y) && !terr[I(x, y)] && T_BLOCK[tiles[I(x, y)]] && tiles[I(x, y)] !== T.DEEP) setT(x, y, base === T.DARK ? T.DARK : T.SAND); }
    }
  }
  // 9. A path for each stair: straight inward to depth 3, then horizontal and vertical to the spawn point.
  for (const st of stairs) {
    const k = st.s, p = st.dir === 'up' ? { x: k, y: 3 } : st.dir === 'down' ? { x: k, y: PH - 4 } : st.dir === 'left' ? { x: 3, y: k } : { x: PW - 4, y: k };
    carve2(st.entry.x, st.entry.y, p.x, p.y);
    carve2(p.x, p.y, spawnPt.x, p.y);
    carve2(spawnPt.x, p.y, spawnPt.x, spawnPt.y);
  }
  // 10. Features.
  const spot = (minSep) => { for (let t = 0; t < 90; t++) {
      const x = 2 + R.int(PW - 4), y = 2 + R.int(PH - 4), i = I(x, y);
      if (T_BLOCK[tiles[i]] || tiles[i] === T.STEP || tiles[i] === T.STAIR || tiles[i] === T.APRON || occ[i] || !free(i)) continue;
      if (Math.abs(x - spawnPt.x) + Math.abs(y - spawnPt.y) < 4) continue;
      if (feats.some(f => f.kind !== 'o' && Math.abs(f.x - x) + Math.abs(f.y - y) < minSep)) continue;
      occ[i] = 1; return { x, y }; } return null; };
  const mix = FEAT_MIX[land] || FEAT_MIX[L.MEADOW];
  const n = ([a, b]) => a + R.int(b - a + 1);
  const addF = (kind, count, init) => { for (let k = 0; k < count; k++) { const p = spot(3); if (p) feats.push(Object.assign({ id: kind + k, kind, x: p.x, y: p.y }, init ? init() : {})); } };
  addF('b', n(mix.b));
  addF('u', n(mix.u), () => ({ full: R.int(100) < 75 }));
  addF('k', n(mix.k), () => ({ ch: R.int(100) < 10 ? 2 : 0 }));
  addF('s', n(mix.s), () => ({ under: R.int(100) < 22 ? 'pod' : null }));
  addF('n', n(mix.n) + (cell === G.gate ? 1 : 0));
  if (G.beacons.set.has(cell)) addF('j', 1);
  if (G.depots.set.has(cell)) addF('h', 1);
  if (cell === G.deep) { const p = { x: 14 + R.int(5) - 2, y: 12 + R.int(4) };
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = p.x + dx, Y = p.y + dy; if (T_BLOCK[tiles[I(X, Y)]]) setT(X, Y, T.SAND); }
    carve2(p.x, p.y + 1, spawnPt.x, spawnPt.y);
    for (let i = feats.length - 1; i >= 0; i--) if (cheb(feats[i], p) <= 1 && feats[i].kind !== 'o') feats.splice(i, 1);
    feats.push({ id: 'd', kind: 'd', x: p.x, y: p.y }); }
  const lay = { key: String(cell), cell, cave: false, land, base, tiles, shelter, feats, terr, tmask, stairs };
  if (cross.length) lay.cross = cross;
  return finishLayout2(lay, spawnPt);
}

function genCave2(seed, cell) {
  const R = makeRng(hash(seed, 'cave', cell)), ns = hash(seed, 'cn', cell);
  const tiles = new Uint8Array(PW * PH).fill(T.CWALL), shelter = new Uint8Array(PW * PH).fill(1), feats = [], occ = new Uint8Array(PW * PH);
  const I = (x, y) => y * PW + x, setT = (x, y, t) => { if (x >= 0 && y >= 0 && x < PW && y < PH) tiles[I(x, y)] = t; };
  for (let y = 1; y < PH - 1; y++) for (let x = 1; x < PW - 1; x++) {
    const X = 2 * x - 27, Y = 2 * y - 30;
    const v = ((X * X * 4096 / 576) | 0) + ((Y * Y * 4096 / 729) | 0) + ((noiseQ(ns, x, y, 4) / 9) | 0) - 1820;
    if (v < 3686) setT(x, y, T.CFLOOR);
  }
  for (let k = 0; k < 4; k++) { const px = 5 + R.int(18), py = 5 + R.int(15); for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) if (R.int(100) < 85) setT(px + dx, py + dy, T.CWALL); }
  for (let y = 21; y <= 28; y++) for (let x = 12; x <= 16; x++) setT(x, y, T.CFLOOR);
  for (let y = 6; y <= 21; y++) setT(14, y, T.CFLOOR);
  const spawnPt = { x: 14, y: 27 };
  feats.push({ id: 'x', kind: 'x', x: 14, y: 28 }); occ[I(14, 28)] = 1;
  for (let y = 25; y <= 27; y++) for (let x = 13; x <= 15; x++) occ[I(x, y)] = 1;
  const spot = (pred) => { for (let t = 0; t < 120; t++) { const x = 2 + R.int(PW - 4), y = 2 + R.int(PH - 4), i = I(x, y);
      if (tiles[i] !== T.CFLOOR || occ[i] || (pred && !pred(x, y))) continue;
      if (feats.some(f => Math.abs(f.x - x) + Math.abs(f.y - y) < 3)) continue; occ[i] = 1; return { x, y }; } return null; };
  for (let k = 0; k < 3; k++) { const p = spot((x, y) => y >= 13 && y <= 21); if (p) feats.push({ id: 'e' + k, kind: 'e', x: p.x, y: p.y }); }
  for (let k = 0; k < 7; k++) { const p = spot(); if (p) { feats.push({ id: 'm' + k, kind: 'm', x: p.x, y: p.y }); occ[I(p.x, p.y)] = 0; } }
  [2, 2, 0].forEach((ch, k) => { const p = spot(); if (p) feats.push({ id: 'k' + k, kind: 'k', x: p.x, y: p.y, ch }); });
  for (let k = 0; k < 2; k++) { const p = spot(); if (p) feats.push({ id: 'u' + k, kind: 'u', x: p.x, y: p.y, full: true }); }
  { const p = spot(); if (p) feats.push({ id: 'n0', kind: 'n', x: p.x, y: p.y }); }
  { const p = spot(); if (p) feats.push({ id: 's0', kind: 's', x: p.x, y: p.y, under: 'pod' }); }
  const lay = { key: 'c' + cell, cell, cave: true, land: L.ROCK, base: T.CFLOOR, tiles, shelter, feats };
  finishLayout2(lay, spawnPt);
  for (let i = 0; i < PW * PH; i++) if (tiles[i] === T.CFLOOR && !lay.reach[i] && !lay.feats.some(f => f.y * PW + f.x === i)) tiles[i] = T.CWALL;
  return lay;
}

// ---- life: the creatures of a region ----
// The roster, in species-id order (an id is a slot: new species are appended, never inserted). `hab` is the lands a species lives on;
// `nest` marks the species that holds the glow cells and the cave under the cliff. The page's SPECIES rows take their `hab` from here.
export const ROSTER = [
  { name: 'Loika', hab: [L.MEADOW, L.POND] },
  { name: 'Tuikis', hab: [L.WOOD, L.ROCK], nest: true },
  { name: 'Untuva', hab: [L.WOOD, L.MEADOW, L.POND] },
];
export const groundName = (land, cave) => cave ? 'cave' : ['meadow', 'pond', 'rock', 'wood', 'pond', 'rock'][land];


// Generator 3 (integer only): every species has its own seed stream, so a species added to the roster never moves another's herds, its
// ids or its pods. Each species draws its herds over its own habitat; then the floor tops it up to at least HERD.FLOOR herds of
// HERD.SIZE or more on the reachable component, placed by construction, never rerolled: herd k comes from hash(seed, 'herd', species, k).
export const HERD = { SIZE: 3, FLOOR: 2 };   // a herd is 3 or more in one cell (the sweep's tracks threshold)

export const BIOME_GROUND = {
  mixed: null,
  woods: { name: 'woods', river: { axis: 'pick', lo: 2, hi: 13, turnP: 60, iy: [3, 16], n: 1, ford: 1 }, mP1: 16, mP2: 8, wood: 200, rock: 36, fords: 0, lakes: 0, lakeTwo: 0, pondP: 50, ring8: false, hP1: 8, hP2: 4, rampQ: 16384, lv: [15, 45, 40], zoneMin: 4 },
  fells: { name: 'fells', river: { axis: 'ns', lo: 5, hi: 10, turnP: 15, iy: [3, 16], n: 1, ford: 2, lake: 0 }, valley: true, rockHigh: true, woodLow: 6, extraStairs: 110, wood: 66, rock: 128, fords: 0, lakes: 5, lakeTwo: 80, pondP: 0, ring8: false, hP1: 8, hP2: 4, rampQ: 24576, lv: [20, 35, 45], zoneMin: 4 },
  marsh: { name: 'marsh', river: { axis: 'ns', lo: 2, hi: 13, turnP: 40, iy: [3, 16], n: 2, span: 11, ford: 2, lake: 0 }, pools: 6, poolMin: 3, poolMax: 6, wood: 78, rock: 44, fords: 2, lakes: 0, lakeTwo: 0, pondP: 50, ring8: true, hP1: 8, hP2: 4, rampQ: 16384, lv: [0, 10, 90], zoneMin: 4 },
  downs: { name: 'downs', river: { axis: 'ns', lo: 4, hi: 11, turnP: 30, iy: [3, 16], n: 1, ford: 2 }, mP1: 8, mP2: 4, wood: 36, rock: 20, fords: 0, lakes: 1, lakeTwo: 0, pondP: 25, ring8: false, hP1: 16, hP2: 8, rampQ: 8192, lv: [30, 40, 30], zoneMin: 4, extraStairs: 80 },
  thickets: { name: 'thickets', river: { axis: 'pick', lo: 3, hi: 12, turnP: 50, iy: [3, 16], n: 1, ford: 1 }, mP1: 1, mP2: 1, wood: 137, rock: 24, fords: 0, lakes: 0, lakeTwo: 0, pondP: 35, ring8: false, hP1: 8, hP2: 4, rampQ: 16384, lv: [15, 45, 40], zoneMin: 4 },
  tallwood: { name: 'tallwood', river: { axis: 'pick', lo: 2, hi: 13, turnP: 40, iy: [3, 16], n: 1, ford: 1 }, mP1: 24, mP2: 12, wood: 180, rock: 30, fords: 0, lakes: 1, lakeTwo: 0, pondP: 40, ring8: false, hP1: 8, hP2: 4, rampQ: 16384, lv: [15, 45, 40], zoneMin: 4 },
  tarns: { name: 'tarns', river: { axis: 'ns', lo: 5, hi: 10, turnP: 15, iy: [3, 16], n: 1, ford: 2, lake: 0 }, rockHigh: true, lakeSep: true, woodLow: 4, extraStairs: 60, wood: 30, rock: 170, fords: 0, lakes: 9, lakeTwo: 70, pondP: 30, ring8: false, hP1: 8, hP2: 4, rampQ: 12288, lv: [10, 30, 60], zoneMin: 4 },
  meres: { name: 'meres', river: { axis: 'ns', lo: 2, hi: 13, turnP: 30, iy: [3, 16], n: 1, ford: 2, lake: 0 }, pools: 3, poolMin: 8, poolMax: 12, wood: 50, rock: 16, fords: 1, lakes: 0, lakeTwo: 0, pondP: 70, ring8: true, hP1: 8, hP2: 4, rampQ: 16384, lv: [0, 10, 90], zoneMin: 4 },
};
export const WALK_MIN = 260;   // a biome world holds at least this many walkable cells on its reachable component

// Where in a region each family stands (the tile's ground): one row a family of the language registry.
export const FAMILY_GROUND = {
  trotter: [L.MEADOW, L.WOOD], 'shoulder-heavy': [L.ROCK], hopper: [L.ROCK, L.WOOD], digger: [L.MEADOW], loaf: [L.MEADOW, L.POND], bridge: [L.WOOD, L.MEADOW],
  sitter: [L.POND], waddler: [L.MEADOW, L.WOOD], roundling: [L.MEADOW], mound: [L.MEADOW, L.ROCK], swimmer: [L.POND], climber: [L.WOOD], flutterer: [L.WOOD],
  'four-wing': [L.MEADOW], rambler: [L.WOOD], 'two-part crawler': [L.WOOD], floater: [L.ROCK], 'shell-carrier': [L.MEADOW], slider: [L.POND], 'six-arm': [L.ROCK, L.POND],
};
// kinds: [{ id: 'S08', sp (the kind's place in the game's species list), hab: [land…], nest?: true (the glow cells and the cave under the cliff), weight?: 1 (multiplies the herd odds) }]
export function genLife5(G, seed, kinds) {
  const N = MW * MH, pct = (...a) => hash(seed, ...a) % 100, cr = [];
  for (const k of kinds) {
    const { id, sp } = k, w = k.weight ?? 1, n = new Array(N).fill(0);
    const walk = c => passableIn(G, c) && G.land[c] !== L.WATER;
    // a kind whose ground has no walkable cell on the reachable part takes every walkable cell that is not water: it always has somewhere to live
    const onGround = c => walk(c) && k.hab.includes(G.land[c]), has = (() => { for (let c = 0; c < N; c++) if (G.comp[c] === 1 && onGround(c)) return true; return false; })();
    const live = has ? onGround : walk;
    for (let c = 0; c < N; c++) {
      if (!live(c)) continue;
      if (G.spawns.includes(c)) { if (pct('spawn5', id, c) < 70) n[c] = 4 + pct('pn5', id, c) % 3; continue; }
      const q = pct('pop5', id, c);
      if (q < 15 * w) n[c] = 4 + pct('pn5', id, c) % 5; else if (q < 35 * w) n[c] = 1 + pct('pm5', id, c) % 2;
    }
    if (k.nest) { for (const c of G.glow) n[c] = Math.max(n[c], 3); if (G.gate >= 0) n[G.gate] += 2; }
    const herd = c => G.comp[c] === 1 && n[c] >= HERD.SIZE;
    let have = 0; const open = [];
    for (let c = 0; c < N; c++) { if (herd(c)) have++; else if (live(c) && G.comp[c] === 1) open.push(c); }
    for (let j = 0; have < HERD.FLOOR && open.length; j++, have++) {
      const R = makeRng(hash(seed, 'herd5', id, j)), c = open.splice(R.int(open.length), 1)[0];
      n[c] = Math.max(n[c], HERD.SIZE + R.int(3));
    }
    let i = 0; const mine = (c, cv) => cr.push({ id: 0, sp, c, cv, b: pct('bold5', id, i++) / 100, s: 0 });
    for (let c = 0; c < N; c++) for (let j = 0; j < n[c]; j++) mine(c, 0);
    if (k.nest && G.gate >= 0) for (let j = 0; j < 4; j++) mine(G.gate, 1);   // the nest under the cliff
  }
  cr.forEach((x, i) => { x.id = i + 1; });
  return { cr };
}

// ---- tree kinds (generator 4 and later) ----
// Every trunk in a place has a kind, drawn from its region kind's list by the hash of the seed, the place and the tile, so it never changes.
//   Meadows ('mixed'): round-crown, one trunk in three a fruit tree; a wood place in a Meadows region draws from the Woods' list.
//   Woods and Tallwood: broadleaf, one trunk in six a hollow trunk. Hills: round-crown. The Shade (a place in G.shade): its column.
//   Cliffs, Marsh, Thickets, Highpools and Lakes have no kind yet: their trunks stay the built tree. Generators 1 to 3 stay as they were.
// A fruit tree carries a bush's shake ('b' feature) and a hollow trunk carries a hole ('n' feature), on the trunk's own tile; the tile and every
// other feature of the place are untouched, so a place a save has walked keeps all it had. Called on a finished layout.
export function treeKindAt(G, seed, lay, i) {
  if (!G || (G.gen || 1) < 4 || lay.cave) return null;
  const biome = G.biome || 'mixed', h = hash(seed, 'tree', lay.key, i) % 6;
  if (G.shade && G.shade[lay.cell]) return 'shade';
  if (biome === 'woods' || biome === 'tallwood' || (biome === 'mixed' && lay.land === L.WOOD)) return h === 0 ? 'hollow' : 'broad';
  if (biome === 'mixed') return h < 2 ? 'fruit' : 'round';
  if (biome === 'downs') return 'round';
  return null;
}
export function placeTrees(G, seed, lay) {
  if (lay.trees) return lay;
  lay.trees = {};
  for (let i = 0; i < PW * PH; i++) {
    if (lay.tiles[i] !== T.TRUNK) continue;
    const kind = treeKindAt(G, seed, lay, i); if (!kind) continue;
    const x = i % PW, y = (i / PW) | 0, t = { kind, seed: 1 + hash(seed, 'trs', lay.key, i) % 3 };
    const fk = kind === 'fruit' ? 'b' : kind === 'hollow' ? 'n' : null;
    if (fk && Object.values(DIRS).some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < PW && Y < PH && lay.reach[Y * PW + X]; })) {
      const f = { id: 't' + fk + i, kind: fk, x, y, tree: kind }; lay.feats.push(f); t.fid = f.id;
    }
    lay.trees[i] = t;
  }
  return lay;
}
