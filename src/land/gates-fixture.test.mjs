// The shared fixture of the tests of the gates, the causeways and the gaps: a context of one plain region (every cell meadow, every
// edge open, no trail) at the atlas slot (2, 2), so the window of the cell (40, 50) lies inside it and far from the coast; and windows of
// terrain made by hand.
import { NR, RW, ATLAS, MW, MH } from './realm-k.mjs';
import { NC, NE } from './region-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { land_region_new } from './region-rec.mjs';
import { land_work_make } from './passes-work.mjs';
import { TV_GRASS, TV_THICKET } from './terrain-k.mjs';
import { simplex_field } from './simplex.mjs';
import { NOISE_SCRUB, NOISE_FLOOR, NOISE_DRY } from './ctx-k.mjs';
import { WIN_X, WIN_Y, HX, HY } from './gates-k.mjs';
import { land_gates_new, land_gates_window } from './gates.mjs';

export const X = 40;
export const Y = 50;
export const SEED = 1;
export const W = WIN_X * CW;
export const H = WIN_Y * CH;
export const GX0 = (X - HX) * CW;
export const GY0 = (Y - HY) * CH;
export const FACE_ROWS = 3;

// A context of the plain region; `trail` is a list of world cells a trail runs through, or null.
export function plain_ctx(trail = null) {
  const G = land_region_new();
  G.ax = 2;
  G.ay = 2;
  G.edge.fill(0);
  const regions = new Array(ATLAS * ATLAS).fill(null);
  regions[2 * ATLAS + 2] = G;
  const C = {
    seed: SEED, W: { regions }, wideC: new Uint8Array(NR), landC: new Uint8Array(NR),
    tr_by_start: new Int32Array(NR + 1), tr_by_t: new Int32Array(4), tr_by_k: new Int32Array(4), tr_start: new Int32Array(1),
    tr_count: new Int32Array(1), tr_cells: new Int32Array(8),
  };
  if (trail !== null) trail_set(C, trail);
  return C;
}

// One trail through the cells in the list, in the order given.
function trail_set(C, cells) {
  C.tr_count[0] = cells.length;
  cells.forEach((c, k) => {
    C.tr_cells[k] = c;
  });
  const at = new Int32Array(NR + 1);
  cells.forEach((c, k) => {
    at[c + 1] = 1;
    C.tr_by_t[k] = 0;
    C.tr_by_k[k] = k;
  });
  for (let c = 0; c < NR; c++) at[c + 1] += at[c];
  C.tr_by_start.set(at);
}

export function cell_id(cx, cy) {
  return cy * RW + cx;
}

export function region_cell(cx, cy) {
  return (cy % MH) * MW + (cx % MW);
}

export function gates_kit() {
  const w = land_work_make(W, H);
  return { K: land_gates_new(w, FACE_ROWS), w };
}

// A window all of one terrain.
export function window_of(v = TV_GRASS) {
  return new Uint8Array(W * H).fill(v);
}

// The window index of a world tile.
export function at(gx, gy) {
  return (gy - GY0) * W + (gx - GX0);
}

export function fill_rect(t, gx0, gy0, gx1, gy1, v) {
  for (let gy = gy0; gy < gy1; gy++) {
    for (let gx = gx0; gx < gx1; gx++) t[at(gx, gy)] = v;
  }
}

// ---- the small windows of the gaps' tests: 60 x 60 tiles at the world tile (960, 1400), the corner of a cell ----
export const GW = 60;
export const GH = 60;
export const GGX0 = 40 * CW;
export const GGY0 = 50 * CH;
export const NO_WAYUPS = { n: 0, x: new Int32Array(0), y: new Int32Array(0), w: new Int32Array(0), h: new Int32Array(0) };

// A context with the three noise fields the gaps read, a record for windows of GW x GH, and its scratch.
export function gap_kit() {
  const C = {
    nS: simplex_field(SEED, NOISE_SCRUB.tag, NOISE_SCRUB.freq, 0, NOISE_SCRUB.octaves),
    nE: simplex_field(SEED, NOISE_FLOOR.tag, NOISE_FLOOR.freq, 0, NOISE_FLOOR.octaves),
    nD: simplex_field(SEED, NOISE_DRY.tag, NOISE_DRY.freq, 0, NOISE_DRY.octaves),
  };
  const w = land_work_make(GW, GH);
  const K = land_gates_new(w, FACE_ROWS);
  land_gates_window(K, new Uint8Array(GW * GH), GGX0, GGY0, null);
  return { C, K, w };
}

// A window of grass with a pocket of 6 x 6 grass at (20, 20), inside a square of thicket `ring` tiles thick.
export function pocket_window(ring) {
  const t = new Uint8Array(GW * GH).fill(TV_GRASS);
  for (let y = 20 - ring; y < 26 + ring; y++) {
    for (let x = 20 - ring; x < 26 + ring; x++) t[y * GW + x] = TV_THICKET;
  }
  for (let y = 20; y < 26; y++) {
    for (let x = 20; x < 26; x++) t[y * GW + x] = TV_GRASS;
  }
  return t;
}

// Can the walker go from tile (x0, y0) to tile (x1, y1) of a small window over grass?
export function grass_joined(t, x0, y0, x1, y1) {
  const seen = new Uint8Array(GW * GH);
  const q = [y0 * GW + x0];
  seen[q[0]] = 1;
  for (let h = 0; h < q.length; h++) {
    const x = q[h] % GW;
    const y = (q[h] / GW) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + dx;
      const b = y + dy;
      if (a < 0 || b < 0 || a >= GW || b >= GH || seen[b * GW + a] || t[b * GW + a] !== TV_GRASS) continue;
      seen[b * GW + a] = 1;
      q.push(b * GW + a);
    }
  }
  return seen[y1 * GW + x1] === 1;
}

export { NC, NE, CW, CH };
