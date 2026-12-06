// A window's split fords (reference gen7/place.mjs lines 1007-1033). A cell's walkable ground is one piece; where a stream splits the
// middle cell into parts of 10 tiles or more,
// the smallest of them is joined to a neighbouring part by a ford across the stream: the stream's water (not water that runs into wide
// water, the same rule as the strips) within
// 4 tiles of it, by the shortest way, the tiles beside it across the way too. Up to 6 rounds; a part no ford reaches is given up.
//   land_win_split_fords(C, win)   the ford of each round, in the middle cell of the window
import { land_shore_value, SHORE_NONE } from './shore.mjs';
import {
  TV_COUNT, TV_WATER, TV_SAND, TV_PATH, TV_GRASS, TV_EARTH, TV_SCRUB, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE, TV_FORD, TV_BRIDGE,
} from './terrain-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { HX, HY } from './gates-k.mjs';
import { land_win_ford_edges } from './window-fords.mjs';
import { SPLIT_ROUNDS, SPLIT_MIN, SPLIT_REACH, SEA_NEAR } from './window-k.mjs';

const DIR_X = Int8Array.of(1, -1, 0, 0);
const DIR_Y = Int8Array.of(0, 0, 1, -1);

// 1 when the terrain walks (the parts of the cell are the walkable tiles side by side).
function walks(v) {
  return WALKS[v] === 1;
}

const WALKS = new Uint8Array(TV_COUNT);
for (const v of [TV_SAND, TV_PATH, TV_GRASS, TV_EARTH, TV_SCRUB, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE, TV_FORD, TV_BRIDGE]) WALKS[v] = 1;

// 1 when the tile (x, y) is in the middle cell, the cell's own tiles.
function own(x, y) {
  return x >= HX * CW && y >= HY * CH && x < HX * CW + CW && y < HY * CH + CH;
}

// 1 when the tile (x, y) is in the middle cell but 2 tiles from its edge (where a ford may run).
function in_cell(x, y) {
  return x >= HX * CW + 2 && y >= HY * CH + 2 && x < HX * CW + CW - 2 && y < HY * CH + CH - 2;
}

// 1 when the tile k is within 2 of the wandering line's sea (shore7.mjs).
function sea_near(C, win, k) {
  const x = win.gx0 + (k % win.W);
  const y = win.gy0 + ((k / win.W) | 0);
  for (let dy = -SEA_NEAR; dy <= SEA_NEAR; dy++) {
    for (let dx = -SEA_NEAR; dx <= SEA_NEAR; dx++) {
      if (land_shore_value(C, x + dx, y + dy, win.sv) !== SHORE_NONE && win.sv[0] > 0) return true;
    }
  }
  return false;
}

// The stream water that is a ford's to cut: not the water that runs into wide water.
function wet_stream(C, win, k) {
  return win.t[k] === TV_WATER && win.mask[k] === 1 && !(C.any_near && sea_near(C, win, k));
}

// The walkable parts of the middle cell: win.lab (a part's number a tile, -1 elsewhere) and win.cs (a part's
// size); answers the count of parts.
function parts(win) {
  const { t, W, lab } = win;
  lab.fill(-1);
  let np = 0;
  for (let y = HY * CH; y < HY * CH + CH; y++) {
    for (let x = HX * CW; x < HX * CW + CW; x++) {
      if (lab[y * W + x] >= 0 || !walks(t[y * W + x])) continue;
      win.cs[np] = part_grow(win, y * W + x, np);
      np++;
    }
  }
  return np;
}

// The part id grown from the tile s, by the queue win.list; answers its size.
function part_grow(win, s, id) {
  const { t, W, lab } = win;
  let n = 1;
  win.list[0] = s;
  lab[s] = id;
  for (let h = 0; h < n; h++) {
    const x = win.list[h] % W;
    const y = (win.list[h] / W) | 0;
    for (let d = 0; d < 4; d++) {
      const j = (y + DIR_Y[d]) * W + x + DIR_X[d];
      if (!own(x + DIR_X[d], y + DIR_Y[d]) || lab[j] >= 0 || !walks(t[j])) continue;
      lab[j] = id;
      win.list[n++] = j;
    }
  }
  return n;
}

// The smallest part of 10 tiles or more that no ford failed to reach (the first of equals); -1 where none or
// fewer than two parts that large.
function part_pick(win, np) {
  let big = 0;
  let from = -1;
  for (let id = 0; id < np; id++) {
    if (win.cs[id] < SPLIT_MIN) continue;
    big++;
    if (!win.bad[id] && (from < 0 || win.cs[id] < win.cs[from])) from = id;
  }
  return big < 2 ? -1 : from;
}

