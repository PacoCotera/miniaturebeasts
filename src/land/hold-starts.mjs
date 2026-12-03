// The starts of a seed and the strike mark within one cell of each (reference
// gen7/hold.mjs:51-82: startsOf, hostOf, hostsStrike, isStartCell).
//   land_starts_new()                the record ST, made once: the starts of the last seed and the cell that hosts each one's mark
//   land_starts(C, ST)               the starts of the seed C holds (every region's spawn cells, by region then spawn), made once a seed
//   land_is_start(C, ST, X, Y)       1 when the world cell (X, Y) is a start
//   land_host(C, ST, i)              the host cell of the start i into ST.host_x, ST.host_y (made when first asked)
//   land_hosts_strike(C, ST, X, Y)   1 when the cell is the host of the strike mark guaranteed to a start within one cell of it
//   land_bare(C, X, Y)               the bare tiles (sand, scree, leaf
//     litter, path, raised land) of a cell's own tiles: where strike marks lie
// The host of a start: the cell of its 3 x 3 with the most bare ground (the start's own on a tie), found when first asked and kept in the
// start's own slot. Only a cell the Probe can walk to is named: inside the start's region, reached from the start by steps over open or
// ramp sides within one cell of it (the walk's own reach, no partner skill).
import { MW, MH, ATLAS } from './realm-k.mjs';
import { L_WATER } from './realm-level-k.mjs';
import { NC, SIDE_DX, SIDE_DY, BANK_NONE, can_step_in } from './edge.mjs';
import { CW, CH } from './levels-k.mjs';
import { land_cell } from './cell.mjs';
import { START_CAP, HOST_OWN_BARE, BARE_TERRAIN } from './hold-k.mjs';

export function land_starts_new() {
  return {
    seed: -1, n: 0, X: new Int32Array(START_CAP), Y: new Int32Array(START_CAP), r: new Int32Array(START_CAP),
    host_x: new Int32Array(START_CAP), host_y: new Int32Array(START_CAP), host_ok: new Uint8Array(START_CAP),
    seen: new Uint8Array(NC), q: new Int32Array(NC),
  };
}

export function land_starts(C, ST) {
  if (ST.seed === C.seed) return;
  ST.n = 0;
  for (let r = 0; r < ATLAS * ATLAS; r++) {
    const G = C.W.regions[r];
    for (let i = 0; i < G.nsp; i++) {
      const c = G.spawns[i];
      ST.X[ST.n] = G.ax * MW + (c % MW);
      ST.Y[ST.n] = G.ay * MH + ((c / MW) | 0);
      ST.r[ST.n] = r;
      ST.n++;
    }
  }
  ST.host_ok.fill(0);
  ST.seed = C.seed;
}

export function land_is_start(C, ST, X, Y) {
  land_starts(C, ST);
  for (let i = 0; i < ST.n; i++) {
    if (ST.X[i] === X && ST.Y[i] === Y) return 1;
  }
  return 0;
}

// The bare tiles of the cell (X, Y).
export function land_bare(C, X, Y) {
  const c = land_cell(C, X, Y);
  let n = 0;
  for (let y = 1; y <= CH; y++) {
    for (let x = 1; x <= CW; x++) n += BARE_TERRAIN[c.terrain[y * c.w + x]];
  }
  return n;
}

// The cells the start i reaches by steps, within one cell of it, in the order they are found: into ST.q, answers their count.
function reach_of(ST, G, c0) {
  const x0 = c0 % MW;
  const y0 = (c0 / MW) | 0;
  ST.seen.fill(0);
  ST.seen[c0] = 1;
  ST.q[0] = c0;
  let tail = 1;
  for (let head = 0; head < tail; head++) {
    const c = ST.q[head];
    for (let dir = 0; dir < 4; dir++) {
      const d = reach_next(ST, G, c, dir, x0, y0);
      if (d < 0) continue;
      ST.seen[d] = 1;
      ST.q[tail++] = d;
    }
  }
  return tail;
}

// The cell one step from c in dir that the start at (x0, y0) reaches and has not yet seen, or -1.
function reach_next(ST, G, c, dir, x0, y0) {
  const X = (c % MW) + SIDE_DX[dir];
  const Y = ((c / MW) | 0) + SIDE_DY[dir];
  if (X < 0 || Y < 0 || X >= MW || Y >= MH || Math.max(Math.abs(X - x0), Math.abs(Y - y0)) > 1) return -1;
  const d = Y * MW + X;
  if (ST.seen[d] === 1 || G.island[d] === 1 || !can_step_in(G, c, dir, 0, BANK_NONE)) return -1;
  return d;
}

// The host of the start i, into ST.host_x and ST.host_y: the start's own cell hosts the mark
// when it has ground enough for one (a mark in the first place, not a search of the next).
export function land_host(C, ST, i) {
  if (ST.host_ok[i] === 1) return;
  const G = C.W.regions[ST.r[i]];
  const c0 = (ST.Y[i] % MH) * MW + (ST.X[i] % MW);
  const reached = reach_of(ST, G, c0);
  const own = G.land[c0] !== L_WATER && G.island[c0] === 0 ? land_bare(C, ST.X[i], ST.Y[i]) : -1;
  let bn = own >= HOST_OWN_BARE ? Infinity : own * 1.01;
  let bx = ST.X[i];
  let by = ST.Y[i];
  for (let k = 1; k < reached; k++) {
    const d = ST.q[k];
    if (G.land[d] === L_WATER) continue;
    const X = ST.X[i] + (d % MW) - (c0 % MW);
    const Y = ST.Y[i] + ((d / MW) | 0) - ((c0 / MW) | 0);
    const n = land_bare(C, X, Y);
    if (n > bn) {
      bn = n;
      bx = X;
      by = Y;
    }
  }
  ST.host_x[i] = bx;
  ST.host_y[i] = by;
  ST.host_ok[i] = 1;
}

export function land_hosts_strike(C, ST, X, Y) {
  land_starts(C, ST);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      for (let i = 0; i < ST.n; i++) {
        if (ST.X[i] !== X + dx || ST.Y[i] !== Y + dy) continue;
        land_host(C, ST, i);
        if (ST.host_x[i] === X && ST.host_y[i] === Y) return 1;
      }
    }
  }
  return 0;
}
