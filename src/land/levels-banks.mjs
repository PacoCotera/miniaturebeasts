// The Rupar's earth bank (gen7/levels.mjs:862-1166, cliff-rules 8): raised land of BANK_PART tiles or more that has no way-up site gets
// one,
// undug: an earth bank that blocks until a Rupar digs it. The decision is the world's, never a window's: it is made on the land's own field
// (the smoothed q the threshold draws, water held low) by flooding each raised part whole, so every window that shows the site holds the
// same
// six columns straight and the seam is untouched. A part has a way up when a realm stair's site stands on it, or when the land the
// windows make
// with no banks leaves a closed raised part of FILL_UNDER walkable tiles or more on it. The banks are made once a region (MW x MH cells).
//   banks_init(V)                       the tables of the parts, the sites, the no-bank land and the region lists
//   land_region_banks(V, ra, rb)        the bank list of the region, sorted by lip row then column: returns k = ra * 5 + rb; V.reg_n[k]
//   banks,
//                                       V.reg_x0 / reg_lip / reg_tiles / reg_loose at k * REG_MAX + i
//   land_banks_in(V, X, Y)              the slot of the cell's list in V.banks: V.bk_n[slot] banks, V.bk_x0 / bk_lip at slot * BANKS_MAX
//   + i
//   bank_part_bank(V, id)               1 when the part has a bank site (V.p_bx0, V.p_blip, V.p_bn, V.p_bloose); asked once, kept
import { num_sort } from './num.mjs';
import { CW, CH, WTW, WTH } from './levels-k.mjs';
import { MW, MH, RW, RH } from './realm-k.mjs';
import { BANK_PART, BANK_CELLS, BANK_MARGIN, FILL_UNDER, STAIR_RIM, REG_W, REG_H, REG_MAX, BANKS_MAX, LAB_CLEAR, PARTS_MAX,
    PK_MAX } from './levels-window-k.mjs';
import { cmap_new, cmap_find, cmap_add } from './levels-window-cmap.mjs';
import { field_at } from './levels-window-field.mjs';
import { banks_arrays, banks_clear, bank_part_at, bank_has_stair } from './levels-banks-parts.mjs';
import { bank_site_arrays, bank_site_on } from './levels-banks-site.mjs';
import { nb_arrays, nb_pockets, nb_comp } from './levels-banks-nb.mjs';

const RA = RW / MW;
const RB = RH / MH;
const REGIONS = RA * RB;

export function banks_init(V) {
  banks_arrays(V);
  bank_site_arrays(V);
  nb_arrays(V);
  Object.assign(V, {
    reg_done: new Uint8Array(REGIONS), reg_n: new Int32Array(REGIONS), reg_x0: new Int32Array(REGIONS * REG_MAX),
    reg_lip: new Int32Array(REGIONS * REG_MAX), reg_tiles: new Int32Array(REGIONS * REG_MAX), reg_loose: new Uint8Array(REGIONS * REG_MAX),
    sc_x0: new Int32Array(REG_MAX), sc_lip: new Int32Array(REG_MAX), sc_tiles: new Int32Array(REG_MAX), sc_loose: new Uint8Array(REG_MAX),
    reg_idx: new Int32Array(REG_MAX), reg_tmp: new Int32Array(REG_MAX), seen_p: new Uint8Array(PARTS_MAX), cc: new Int32Array(2),
    banks: cmap_new(V.lim.banks), bk_n: new Int32Array(V.lim.banks + 2), bk_x0: new Int32Array((V.lim.banks + 2) * BANKS_MAX),
    bk_lip: new Int32Array((V.lim.banks + 2) * BANKS_MAX), bk_tmp: new Int32Array(2 * BANKS_MAX),
    bk_box: new Int32Array(4),
  });
}

// A realm's start: the labels, the parts and the region lists forgotten.
export function banks_reset(V) {
  banks_clear(V);
  V.reg_done.fill(0);
  V.reg_n.fill(0);
}

// The window centred on (cx, cy) shows the part whole with a cell's margin each side.
function window_holds(V, id, cx, cy) {
  const WR = V.rule.window;
  const M = CW;
  return (cx - WR) * CW + M <= V.p_x0[id] && V.p_x1[id] <= (cx + WR + 1) * CW - 1 - M
    && (cy - WR) * CH + M <= V.p_y0[id] && V.p_y1[id] <= (cy + WR + 1) * CH - 1 - M;
}

// The pocket k of the list s of V.pkr_list beats the best so far (V.comp, `have`): larger, then the first row, then the first column.
function pocket_near(V, id, a) {
  const P = V.pkr_list;
  return P.x0[a] <= V.p_x1[id] + 6 && P.x1[a] >= V.p_x0[id] - 6 && P.y0[a] <= V.p_y1[id] + 6 && P.y1[a] >= V.p_y0[id] - 6;
}

