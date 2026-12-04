// The levels-2 checker's banks and probes: regionBanks for the 25 regions (on records made new, so each list is the first made, in the same
// order on both sides), and edgeRows and bankRows on every edge of the realm between two dry cells for need 6, 7 and 10.
import { RW, RH, MW, MH } from '../../src/land/realm-k.mjs';
import { LAND_WATER } from '../../src/land/levels-k.mjs';
import { REG_MAX } from '../../src/land/levels-window-k.mjs';
import { land_region_banks } from '../../src/land/levels-banks.mjs';
import { land_edge_rows, land_bank_rows } from '../../src/land/levels-probe.mjs';

const NEEDS = [6, 7, 10];

function list_diff(want, view, k) {
  if (want.length !== view.reg_n[k]) return 'count ' + want.length + ' ' + view.reg_n[k];
  for (let i = 0; i < want.length; i++) {
    const slot = k * REG_MAX + i;
    if (want[i].x0 !== view.reg_x0[slot] || want[i].lip !== view.reg_lip[slot] || want[i].n !== view.reg_tiles[slot] ||
        !!want[i].loose !== !!view.reg_loose[slot]) return 'bank ' + i;
  }
  return null;
}

// The 25 regions in order.
export function banks_check(ref, opened, stats) {
  for (let ra = 0; ra < RW / MW; ra++) {
    for (let rb = 0; rb < RH / MH; rb++) {
      const want = ref.levels.regionBanks(opened.want, ra, rb);
      const k = land_region_banks(opened.V, ra, rb);
      const difference = list_diff(want, opened.V, k);
      if (difference) return { key: 'regionBanks (' + ra + ',' + rb + ') ' + difference, index: -1 };
      stats.banks += want.length;
      stats.regions++;
    }
  }
  return null;
}

function dry(opened, slot_x, slot_y) {
  return slot_x >= 0 && slot_y >= 0 && slot_x < RW && slot_y < RH && opened.realm.land[slot_y * RW + slot_x] !== LAND_WATER;
}

// One edge between A and B: the probes for each need, and one with deeper strips on the raised level.
function edge_diff(reference, opened, ax, ay, bx, by, count) {
  for (const need of NEEDS) {
    if (reference.edgeRows(opened.want, ax, ay, bx, by, need) !== land_edge_rows(opened.V.L, ax, ay, bx, by, need, 2,
      0)) return 'edgeRows need ' + need;
    if (reference.bankRows(opened.want, ax, ay, bx, by, need) !== land_bank_rows(opened.V.L, ax, ay, bx, by, need,
      2)) return 'bankRows need ' + need;
  }
  if (count % 7 === 0 && reference.edgeRows(opened.want, ax, ay, bx, by, 10, 3, 1) !== land_edge_rows(opened.V.L, ax, ay, bx, by, 10, 3,
      1)) return 'edgeRows deep 3 want 1';
  if (count % 11 === 0 && reference.bankRows(opened.want, ax, ay, bx, by, 6, 3) !== land_bank_rows(opened.V.L, ax, ay, bx, by, 6,
    3)) return 'bankRows deep 3';
  return null;
}

// Every edge east and south of a dry cell to a dry cell; `every` takes one edge in so many.
export function probe_check(ref, opened, every, stats) {
  let count = 0;
  for (let slot_y = 0; slot_y < RH; slot_y++) {
    for (let slot_x = 0; slot_x < RW; slot_x++) {
      if (!dry(opened, slot_x, slot_y)) continue;
      for (const [bx, by] of [[slot_x + 1, slot_y], [slot_x, slot_y + 1]]) {
        if (!dry(opened, bx, by) || count++ % every) continue;
        const difference = edge_diff(ref.levels, opened, slot_x, slot_y, bx, by, count);
        if (difference) return { key: difference + ' (' + slot_x + ',' + slot_y + ')-(' + bx + ',' + by + ')', index: -1 };
        stats.edges++;
      }
    }
  }
  return null;
}
