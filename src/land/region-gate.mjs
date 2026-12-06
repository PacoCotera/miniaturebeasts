// The region's set pieces, the gate, the deep stone and the swimmer's gate (gen7/region.mjs:149-169), each on a stream of its own
// (hash(s0, tag)).
// The gate: a non-stair cliff base in the walkable part (its rock stays off the border cells).
import { L_WATER, L_ROCK } from './realm-level-k.mjs';
import { dice_stream_below } from '../rules/dice.mjs';
import { SIDE_UP, SIDE_RIGHT, SIDE_DOWN, SIDE_LEFT, cell_dist } from './edge.mjs';
import { MW, MH, NC, cell_inner } from './region-k.mjs';
import { is_base } from './region-comp.mjs';
import { rng_set } from './region-hash.mjs';

const wet = (G, c) => G.land[c] === L_WATER;
const in_region = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;

// The cells a gate may stand on, into W.cand; returns how many.
function gate_cands(G) {
  const W = G.w;
  let n = 0;
  for (let c = MW; c < NC; c++) if (G.comp[c] === 1 && is_base(G, c)) W.cand[n++] = c;
  return n;
}

// The rock beside the gate: each of the west, east and south neighbours that is dry and inner, with the odds 60 in 100.
const GATE_DX = Int8Array.of(-1, 1, 0);
const GATE_DY = Int8Array.of(0, 0, 1);

function gate_rocks(G) {
  const gx = G.gate % MW;
  const gy = (G.gate / MW) | 0;
  for (let j = 0; j < 3; j++) {
    const X = gx + GATE_DX[j];
    const Y = gy + GATE_DY[j];
    if (!in_region(X, Y)) continue;
    const c = Y * MW + X;
    if (!wet(G, c) && cell_inner(c) && dice_stream_below(G.w.rng, 100) < 60) G.land[c] = L_ROCK;
  }
}

// A cell the deep stone may take: in the walkable part, five or more from the gate, and rock (the first choice) or dry and inner.
function deep_ok(G, c, rock) {
  if (G.comp[c] === 0 || cell_dist(c, G.gate) < 5) return false;
  return rock ? G.land[c] === L_ROCK : !wet(G, c) && cell_inner(c);
}

function deep_cands(G, rock) {
  let n = 0;
  for (let c = 0; c < NC; c++) if (deep_ok(G, c, rock)) G.w.cand[n++] = c;
  return n;
}

// The deep stone: a rock cell of the walkable part five or more from the gate, else a dry inner one; made rock when inner.
function deep_pick(G) {
  const W = G.w;
  let n = deep_cands(G, true);
  if (n === 0) n = deep_cands(G, false);
  if (n === 0) return;
  G.deep = W.cand[dice_stream_below(W.rng, n)];
  if (cell_inner(G.deep)) G.land[G.deep] = L_ROCK;
}

// The sides the swimmer's gate looks at, in the reference's order: up, down, left, right.
const SWIM_SIDES = Int8Array.of(SIDE_UP, SIDE_DOWN, SIDE_LEFT, SIDE_RIGHT);
const SWIM_DX = Int8Array.of(0, 0, -1, 1);
const SWIM_DY = Int8Array.of(-1, 1, 0, 0);

// The nearest island cell to (x, y) by the largest coordinate step, and by walking steps from p.
function isle_near(G, X, Y, px, py, out) {
  let d = 99;
  let m = 99;
  for (let i = 0; i < G.w.nisl; i++) {
    const c = G.w.isl[i];
    d = Math.min(d, Math.max(Math.abs((c % MW) - X), Math.abs(((c / MW) | 0) - Y)));
    m = Math.min(m, Math.abs((c % MW) - px) + Math.abs(((c / MW) | 0) - py));
  }
  out[0] = d;
  out[1] = m;
}

// The rank of the swimmer's gate on cell c looking at side j (lower is better), or -1 when the side has no water within one of the island.
function swim_key(G, c, j) {
  const px = c % MW;
  const py = (c / MW) | 0;
  const X = px + SWIM_DX[j];
  const Y = py + SWIM_DY[j];
  if (!in_region(X, Y) || !wet(G, Y * MW + X) || G.ford[Y * MW + X] === 1) return -1;
  isle_near(G, X, Y, px, py, G.w.nb);
  if (G.w.nb[0] > 1) return -1;
  return G.w.nb[0] * 100 + G.w.nb[1] * 10 + (SWIM_SIDES[j] === SIDE_LEFT || SWIM_SIDES[j] === SIDE_RIGHT ? 0 : 1);
}

function swim_cell_ok(G, c) {
  return G.comp[c] === 1 && !wet(G, c) && c !== G.gate && c !== G.deep && G.island[c] === 0;
}

// The swimmer's gate: the walkable cell beside water within one of the island of the lowest rank (the first of equal ranks).
function swim_pick(G) {
  const W = G.w;
  W.nisl = 0;
  for (let c = 0; c < NC; c++) if (G.island[c] === 1) W.isl[W.nisl++] = c;
  if (W.nisl === 0) return;
  let best_k = -1;
  for (let c = 0; c < NC; c++) {
    if (!swim_cell_ok(G, c)) continue;
    for (let j = 0; j < 4; j++) {
      const k = swim_key(G, c, j);
      if (k < 0 || (best_k >= 0 && k >= best_k)) continue;
      best_k = k;
      G.swim = c;
      G.swim_dir = SWIM_SIDES[j];
    }
  }
}

// The gate, the deep stone and the swim gate; false when the region has no cliff base for a gate (nothing else is placed).
export function region_gate(G, s0) {
  G.gate = -1;
  G.mouth = -1;
  G.deep = -1;
  G.swim = -1;
  G.swim_dir = -1;
  const n = gate_cands(G);
  if (n === 0) return false;
  rng_set(G.w.rng, s0, 'gate');
  G.gate = G.w.cand[dice_stream_below(G.w.rng, n)];
  G.mouth = G.gate - MW;
  G.land[G.gate] = L_ROCK;
  gate_rocks(G);
  rng_set(G.w.rng, s0, 'deep');
  deep_pick(G);
  swim_pick(G);
  return true;
}