function pocket_wins(V, id, s, k, have) {
  const P = V.pkr_list;
  const a = s * PK_MAX + k;
  if (!P.raised[a] || P.size[a] < FILL_UNDER || !pocket_near(V, id, a)) return false;
  if (!have || P.size[a] > V.comp[0]) return true;
  return P.size[a] === V.comp[0] && (P.y0[a] < V.comp[2] || (P.y0[a] === V.comp[2] && P.x0[a] < V.comp[1]));
}

// The window to ask: a window already made with no banks that holds the part (the first made), else the one centred on the part's cells;
// V.cc is its cell. Returns 1 when that window holds the part, else 0 (every window over the part's cells is asked).
function window_to_ask(V, id, cxa, cxb, cya, cyb) {
  const c = V.cc;
  c[0] = (cxa + cxb) >> 1;
  c[1] = (cya + cyb) >> 1;
  for (let s = 0; s < V.nbw.n; s++) {
    const cell = V.nbw_cell;
    if (!window_holds(V, id, cell[2 * s], cell[2 * s + 1])) continue;
    c[0] = cell[2 * s];
    c[1] = cell[2 * s + 1];
    return 1;
  }
  return window_holds(V, id, c[0], c[1]) ? 1 : 0;
}

// The best closed raised part the no-bank windows over the part's cells leave on it, in V.comp; 1 when there is one.
function pocket_comp(V, id, cxa, cxb, cya, cyb) {
  const one = window_to_ask(V, id, cxa, cxb, cya, cyb);
  let have = 0;
  const y0 = one ? V.cc[1] : cya;
  const y1 = one ? V.cc[1] : cyb;
  const x0 = one ? V.cc[0] : cxa;
  const x1 = one ? V.cc[0] : cxb;
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      const s = nb_pockets(V, cx, cy);
      for (let k = 0; k < V.pkr_list.n[s]; k++) {
        if (!pocket_wins(V, id, s, k, have)) continue;
        const a = s * PK_MAX + k;
        V.comp[0] = V.pkr_list.size[a];
        V.comp[1] = V.pkr_list.x0[a];
        V.comp[2] = V.pkr_list.y0[a];
        V.comp[3] = V.pkr_list.x1[a];
        V.comp[4] = V.pkr_list.y1[a];
        have = 1;
      }
    }
  }
  return have;
}

// No window sees the part whole (its box over the seen-whole envelope): it is judged on the land the windows made.
function part_too_wide(V, id) {
  const WR = V.rule.window;
  return V.p_x1[id] - V.p_x0[id] > (2 * WR - 1) * CW - 2 * STAIR_RIM - 13
    || V.p_y1[id] - V.p_y0[id] > (2 * WR - 1) * CH - 2 * STAIR_RIM - 13;
}

// The part's bank site, or none (kept in the part's tables).
export function bank_part_bank(V, id) {
  if (V.p_bank[id]) return V.p_bank[id] === 2 ? 1 : 0;
  V.p_bank[id] = 1;
  if (V.p_big[id] || V.p_n[id] < BANK_PART || bank_has_stair(V, id)) return 0;
  const cxa = Math.floor(V.p_x0[id] / CW);
  const cxb = Math.floor(V.p_x1[id] / CW);
  const cya = Math.floor(V.p_y0[id] / CH);
  const cyb = Math.floor(V.p_y1[id] / CH);
  if ((cxb - cxa + 1) * (cyb - cya + 1) > BANK_CELLS) return 0;
  const have = part_too_wide(V, id) ? nb_comp(V, id) : pocket_comp(V, id, cxa, cxb, cya, cyb);
  if (!have || !bank_site_on(V, id, V.comp.subarray(1, 5))) return 0;
  V.p_bank[id] = 2;
  V.p_bx0[id] = V.bsite[0];
  V.p_blip[id] = V.bsite[1];
  V.p_bn[id] = V.comp[0];
  V.p_bloose[id] = V.bsite[2];
  return 1;
}

// ---- the region's list ----

function reg_cmp(a, b, V) {
  return V.sc_lip[a] - V.sc_lip[b] || V.sc_x0[a] - V.sc_x0[b];
}

// The parts found from the 4 x 4 lattice of the region's tiles and BANK_MARGIN round it, each asked its verdict; the banks whose corner
// lies
// in the region are kept in V.sc_*. The labels are cleared when too many are held, once a row of the lattice, as the reference does (a part
// whose number a later part takes again is then left, as in the reference).
function region_scan(V, rx0, ry0, rx1, ry1) {
  V.seen_p.fill(0);
  let n = 0;
  for (let gy = Math.max(0, Math.ceil((ry0 - BANK_MARGIN) / 4) * 4); gy < Math.min(WTH, ry1 + BANK_MARGIN); gy += 4) {
    if (V.log_n > LAB_CLEAR) banks_clear(V);
    for (let gx = Math.max(0, Math.ceil((rx0 - BANK_MARGIN) / 4) * 4); gx < Math.min(WTW, rx1 + BANK_MARGIN); gx += 4) {
      const id = scan_part(V, gx, gy);
      if (id >= 0 && bank_part_bank(V, id) && corner_in(V, id, rx0, ry0, rx1, ry1)) n = scan_keep(V, id, n);
    }
  }
  return n;
}

