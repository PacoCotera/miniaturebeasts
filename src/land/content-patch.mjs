// The heart's ground patch (reference gen7/places.mjs:306-347 patchOf): the footprint of the stamp with a natural outline.
// The patch lies on the heart's own level: on low grass for a heart on low ground, on the grass top for a heart on raised land (a raised
// top
// is the same ground, higher; its patch is the kind `<kind>-top`). It keeps the stamp's slab, slots and stone and the tile round each, and
// takes or leaves the tiles at the footprint's edge by a smooth noise of the place (a lattice of hashes 3 tiles apart, blended), so
// corners are cut and the edge wanders one or two tiles in or out; never on the spine or within 3 tiles of the frame's edge; one tile off
// every cliff tile (low) or off the lip, face and flank (raised). The noise's bias is the one of a short list that brings the patch's area
// nearest 70% of the footprint (55-85% is the aim); then no straight edge is left longer than 4 tiles (a tile of a longer run is cut, the
// middle one first).
//   land_patch(P, i, seed, K)   the patch of the plan P's spot i into the work K (content_work_new): K.raised (1 when the heart is on
//   raised
//                               land) and K.n tiles at K.tx, K.ty, in the order of the candidates (the footprint's row by row)
// The share, the noise and the bias are doubles, as the reference has them.
import { PW, PH, PN, SPOT_CELLS } from './plan-k.mjs';
import { patch_lattice } from './plan-hash.mjs';
import { PATCH_LATTICE, PATCH_RUN, PATCH_AMP, PATCH_TILES, CUT_CAP, CH_SLAB, CH_POD, CH_LANDMARK } from './content-k.mjs';

const BIASES = Float64Array.of(1, 0.5, 1.5, 0, 2, -0.5, 2.5, -1, 3, -1.5);
const AREA_AIM = 0.7;
const AREA_NEAR = 0.05;
const AREA_EPS = 1e-9;
const PASSES = 12;
const CUT_ORDER = Int8Array.of(0, -1, 1, -2, 2);
const EDGES_DX = Int8Array.of(0, 0, -1, 1);
const EDGES_DY = Int8Array.of(-1, 1, 0, 0);

// ---- the noise ----

function smooth(t) {
  return t * t * (3 - 2 * t);
}

function lattice(W, a, b) {
  return patch_lattice(W.seed, W.X, W.Y, W.id, a, b);
}

function noise(W, x, y) {
  const a = Math.floor(x / PATCH_LATTICE);
  const b = Math.floor(y / PATCH_LATTICE);
  const fx = x / PATCH_LATTICE - a;
  const fy = y / PATCH_LATTICE - b;
  const top = lattice(W, a, b) * (1 - smooth(fx)) + lattice(W, a + 1, b) * smooth(fx);
  const bot = lattice(W, a, b + 1) * (1 - smooth(fx)) + lattice(W, a + 1, b + 1) * smooth(fx);
  return top * (1 - smooth(fy)) + bot * smooth(fy);
}

// ---- the tiles that may lie ----

// The tiles round the stamp's slab, slots and stone (and the stone's own letter): the patch keeps them whatever the noise says.
function forced_mark(P, K, i) {
  K.forced.fill(0);
  const at = i * SPOT_CELLS;
  for (let k = 0; k < P.nc[i]; k++) {
    const c = P.c_k[at + k];
    if (c !== CH_SLAB && c !== CH_POD && c !== CH_LANDMARK) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) K.forced[(P.c_y[at + k] + dy) * PW + P.c_x[at + k] + dx] = 1;
  }
}

// Does every tile of the 3 x 3 round (x, y) take the test: low ground (no cliff tile), or raised ground that is no solid tile?
function ring_ok(P, x, y, raised) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const k = (y + dy) * PW + x + dx;
      if (raised ? P.cliff[k] !== 1 || P.solid[k] !== 0 : P.cliff[k] !== 0) return false;
    }
  }
  return true;
}

function lies(P, x, y, raised) {
  if (x < 3 || y < 3 || x > PW - 4 || y > PH - 4 || P.spine[y * PW + x] === 1) return false;
  const k = y * PW + x;
  return (raised ? P.top_grass[k] === 1 : P.grass[k] === 1) && ring_ok(P, x, y, raised);
}

// The candidate tiles of the footprint and two tiles round it, with the noise's value, into K.
function cands_make(P, K, i, raised) {
  K.nc = 0;
  for (let y = P.y[i] - 2; y < P.y[i] + P.h[i] + 2; y++) {
    for (let x = P.x[i] - 2; x < P.x[i] + P.w[i] + 2; x++) {
      if (!lies(P, x, y, raised)) continue;
      const near = Math.min(x - P.x[i], P.x[i] + P.w[i] - 1 - x, y - P.y[i], P.y[i] + P.h[i] - 1 - y);
      K.cand[K.nc] = y * PW + x;
      K.cv[K.nc] = near + PATCH_AMP * (noise(K, x, y) * 2 - 1);
      K.nc++;
    }
  }
}

