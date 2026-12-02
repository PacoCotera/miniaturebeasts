// The realm's big shapes in the reference's doubles (prototypes/exploration/src/gen7/shape.mjs): the Priority-Flood drainage, the
// accumulation, the stream-power erosion,
// the wind's rain grid, the grid read at a position, and the ranges drawn as spines. Every operation is in the reference's order: a sum
// is added in the cell order the reference adds it in.
// No library maths but Math.sqrt, floor, min, max and abs; Math.round is num_round. The reference makes new arrays each call; here a
// workspace holds them (shape_ws_new), made once for a realm.
//   workspace { n, z, down, order, acc, wet, water, hum, rain, heap, cells, seen, h }   (the reference's drainage answer is z, down, order)

import { heap_new, heap_clear, heap_push, heap_pop } from './heap.mjs';
import { num_round } from './num.mjs';

const NB_DX = [1, -1, 0, 0];
const NB_DY = [0, 0, 1, -1];

export const ERODE_ITERS = 20;
export const ERODE_K = 0.02;
export const ERODE_EVERY = 5;

export const WIND_RAIN = 0.9;
export const WIND_SHADOW = 0.25;
export const WIND_CAP = 1.3;
export const WIND_EVAP = 0.5;
export const WIND_MIX = 0.5;
export const WIND_GAIN = 1.35;
export const WIND_WATER_ACC = 100;
export const WIND_WATER_DEPTH = 0.2;

export const SPINE_LIFT = 0.32;
export const SPINE_MIN = 12;
export const SPINE_RATIO = 7;
export const SPINE_LENGTHEN = 2.8;
export const SPINE_FALL = 0.05;
export const SPINE_ACROSS = 0.25;
export const SPINE_HALF = 0.8;
export const SPINE_SPURS = 2;
export const SPINE_SPUR_LEN = 3.5;

export function shape_ws_new(n) {
  return {
    n,
    z: new Float64Array(n),
    down: new Int32Array(n),
    order: new Int32Array(n),
    acc: new Float64Array(n),
    wet: new Float64Array(n),
    water: new Uint8Array(n),
    hum: new Float64Array(n),
    rain: new Float64Array(n),
    heap: heap_new(n),
    cells: new Int32Array(n),
    seen: new Uint8Array(n),
    h: new Float64Array(n),
  };
}

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

// The Priority-Flood from the rim into ws.z (the filled height), ws.order (the cells in the order they leave the queue) and ws.down (the
// receiver: the lowest filled 4-neighbour, -1 on the rim and in flats).
export function shape_drainage(ws, h, W, H) {
  const z = ws.z;
  const done = ws.seen;
  const q = ws.heap;
  heap_clear(q);
  done.fill(0, 0, W * H);
  let k = 0;
  shape_rim(ws, h, W, H);
  while (q.length > 0) {
    const c = heap_pop(q);
    const x = c % W;
    const y = (c / W) | 0;
    ws.order[k++] = c;
    for (let d = 0; d < 4; d++) {
      const X = x + NB_DX[d];
      const Y = y + NB_DY[d];
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const m = Y * W + X;
      if (done[m]) continue;
      done[m] = 1;
      z[m] = Math.max(h[m], z[c] + 1e-6);
      heap_push(q, m, z[m]);
    }
  }
  shape_receivers(ws, W, H);
}

// the rim cells start the queue in cell order, at their own height
function shape_rim(ws, h, W, H) {
  for (let c = 0; c < W * H; c++) {
    const x = c % W;
    const y = (c / W) | 0;
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) {
      ws.z[c] = h[c];
      ws.seen[c] = 1;
      heap_push(ws.heap, c, h[c]);
    }
  }
}