// The part of the lattice tile that is asked its verdict (not big, not small, not asked yet in this scan), else -1.
function scan_part(V, gx, gy) {
  if (!field_at(V, gx, gy)) return -1;
  const id = bank_part_at(V, gx, gy);
  if (id < 0 || V.p_big[id] || V.p_n[id] < BANK_PART || V.seen_p[id]) return -1;
  V.seen_p[id] = 1;
  return id;
}

function corner_in(V, id, rx0, ry0, rx1, ry1) {
  return V.p_bx0[id] >= rx0 && V.p_bx0[id] < rx1 && V.p_blip[id] >= ry0 && V.p_blip[id] < ry1;
}

// The bank of part id is kept in V.sc_* at n; returns the new count.
function scan_keep(V, id, n) {
  if (n >= REG_MAX) {
    V.over++;
    return n;
  }
  V.sc_x0[n] = V.p_bx0[id];
  V.sc_lip[n] = V.p_blip[id];
  V.sc_tiles[n] = V.p_bn[id];
  V.sc_loose[n] = V.p_bloose[id];
  return n + 1;
}

export function land_region_banks(V, ra, rb) {
  const k = ra * RB + rb;
  if (V.reg_done[k]) return k;
  const n = region_scan(V, ra * REG_W, rb * REG_H, ra * REG_W + REG_W, rb * REG_H + REG_H);
  for (let i = 0; i < n; i++) V.reg_idx[i] = i;
  num_sort(V.reg_idx, n, reg_cmp, V, V.reg_tmp);
  for (let i = 0; i < n; i++) {
    const j = V.reg_idx[i];
    V.reg_x0[k * REG_MAX + i] = V.sc_x0[j];
    V.reg_lip[k * REG_MAX + i] = V.sc_lip[j];
    V.reg_tiles[k * REG_MAX + i] = V.sc_tiles[j];
    V.reg_loose[k * REG_MAX + i] = V.sc_loose[j];
  }
  V.reg_n[k] = n;
  V.reg_done[k] = 1;
  return k;
}

// The banks of the regions the window touches whose corner lies in it, in V.bk_tmp (x0, lip pairs); returns the count.
function banks_collect(V, X, Y) {
  const WR = V.rule.window;
  const box = V.bk_box;
  box[0] = (X - WR) * CW;
  box[1] = (Y - WR) * CH;
  box[2] = (X + WR + 1) * CW;
  box[3] = (Y + WR + 1) * CH;
  let n = 0;
  for (let rb = Math.max(0, Math.floor(box[1] / REG_H)); rb <= Math.floor((box[3] - 1) / REG_H) && rb < RB; rb++) {
    for (let ra = Math.max(0, Math.floor(box[0] / REG_W)); ra <= Math.floor((box[2] - 1) / REG_W) && ra < RA; ra++) {
      n = collect_region(V, land_region_banks(V, ra, rb), box, n);
    }
  }
  return n;
}

// The banks of region list k whose corner lies in the box (x0, y0, x1, y1) go into V.bk_tmp from n; returns the new count.
function collect_region(V, k, box, n0) {
  let n = n0;
  for (let i = 0; i < V.reg_n[k]; i++) {
    const x0 = V.reg_x0[k * REG_MAX + i];
    const lip = V.reg_lip[k * REG_MAX + i];
    if (x0 < box[0] || x0 >= box[2] || lip < box[1] || lip >= box[3]) continue;
    if (n >= BANKS_MAX) {
      V.over++;
      continue;
    }
    V.bk_tmp[2 * n] = x0;
    V.bk_tmp[2 * n + 1] = lip;
    n++;
  }
  return n;
}

// The banks whose sites can land in the window of the cell, kept by cell.
export function land_banks_in(V, X, Y) {
  const hit = cmap_find(V.banks, X, Y);
  if (hit >= 0) return hit;
  const n = banks_collect(V, X, Y);
  const s = cmap_add(V.banks, X, Y);
  V.bk_n[s] = n;
  for (let i = 0; i < n; i++) {
    V.bk_x0[s * BANKS_MAX + i] = V.bk_tmp[2 * i];
    V.bk_lip[s * BANKS_MAX + i] = V.bk_tmp[2 * i + 1];
  }
  return s;
}
