// The trail network's hubs: per region the open low meadow cells of its main part, HUBS of them apart from each other; then the features'
// passes and through-ravines, then each bridge's two ends.
import { P, SIZE, HASH_HUB } from './roads-k.mjs';
import { DK_PASS, DK_RAVINE } from './features-k.mjs';
import { rim_of, road_h32 } from './roads-ctx.mjs';
import { cheb } from './features-grid.mjs';
import { num_sort } from './num.mjs';

function open_around(R, c) {
  let open = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const m = c + dy * R.rw + dx;
      if ((dx || dy) && R.walk[m] && !R.ford[m] && R.level[m] === R.level[c]) open++;
    }
  }
  return open;
}

// The score of a hub cell, or -1 where the cell is no candidate.
function hub_score(R, c) {
  if (!R.walk[c] || R.ford[c] || !R.comp[c] || rim_of(R, c) < P.SHORE_IN) return -1;
  const open = open_around(R, c);
  if (open < 6) return -1;
  return 4 * open + (R.land[c] === 0 ? 6 : 0) + (R.level[c] ? 0 : 6) + (R.side[c] ? 0 : 4) + (road_h32(R.seed, c, HASH_HUB) & 7);
}

function add_hub_cand(R, c, sc) {
  if (R.nhc >= SIZE.HUB_CANDS) {
    R.over++;
    return;
  }
  R.hc_c[R.nhc] = c;
  R.hc_sc[R.nhc++] = sc;
  if (R.nhc > R.hw_hub_cands) R.hw_hub_cands = R.nhc;
}

// The reference's order: the higher score first, then the lower cell.
function cmp_hub(i, j, R) {
  return (R.hc_sc[j] - R.hc_sc[i]) || (R.hc_c[i] - R.hc_c[j]);
}

function push_hub(R, c, sx, sy, dest, bridge) {
  const h = R.nh;
  if (h >= SIZE.HUBS) {
    R.over++;
    return;
  }
  R.h_c[h] = c;
  R.h_sx[h] = sx;
  R.h_sy[h] = sy;
  R.h_dest[h] = dest;
  R.h_bridge[h] = bridge;
  R.nh++;
}

function apart(R, from, c, gap) {
  for (let h = from; h < R.nh; h++) if (cheb(R, R.h_c[h], c) < gap) return false;
  return true;
}

// The hubs of the region at slot (ax, ay).
function region_hubs(R, ax, ay) {
  R.nhc = 0;
  for (let y = P.HUB_IN; y < R.mh - P.HUB_IN; y++) {
    for (let x = P.HUB_IN; x < R.mw - P.HUB_IN; x++) {
      const c = (ay * R.mh + y) * R.rw + ax * R.mw + x;
      const sc = hub_score(R, c);
      if (sc >= 0) add_hub_cand(R, c, sc);
    }
  }
  for (let i = 0; i < R.nhc; i++) R.hc_order[i] = i;
  num_sort(R.hc_order, R.nhc, cmp_hub, R, R.hc_tmp);
  const from = R.nh;
  for (let t = 0; t < R.nhc; t++) {
    if (R.nh - from >= P.HUBS) break;
    const c = R.hc_c[R.hc_order[t]];
    if (apart(R, from, c, P.HUB_GAP)) push_hub(R, c, ax, ay, 0, -1);
  }
}

function extra_hubs(R) {
  const F = R.F;
  for (let i = 0; i < F.ndest; i++) {
    if (F.ds_kind[i] !== DK_PASS && F.ds_kind[i] !== DK_RAVINE) continue;
    const c = F.ds_c[i];
    if (!R.walk[c] || R.ford[c] || rim_of(R, c) < P.SHORE_IN) continue;
    if (apart(R, 0, c, 3)) push_hub(R, c, ((c % R.rw) / R.mw) | 0, ((c / R.rw) | 0) / R.mh | 0, 1, -1);
  }
}

function has_hub(R, c) {
  for (let h = 0; h < R.nh; h++) if (R.h_c[h] === c) return true;
  return false;
}

function bridge_hubs(R) {
  for (let b = 0; b < R.nbridges; b++) {
    for (let e = 0; e < 2; e++) {
      const c = e === 0 ? R.br_a[b] : R.br_b[b];
      if (!has_hub(R, c)) push_hub(R, c, ((c % R.rw) / R.mw) | 0, ((c / R.rw) | 0) / R.mh | 0, 1, b);
    }
  }
}

export function make_hubs(R) {
  R.nh = 0;
  for (let ay = 0; ay < R.nb; ay++) for (let ax = 0; ax < R.na; ax++) region_hubs(R, ax, ay);
  extra_hubs(R);
  bridge_hubs(R);
}