function shape_receivers(ws, W, H) {
  const N = W * H;
  const z = ws.z;
  ws.down.fill(-1, 0, N);
  for (let c = 0; c < N; c++) {
    const x = c % W;
    const y = (c / W) | 0;
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) continue;
    let b = -1;
    for (let d = 0; d < 4; d++) {
      const m = (y + NB_DY[d]) * W + x + NB_DX[d];
      if (z[m] < z[c] && (b < 0 || z[m] < z[b])) b = m;
    }
    ws.down[c] = b;
  }
}

// The catchment of every cell into acc[0..n-1]: the cells outlets first reversed, each adds its own wet to itself and its total to its
// receiver.
export function shape_accumulate(order, down, wet, n, acc) {
  acc.fill(0, 0, n);
  for (let k = n - 1; k >= 0; k--) {
    const c = order[k];
    acc[c] += wet[c];
    if (down[c] >= 0) acc[down[c]] += acc[c];
  }
}

// One round of the erosion on h: every cell, outlets first, moves toward its receiver by f = K * sqrt(flow).
function erode_round(ws, h, n) {
  for (let k = 0; k < n; k++) {
    const c = ws.order[k];
    const r = ws.down[c];
    if (r < 0) continue;
    const f = ERODE_K * Math.sqrt(ws.acc[c]);
    const hr = Math.max(h[r], ws.z[r] - 1e-6);
    if (h[c] > hr) h[c] = (h[c] + f * hr) / (1 + f);
  }
}

// The worn height is stretched about its mean to the spread of the height it came from.
function erode_stretch(E, h, n) {
  let m0 = 0;
  let m1 = 0;
  for (let c = 0; c < n; c++) {
    m0 += E[c];
    m1 += h[c];
  }
  m0 /= n;
  m1 /= n;
  let v0 = 0;
  let v1 = 0;
  for (let c = 0; c < n; c++) {
    v0 += (E[c] - m0) * (E[c] - m0);
    v1 += (h[c] - m1) * (h[c] - m1);
  }
  const k = Math.sqrt(v0 / (v1 || 1));
  for (let c = 0; c < n; c++) h[c] = m0 + (h[c] - m1) * k;
}

// The reference's erodeHeight with its default rounds: out gets the worn height (out may not be E).
export function shape_erode(ws, E, wet, W, H, out) {
  const n = W * H;
  for (let c = 0; c < n; c++) out[c] = E[c];
  for (let it = 0; it < ERODE_ITERS; it++) {
    if (it % ERODE_EVERY === 0) {
      shape_drainage(ws, out, W, H);
      shape_accumulate(ws.order, ws.down, wet, n, ws.acc);
    }
    erode_round(ws, out, n);
  }
  erode_stretch(E, out, n);
}

// Wind from the west into rain[]: each cell takes the mean humidity of its three upwind cells; water adds moisture; rising ground rains
// out what the air cannot hold.
export function shape_wind_rain(ws, E, water, W, H, rain) {
  const hum = ws.hum;
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) {
      const c = y * W + x;
      let s = 0;
      let n = 0;
      if (x === 0) {
        s = 1;
        n = 1;
      } else {
        for (let dy = -1; dy <= 1; dy++) {
          const Y = y + dy;
          if (Y >= 0 && Y < H) {
            s += hum[Y * W + x - 1];
            n++;
          }
        }
      }
      let h = s / n;
      let r = WIND_RAIN * h * 0.2;
      if (water[c]) h = Math.min(1, h + WIND_EVAP * 0.2);
      const cap = WIND_CAP - E[c];
      if (h > cap) {
        const o = WIND_SHADOW * (h - cap);
        r += WIND_RAIN * o;
        h -= o;
      }
      hum[c] = h;
      rain[c] = r;
    }
  }
}

