// The region's walkable part (gen7/region.mjs:137-148): the largest 4-connected set of walkable cells under canStepIn, ties keeping the
// lowest start; and where no cliff base of the
// largest can hold the gate, the largest part that has one.
import { L_WATER } from './realm-level-k.mjs';
import { SIDE_DX, SIDE_DY, EDGE_CLIFF, passable_in, can_step_in, BANK_NONE } from './edge.mjs';
import { MW, MH, NC } from './region-k.mjs';

// The walkable component of each cell, tagged by its lowest cell, into W.seen (-1 where none); returns the largest component's tag
// (first of equal sizes) and sets W.size per tag.
function comps_flood(G) {
  const W = G.w;
  W.seen.fill(-1);
  W.size.fill(0);
  let best = -1;
  let best_n = 0;
  for (let c0 = 0; c0 < NC; c0++) {
    if (W.seen[c0] >= 0 || !passable_in(G, c0, false)) continue;
    let h = 0;
    let n = 0;
    W.q[n++] = c0;
    W.seen[c0] = c0;
    while (h < n) {
      const c = W.q[h++];
      for (let k = 0; k < 4; k++) {
        if (!can_step_in(G, c, k, 0, BANK_NONE)) continue;
        const d = (((c / MW) | 0) + SIDE_DY[k]) * MW + (c % MW) + SIDE_DX[k];
        if (W.seen[d] < 0) {
          W.seen[d] = c0;
          W.q[n++] = d;
        }
      }
    }
    W.size[c0] = n;
    if (n > best_n) {
      best_n = n;
      best = c0;
    }
  }
  return best;
}

// A cell with a cliff base above it (level one higher) inside the inner box, dry, in a component: the component is marked in W.hb.
export function is_base(G, c) {
  const x = c % MW;
  const y = (c / MW) | 0;
  if (x < 2 || x > MW - 3 || y < 2 || y > MH - 3) return false;
  if (G.edge[2 * (c - MW) + 1] !== EDGE_CLIFF || G.level[c - MW] !== G.level[c] + 1) return false;
  return G.land[c] !== L_WATER && G.land[c - MW] !== L_WATER;
}

function mark_bases(G) {
  const W = G.w;
  W.hb.fill(0);
  let any = 0;
  for (let c = MW; c < NC; c++) {
    if (W.seen[c] < 0 || !is_base(G, c)) continue;
    W.hb[W.seen[c]] = 1;
    any = 1;
  }
  return any;
}

// The largest component that has a cliff base (the lowest tag of equal sizes).
function top_with_base(W) {
  let top = -1;
  for (let t = 0; t < NC; t++) if (W.hb[t] === 1 && (top < 0 || W.size[t] > W.size[top])) top = t;
  return top;
}

export function region_comp(G) {
  const W = G.w;
  let best = comps_flood(G);
  if (best >= 0 && mark_bases(G) === 1 && W.hb[best] === 0) best = top_with_base(W);
  for (let c = 0; c < NC; c++) G.comp[c] = best >= 0 && W.seen[c] === best ? 1 : 0;
}