// Queues the stream water k at the depth d beside the way to a part, unseen.
function reach_push(win, k, d, prev, n) {
  win.dist[k] = d;
  win.prev[k] = prev;
  win.list[n] = k;
  return n + 1;
}

// The water next to the part `from` the ford may begin at, 1 deep, into win.list; answers their count.
function reach_seeds(C, win, from) {
  win.dist.fill(0);
  let n = 0;
  for (let y = HY * CH; y < HY * CH + CH; y++) {
    for (let x = HX * CW; x < HX * CW + CW; x++) {
      if (win.lab[y * win.W + x] !== from) continue;
      for (let d = 0; d < 4; d++) {
        const k = (y + DIR_Y[d]) * win.W + x + DIR_X[d];
        if (in_cell(x + DIR_X[d], y + DIR_Y[d]) && wet_stream(C, win, k) && !win.dist[k]) n = reach_push(win, k, 1, -1, n);
      }
    }
  }
  return n;
}

// 1 when the water k lies beside another part of 10 tiles or more.
function beside_part(win, k, from) {
  const x = k % win.W;
  const y = (k / win.W) | 0;
  for (let d = 0; d < 4; d++) {
    const j = (y + DIR_Y[d]) * win.W + x + DIR_X[d];
    if (own(x + DIR_X[d], y + DIR_Y[d]) && win.lab[j] >= 0 && win.lab[j] !== from && win.cs[win.lab[j]] >= SPLIT_MIN) return true;
  }
  return false;
}

// The water within SPLIT_REACH of the queued tile q, unseen, queued; answers the new count.
function reach_grow(C, win, k, n) {
  const x = k % win.W;
  const y = (k / win.W) | 0;
  for (let d = 0; d < 4; d++) {
    const j = (y + DIR_Y[d]) * win.W + x + DIR_X[d];
    if (in_cell(x + DIR_X[d], y + DIR_Y[d]) && wet_stream(C, win, j) && !win.dist[j]) n = reach_push(win, j, win.dist[k] + 1, k, n);
  }
  return n;
}

// The shortest way of water from the part `from` to a neighbouring part: the tile of it that is beside that part, or -1.
function reach_find(C, win, from) {
  let n = reach_seeds(C, win, from);
  for (let h = 0; h < n; h++) {
    const k = win.list[h];
    if (beside_part(win, k, from)) return k;
    if (win.dist[k] < SPLIT_REACH) n = reach_grow(C, win, k, n);
  }
  return -1;
}

// The way from the tile `hit` back to the seed, into win.list2; answers the count.
function way_back(win, hit) {
  let n = 0;
  for (let k = hit; k >= 0; k = win.prev[k]) win.list2[n++] = k;
  return n;
}

// The ford is the way and, beside each tile of it, the one stream tile across it (the first side that is stream water); the way is in
// win.list2[0 .. np) and the ford's tiles
// follow it, each once, marked in win.pend. Answers the count of the ford's tiles.
function ford_across(C, win, np) {
  const W = win.W;
  const px = win.list2[0] % W;
  const py = (win.list2[0] / W) | 0;
  const qx = win.list2[np - 1] % W;
  const qy = (win.list2[np - 1] / W) | 0;
  const horiz = Math.abs(px - qx) >= Math.abs(py - qy) && np > 1;
  win.pend.fill(0);
  for (let q = 0; q < np; q++) win.pend[win.list2[q]] = 1;
  let n = np;
  for (let q = 0; q < np; q++) {
    const x = win.list2[q] % W;
    const y = (win.list2[q] / W) | 0;
    for (let s = 1; s >= -1; s -= 2) {
      const nx = horiz ? x : x + s;
      const ny = horiz ? y + s : y;
      if (!in_cell(nx, ny) || !wet_stream(C, win, ny * W + nx)) continue;
      if (!win.pend[ny * W + nx]) {
        win.pend[ny * W + nx] = 1;
        win.list2[n++] = ny * W + nx;
      }
      break;
    }
  }
  return n;
}

// One round: the ford that joins the smallest part to the next; answers 0 when there is no part to join (the end of the rounds).
function split_round(C, win) {
  const np = parts(win);
  const from = part_pick(win, np);
  if (from < 0) return 0;
  const hit = reach_find(C, win, from);
  if (hit < 0) {
    win.bad[from] = 1;
    return 1;
  }
  const n = ford_across(C, win, way_back(win, hit));
  for (let q = 0; q < n; q++) win.t[win.list2[q]] = TV_FORD;
  land_win_ford_edges(win, n);
  return 1;
}

export function land_win_split_fords(C, win) {
  win.bad.fill(0);
  for (let round = 0; round < SPLIT_ROUNDS; round++) if (!split_round(C, win)) break;
}