// The wind's humidity grid g: the sweep's rain, set to the mean and spread of the noise humidity M0 it joins.
export function shape_wind_grid(ws, E, M0, W, H, g) {
  const N = W * H;
  for (let c = 0; c < N; c++) ws.wet[c] = 0.4 + M0[c];
  shape_drainage(ws, E, W, H);
  shape_accumulate(ws.order, ws.down, ws.wet, N, ws.acc);
  for (let c = 0; c < N; c++) ws.water[c] = ws.acc[c] >= WIND_WATER_ACC || ws.z[c] - E[c] >= WIND_WATER_DEPTH ? 1 : 0;
  shape_wind_rain(ws, E, ws.water, W, H, ws.rain);
  const rain = ws.rain;
  let mr = 0;
  let mm = 0;
  for (let c = 0; c < N; c++) {
    mr += rain[c];
    mm += M0[c];
  }
  mr /= N;
  mm /= N;
  let sr = 0;
  let sm = 0;
  for (let c = 0; c < N; c++) {
    sr += (rain[c] - mr) * (rain[c] - mr);
    sm += (M0[c] - mm) * (M0[c] - mm);
  }
  sr = Math.sqrt(sr / N) || 1;
  sm = Math.sqrt(sm / N);
  for (let c = 0; c < N; c++) g[c] = clamp(mm + (rain[c] - mr) * sm / sr, 0, 1);
}

// The grid read at a world position (a cell's centre is its integer coordinate), bilinear.
export function shape_grid_at(g, W, H, X, Y) {
  const x = clamp(X, 0, W - 1);
  const y = clamp(Y, 0, H - 1);
  const x0 = Math.min(Math.floor(x), W - 2);
  const y0 = Math.min(Math.floor(y), H - 2);
  const fx = x - x0;
  const fy = y - y0;
  const c = y0 * W + x0;
  return (g[c] * (1 - fx) + g[c + 1] * fx) * (1 - fy) + (g[c + W] * (1 - fx) + g[c + W + 1] * fx) * fy;
}

// ---- ranges as spines with spurs ----

// The 4-connected group of cells from s that are SPINE_LIFT or more over e0 and not avoided, into ws.cells in the reference's queue
// order; answers the count.
function spine_group(ws, E, e0, avoid, s, W, H) {
  const cells = ws.cells;
  const seen = ws.seen;
  let n = 1;
  cells[0] = s;
  seen[s] = 1;
  for (let i = 0; i < n; i++) {
    const c = cells[i];
    const x = c % W;
    const y = (c / W) | 0;
    for (let d = 0; d < 4; d++) {
      const X = x + NB_DX[d];
      const Y = y + NB_DY[d];
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const m = Y * W + X;
      if (!seen[m] && E[m] - e0[m] >= SPINE_LIFT && !avoid[m]) {
        seen[m] = 1;
        cells[n++] = m;
      }
    }
  }
  return n;
}

// The belt's centre (mx, my), its highest cell, and its long axis (ax, ay), into the record b.
function spine_axis(cells, n, E, W, b) {
  let mx = 0;
  let my = 0;
  let top = -1e9;
  for (let i = 0; i < n; i++) {
    const c = cells[i];
    mx += c % W;
    my += (c / W) | 0;
    top = Math.max(top, E[c]);
  }
  mx /= n;
  my /= n;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const c = cells[i];
    const dx = (c % W) - mx;
    const dy = ((c / W) | 0) - my;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  const dq = Math.sqrt(((sxx - syy) / 2) * ((sxx - syy) / 2) + sxy * sxy);
  const l1 = (sxx + syy) / 2 + dq;
  const vx = l1 - syy;
  const vy = sxy;
  const vn = Math.sqrt(vx * vx + vy * vy);
  b.mx = mx;
  b.my = my;
  b.top = top;
  b.ax = vn < 1e-9 ? 1 : vx / vn;
  b.ay = vn < 1e-9 ? 0 : vy / vn;
}

