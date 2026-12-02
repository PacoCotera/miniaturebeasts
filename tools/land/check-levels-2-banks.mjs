// The levels-2 checker's banks and probes: regionBanks for the 25 regions (on records made new, so each list is the first made, in the same
// order on both sides), and edgeRows and bankRows on every edge of the realm between two dry cells for need 6, 7 and 10.
import { RW, RH, MW, MH } from '../../src/land/realm-k.mjs';
import { LAND_WATER } from '../../src/land/levels-k.mjs';
import { REG_MAX } from '../../src/land/levels-window-k.mjs';
import { land_region_banks } from '../../src/land/levels-banks.mjs';
import { land_edge_rows, land_bank_rows } from '../../src/land/levels-probe.mjs';

const NEEDS = [6, 7, 10];

function list_diff(want, V, k) {
  if (want.length !== V.reg_n[k]) return 'count ' + want.length + ' ' + V.reg_n[k];
  for (let i = 0; i < want.length; i++) {
    const a = k * REG_MAX + i;
    if (want[i].x0 !== V.reg_x0[a] || want[i].lip !== V.reg_lip[a] || want[i].n !== V.reg_tiles[a] ||
        !!want[i].loose !== !!V.reg_loose[a]) return 'bank ' + i;
  }
  return null;
}

// The 25 regions in order.
export function banks_check(ref, o, stats) {
  for (let ra = 0; ra < RW / MW; ra++) {
    for (let rb = 0; rb < RH / MH; rb++) {
      const want = ref.levels.regionBanks(o.want, ra, rb);
      const k = land_region_banks(o.V, ra, rb);
      const d = list_diff(want, o.V, k);
      if (d) return { key: 'regionBanks (' + ra + ',' + rb + ') ' + d, index: -1 };
      stats.banks += want.length;
      stats.regions++;
    }
  }
  return null;
}

function dry(o, X, Y) {
  return X >= 0 && Y >= 0 && X < RW && Y < RH && o.realm.land[Y * RW + X] !== LAND_WATER;
}

// One edge between A and B: the probes for each need, and one with deeper strips on the raised level.
function edge_diff(R, o, ax, ay, bx, by, n) {
  for (const need of NEEDS) {
    if (R.edgeRows(o.want, ax, ay, bx, by, need) !== land_edge_rows(o.V.L, ax, ay, bx, by, need, 2, 0)) return 'edgeRows need ' + need;
    if (R.bankRows(o.want, ax, ay, bx, by, need) !== land_bank_rows(o.V.L, ax, ay, bx, by, need, 2)) return 'bankRows need ' + need;
  }
  if (n % 7 === 0 && R.edgeRows(o.want, ax, ay, bx, by, 10, 3, 1) !== land_edge_rows(o.V.L, ax, ay, bx, by, 10, 3,
      1)) return 'edgeRows deep 3 want 1';
  if (n % 11 === 0 && R.bankRows(o.want, ax, ay, bx, by, 6, 3) !== land_bank_rows(o.V.L, ax, ay, bx, by, 6, 3)) return 'bankRows deep 3';
  return null;
}

// Every edge east and south of a dry cell to a dry cell; `every` takes one edge in so many.
export function probe_check(ref, o, every, stats) {
  let n = 0;
  for (let Y = 0; Y < RH; Y++) {
    for (let X = 0; X < RW; X++) {
      if (!dry(o, X, Y)) continue;
      for (const [bx, by] of [[X + 1, Y], [X, Y + 1]]) {
        if (!dry(o, bx, by) || n++ % every) continue;
        const d = edge_diff(ref.levels, o, X, Y, bx, by, n);
        if (d) return { key: d + ' (' + X + ',' + Y + ')-(' + bx + ',' + by + ')', index: -1 };
        stats.edges++;
      }
    }
  }
  return null;
}
