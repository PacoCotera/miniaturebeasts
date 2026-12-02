// The region's land (gen7/region.mjs:72-101): the realm's cells of the slot, the water bodies with their ford top-up, and the swim
// island.
// A fixed order of the same hashes as the reference's: the realm's tries, never the order regions were opened in.
import { L_WATER, L_MEADOW } from './realm-level-k.mjs';
import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';
import { num_sort } from './num.mjs';
import { MW, MH, NC, region_wc, cell_inner, FORD_KEEP } from './region-k.mjs';

const SIDE_DX = Int8Array.of(0, 1, 0, -1);
const SIDE_DY = Int8Array.of(-1, 0, 1, 0);

// hash(seed, 'gen7', tag, n, t): the keys of the ford top-up and the island.
function key_nt(seed, tag, n, t) {
  return dice_end(dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), tag), n), t));
}

export function region_copy(G, realm, ax, ay) {
  G.island.fill(0);
  G.edge.fill(0);
  for (let c = 0; c < NC; c++) {
    const w = region_wc(ax, ay, c);
    G.land[c] = realm.land[w];
    G.ford[c] = realm.ford[w];
    G.level[c] = realm.level[w];
    G.wk[c] = realm.wkind[w];
    G.coast[c] = realm.coast_on === 1 ? realm.coast[w] : 0;
  }
}

const wet = (G, c) => G.land[c] === L_WATER;
const at_xy = (x, y) => (x >= 0 && y >= 0 && x < MW && y < MH ? y * MW + x : -1);

// The water bodies (4-connected, numbered by their lowest cell) into G.wbody; G.nbodies.
export function region_bodies(G) {
  const q = G.w.q;
  G.wbody.fill(-1);
  let id = 0;
  for (let c = 0; c < NC; c++) {
    if (!wet(G, c) || G.wbody[c] >= 0) continue;
    let n = 0;
    q[n++] = c;
    G.wbody[c] = id;
    for (let h = 0; h < n; h++) {
      const u = q[h];
      for (let k = 0; k < 4; k++) {
        const d = at_xy((u % MW) + SIDE_DX[k], ((u / MW) | 0) + SIDE_DY[k]);
        if (d >= 0 && wet(G, d) && G.wbody[d] < 0) {
          G.wbody[d] = id;
          q[n++] = d;
        }
      }
    }
    id++;
  }
  G.nbodies = id;
}

const dry_at = (G, x, y) => {
  const n = at_xy(x, y);
  return n >= 0 && !wet(G, n);
};

// A cell a ford may be put on: inner, not a ford, with dry land on both sides across or along.
function ford_site(G, c) {
  const x = c % MW;
  const y = (c / MW) | 0;
  return cell_inner(c) && G.ford[c] === 0 && ((dry_at(G, x - 1, y) && dry_at(G, x + 1, y)) || (dry_at(G, x, y - 1) && dry_at(G, x, y + 1)));
}

function cmp_key(a, b, W) {
  return W.sort_key[a] - W.sort_key[b] || a - b;
}

// A river holds at least two fords where it runs one cell wide between banks: body b of the region, its fords topped up.
function body_stats(G, b, out) {
  out[0] = 0;
  out[1] = 0;
  for (let c = 0; c < NC; c++) {
    if (G.wbody[c] !== b) continue;
    if (G.wk[c] === 1) out[1] = 1;
    if (G.ford[c] !== 0) out[0]++;
  }
}

function body_fords(G, ax, ay, b) {
  const W = G.w;
  const t = G.attempt;
  body_stats(G, b, W.nb);
  const ford = W.nb[0];
  if (W.nb[1] === 0 || ford >= FORD_KEEP) return;
  let n = 0;
  for (let c = 0; c < NC; c++) {
    if (G.wbody[c] !== b || !ford_site(G, c)) continue;
    W.sort_key[c] = key_nt(G.seed, 'fordk', region_wc(ax, ay, c), t);
    W.order[n++] = c;
  }
  num_sort(W.order, n, cmp_key, W, W.tmp);
  for (let i = 0; i < n && i < FORD_KEEP - ford; i++) G.ford[W.order[i]] = 1;
}

export function region_fords(G, ax, ay) {
  for (let b = 0; b < G.nbodies; b++) body_fords(G, ax, ay, b);
}

const open_water = (G, n) => wet(G, n) && G.ford[n] === 0;

// A water cell inside open water (eight neighbours water, none a ford), two cells in from the border.
function isle_core(G, c) {
  if (!wet(G, c) || G.ford[c] === 1) return false;
  const x = c % MW;
  const y = (c / MW) | 0;
  if (x < 2 || y < 2 || x > MW - 3 || y > MH - 3) return false;
  for (let k = 0; k < 9; k++) {
    const n = c + ((k / 3) | 0) * MW + (k % 3) - MW - 1;
    if (k !== 4 && !open_water(G, n)) return false;
  }
  return true;
}

// A dry cell at distance 2 whose water neighbour is within one of the island: the cell (dx, dy) from (x, y) qualifies.
function isle_ring_ok(G, x, y, dx, dy) {
  const n = at_xy(x + dx, y + dy);
  if (n < 0 || wet(G, n)) return false;
  for (let k = 0; k < 4; k++) {
    const w = at_xy(x + dx + SIDE_DX[k], y + dy + SIDE_DY[k]);
    if (w >= 0 && wet(G, w) && G.ford[w] === 0 && Math.max(Math.abs(dx + SIDE_DX[k]), Math.abs(dy + SIDE_DY[k])) <= 1) return true;
  }
  return false;
}

function isle_reach(G, c) {
  const x = c % MW;
  const y = (c / MW) | 0;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) === 2 && isle_ring_ok(G, x, y, dx, dy)) return true;
    }
  }
  return false;
}

// The swim island: the site of the lowest key (the lower cell on a tie) becomes meadow, raised never, island 1.
export function region_island(G, ax, ay) {
  let best = -1;
  let best_key = 0;
  for (let c = 0; c < NC; c++) {
    if (!isle_core(G, c) || !isle_reach(G, c)) continue;
    const k = key_nt(G.seed, 'isle', region_wc(ax, ay, c), G.attempt);
    if (best < 0 || k < best_key) {
      best = c;
      best_key = k;
    }
  }
  if (best < 0) return;
  G.land[best] = L_MEADOW;
  G.island[best] = 1;
  G.level[best] = 0;
  G.wk[best] = 0;
}