// The belt's long-axis extent and the line's centre (cx, cy), its half length, half width and its floor, into b.
function spine_extent(cells, n, e0, W, b) {
  let t0 = 0;
  let t1 = 0;
  for (let i = 0; i < n; i++) {
    const c = cells[i];
    const t = ((c % W) - b.mx) * b.ax + (((c / W) | 0) - b.my) * b.ay;
    t0 = Math.min(t0, t);
    t1 = Math.max(t1, t);
  }
  b.half = Math.max((t1 - t0) / 2 * SPINE_LENGTHEN, 4);
  const tc = (t0 + t1) / 2;
  b.cx = b.mx + b.ax * tc;
  b.cy = b.my + b.ay * tc;
  b.hw = Math.max(1.0, Math.sqrt(n / SPINE_RATIO) / 2);
  b.floor = e0[num_round(b.cy) * W + num_round(b.cx)] + SPINE_LIFT + 0.03;
}

// A ridge line from (px, py) along (dx, dy) for len cells: the crest `peak` at the start falls to the floor at the far end; across it the
// ground falls away steeply past SPINE_HALF.
function spine_lay(out, b, W, H, px, py, dx, dy, len, peak, both) {
  const floor = b.floor;
  for (let t = both ? -len : 0; t <= len; t += 0.5) {
    for (let o = -SPINE_HALF - 2; o <= SPINE_HALF + 2; o += 0.5) {
      const X = num_round(px + dx * t - dy * o);
      const Y = num_round(py + dy * t + dx * o);
      if (X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1) continue;
      const c = Y * W + X;
      const v = floor + (peak - floor) * (1 - Math.abs(t) / len) - SPINE_ACROSS * Math.max(0, Math.abs(o) - SPINE_HALF);
      if (v > out[c]) out[c] = v;
    }
  }
}

// The belt's cells further than hw from the spine line fall to just under the range line.
function spine_draw_in(cells, n, out, b, W) {
  for (let i = 0; i < n; i++) {
    const c = cells[i];
    const p = Math.abs(-((c % W) - b.cx) * b.ay + (((c / W) | 0) - b.cy) * b.ax);
    if (p > b.hw) {
      const v = b.floor - 0.15 - SPINE_FALL * (p - b.hw);
      if (v < out[c]) out[c] = v;
    }
  }
}

// Spurs: short branches off the spine at a slant (one radian), falling away from the crest.
function spine_spurs(out, b, W, H) {
  const ca = 0.5403023058681398;
  for (let k = 0; k < SPINE_SPURS; k++) {
    const f = (k + 0.5) / SPINE_SPURS * 2 - 1;
    const side = k % 2 ? 1 : -1;
    const bx = b.cx + b.ax * b.half * f * 0.5;
    const by = b.cy + b.ay * b.half * f * 0.5;
    const sa = side * 0.8414709848078965;
    const peak = b.floor + (b.top - b.floor) * (1 - Math.abs(f)) * 0.8;
    spine_lay(out, b, W, H, bx, by, b.ax * ca - b.ay * sa, b.ax * sa + b.ay * ca, SPINE_SPUR_LEN, peak, false);
  }
}

// The reference's spineRanges: out gets E with each range (a group of SPINE_MIN cells or more over the raising height e0) drawn in to a
// spine with spurs; avoid is a byte a cell.
export function shape_spine(ws, E, e0, avoid, W, H, out) {
  const N = W * H;
  const b = { mx: 0, my: 0, top: 0, ax: 0, ay: 0, half: 0, cx: 0, cy: 0, hw: 0, floor: 0 };
  for (let c = 0; c < N; c++) out[c] = E[c];
  ws.seen.fill(0, 0, N);
  for (let s = 0; s < N; s++) {
    if (ws.seen[s] || E[s] - e0[s] < SPINE_LIFT || avoid[s]) continue;
    const n = spine_group(ws, E, e0, avoid, s, W, H);
    if (n < SPINE_MIN) continue;
    spine_axis(ws.cells, n, E, W, b);
    spine_extent(ws.cells, n, e0, W, b);
    spine_draw_in(ws.cells, n, out, b, W);
    spine_lay(out, b, W, H, b.cx, b.cy, b.ax, b.ay, b.half, b.top, true);
    spine_spurs(out, b, W, H);
  }
}