// ---- the bias ----

// The patch of a bias into K.mask: the forced tiles and those whose value takes the bias; answers their count.
function mask_make(K, bias) {
  K.mask.fill(0);
  let n = 0;
  for (let c = 0; c < K.nc; c++) {
    if (K.forced[K.cand[c]] === 1 || K.cv[c] >= bias) {
      K.mask[K.cand[c]] = 1;
      n++;
    }
  }
  return n;
}

// The bias of the list that brings the patch's area nearest 70% of the footprint; its patch is left in K.mask.
function bias_pick(K, area) {
  let best = Infinity;
  for (let b = 0; b < BIASES.length; b++) {
    const n = mask_make(K, BIASES[b]);
    const d = Math.abs(n / area - AREA_AIM);
    if (d < best - AREA_EPS) {
      best = d;
      K.best.set(K.mask);
    }
    if (d < AREA_NEAR) break;
  }
  K.mask.set(K.best);
}

// ---- the straight edges ----

function has(K, x, y) {
  const k = y * PW + x;
  return k >= 0 && k < PN && K.mask[k] === 1;
}

// The length of the straight run of patch tiles that starts at (x, y) along (ax, ay) and has no patch tile across it (ex, ey).
function run_len(K, x, y, along, e) {
  let n = 0;
  while (has(K, x + K.ax[along] * n, y + K.ay[along] * n) && !has(K, x + K.ax[along] * n + EDGES_DX[e],
    y + K.ay[along] * n + EDGES_DY[e])) n++;
  return n;
}

// The tile of a run to cut: the middle one, else the next along that is not kept; -1 for none.
function cut_tile(K, x, y, along, n) {
  const m = n >> 1;
  for (let o = 0; o < CUT_ORDER.length; o++) {
    const k = m + CUT_ORDER[o];
    if (k < 0 || k >= n) continue;
    const i = (y + K.ay[along] * k) * PW + x + K.ax[along] * k;
    if (K.forced[i] === 0) return i;
  }
  return -1;
}

// The scan line a (a row for a horizontal edge, a column for a vertical one) at b: the run that starts there, if a tile of it is to be cut,
// is added to K.cut. The reference scans the rows' and the columns' ranges the same way for both orientations; so does this.
// Is (x, y) a patch tile with none across the edge e?
function edge_tile(K, x, y, e) {
  return has(K, x, y) && !has(K, x + EDGES_DX[e], y + EDGES_DY[e]);
}

function scan_tile(P, K, i, e, a, b) {
  const along = EDGES_DX[e] === 0 ? 0 : 1;    // 0 for a horizontal edge: a is the row, b the column; 1 for a vertical one: the other way
  const x = b * (1 - along) + a * along;
  const y = a * (1 - along) + b * along;
  if (!edge_tile(K, x, y, e)) return;
  const start = P.x[i] * (1 - along) + P.y[i] * along - 2;
  if (b > start &&edge_tile(K, x - K.ax[along], y - K.ay[along], e)) return;
  const n = run_len(K, x, y, along, e);
  if (n <= PATCH_RUN) return;
  const t = cut_tile(K, x, y, along, n);
  if (t >= 0 && K.ncut < CUT_CAP) K.cut[K.ncut++] = t;
}

// One pass over the four edge directions: answers how many tiles were cut.
function cut_pass(P, K, i) {
  K.ncut = 0;
  for (let e = 0; e < 4; e++) {
    for (let a = P.y[i] - 2; a < P.y[i] + P.h[i] + 2; a++) {
      for (let b = P.x[i] - 2; b < P.x[i] + P.w[i] + 2; b++) scan_tile(P, K, i, e, a, b);
    }
  }
  for (let c = 0; c < K.ncut; c++) K.mask[K.cut[c]] = 0;
  return K.ncut;
}

export function land_patch(P, i, seed, K) {
  K.seed = seed;
  K.X = P.X;
  K.Y = P.Y;
  K.id = K.words[P.id[i]];
  forced_mark(P, K, i);
  const raised = P.cliff[(P.y[i] + (P.h[i] >> 1)) * PW + P.x[i] + (P.w[i] >> 1)] === 1;
  cands_make(P, K, i, raised);
  bias_pick(K, P.w[i] * P.h[i]);
  for (let pass = 0; pass < PASSES; pass++) if (cut_pass(P, K, i) === 0) break;
  K.n = 0;
  for (let c = 0; c < K.nc && K.n < PATCH_TILES; c++) {
    if (K.mask[K.cand[c]] === 0) continue;
    K.tx[K.n] = K.cand[c] % PW;
    K.ty[K.n] = (K.cand[c] / PW) | 0;
    K.n++;
  }
  K.raised = raised ? 1 : 0;
}
