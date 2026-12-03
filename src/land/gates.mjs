// The gates (reference gen7/place.mjs lines 375-416: openGates; docs/land-maker-port.md, job 5b).
// Views agree: where the map calls the edge between two land cells open or a stair, the land has a way across it. When the tiles of the
// edge hold no run of two that walk on both sides (a thicket mass, a lake), a gate 2 tiles wide is cut at the edge's port and runs
// straight in on each side until it meets ground that walks, at most GATE_DEPTH tiles; what it crosses turns to grass (raised land and
// deep water are never cut). It is a function of the world edge and the tiles round it, so both cells cut the same gate. Every edge
// between two cells of the window is opened, not only the centre's, so a neighbour's window lays the same gates as this one.
//
// The record K, made once by land_gates_new(w, face_rows) for the windows the passes' scratch w (passes-work.mjs) is sized for, holds
// what the three passes leave and read:
//   gate   (Uint8Array W * H) 1 on a tile a gate, a causeway or a gap cut: the gate's record the settling passes keep
//   gaps   (Uint8Array W * H) 1 on a tile of a thicket gap (the reference's `mark`): the list the tools' windowGaps reads
//   w, W, H   the passes' scratch (w.src and w.q are the causeways' and the gaps' copy of the window and queue) and its window's size
//   t, gx0, gy0, ford   the window of the calls being run (land_gates_window sets them): the terrain, its corner in world tiles, and the
//                       water a stream drew, a byte a tile, or null
//   dx, base, line   the edge being opened: dx 1 where the two cells lie side by side, 0 one above the other; base the world tile where
//                    the edge starts along its length (y for side by side, x otherwise); line the first tile across it
//   and the scratch of causeways.mjs and gaps.mjs (their *_arrays functions)
// A window is: land_gates_window, land_open_gates (the gates and the pond causeways), then land_cut_gaps once a round.
import { RW, MW, MH } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { TV_PATH, TV_GRASS } from './terrain-k.mjs';
import { SK_OPEN, SK_STAIR, SIDE_UP, SIDE_RIGHT, SIDE_DOWN, SIDE_LEFT, side_kind } from './edge.mjs';
import { edge_of_step, port_offset } from './region-hash.mjs';
import { land_wide_at } from './ctx-cells.mjs';
import { WIN_X, WIN_Y, HX, HY, GATE_DEPTH } from './gates-k.mjs';
import { gate_walk, gate_put, gate_at, gate_region } from './gates-tiles.mjs';
import { land_causeways_arrays, land_pond_causeways } from './causeways.mjs';
import { land_gaps_arrays } from './gaps.mjs';

export function land_gates_new(w, face_rows) {
  const K = {
    w, W: w.w, H: w.h, gx0: 0, gy0: 0, t: null, ford: null, gate: new Uint8Array(w.w * w.h), gaps: new Uint8Array(w.w * w.h),
    dx: 0, base: 0, line: 0,
  };
  land_causeways_arrays(K);
  land_gaps_arrays(K, face_rows);
  return K;
}

// The window of the calls that follow: the terrain t (changed in place by every pass), its corner at world tile (gx0, gy0), and ford.
export function land_gates_window(K, t, gx0, gy0, ford) {
  K.t = t;
  K.gx0 = gx0;
  K.gy0 = gy0;
  K.ford = ford;
}

function goes(kind) {
  return kind === SK_OPEN || kind === SK_STAIR;
}

// Does a trail of the realm cross the edge from cell (cx, cy) to its neighbour (nx, ny)?
function trail_edge(C, cx, cy, nx, ny) {
  const c = cy * RW + cx;
  const n = ny * RW + nx;
  for (let e = C.tr_by_start[c]; e < C.tr_by_start[c + 1]; e++) {
    const list = C.tr_by_t[e];
    const k = C.tr_by_k[e];
    const first = C.tr_start[list];
    if (k > 0 && C.tr_cells[first + k - 1] === n) return true;
    if (k + 1 < C.tr_count[list] && C.tr_cells[first + k + 1] === n) return true;
  }
  return false;
}

// ---- the tiles of the edge: pos across it (from the line), r along it ----

function across_walks(K, pos, r) {
  return K.dx ? gate_walk(K, K.t, pos, r) : gate_walk(K, K.t, r, pos);
}

function across_put(K, pos, r, ground) {
  return K.dx ? gate_put(K, pos, r, ground) : gate_put(K, r, pos, ground);
}

function across_at(K, pos, r) {
  return K.dx ? gate_at(K, K.t, pos, r) : gate_at(K, K.t, r, pos);
}

// The tile pair k along the edge: one tile each side of the line, both walking.
function pair_walks(K, k) {
  return across_walks(K, K.line - 1, K.base + k) && across_walks(K, K.line, K.base + k);
}

// Is there a run of two walking pairs along the edge of `len` tiles?
function edge_has_run(K, len) {
  let run = 0;
  for (let k = 0; k < len; k++) {
    run = pair_walks(K, k) ? run + 1 : 0;
    if (run >= 2) return true;
  }
  return false;
}

// Does the edge walk already? It does with a run of two walking pairs; but a ford's trail meets the edge at its port, so a run of walking
// rows elsewhere on the edge does not carry it: its two pairs at the port must walk.
function edge_walks(K, len, off, trail, ford) {
  const has = edge_has_run(K, len);
  if (trail && has && ford) return pair_walks(K, off) && pair_walks(K, off + 1);
  return has;
}

// ---- the gate ----

// A trail's gate has a tile of grass each side of its path, so the path meets grass only.
function put_sides(K, pos, row) {
  if (across_at(K, pos, row - 1) !== TV_PATH) across_put(K, pos, row - 1, TV_GRASS);
  if (across_at(K, pos, row + 2) !== TV_PATH) across_put(K, pos, row + 2, TV_GRASS);
}

// Cuts the gate on one side of the edge (side -1: back into the cell A, 0: on into the cell B): the two rows from `row` on, from the
// line outwards until the ground walks.
function cut_side(K, row, trail, side) {
  const ground = trail ? TV_PATH : TV_GRASS;
  for (let d = 0; d < GATE_DEPTH; d++) {
    const pos = side === -1 ? K.line - 1 - d : K.line + d;
    if (across_walks(K, pos, row) && across_walks(K, pos, row + 1)) break;
    across_put(K, pos, row, ground);
    across_put(K, pos, row + 1, ground);
    if (trail) put_sides(K, pos, row);
  }
}

// Is the edge from cell a to cell b of the region G open on the map from either cell's side?
function map_opens(G, a, b, dx) {
  return goes(side_kind(G, a, dx ? SIDE_RIGHT : SIDE_DOWN)) || goes(side_kind(G, b, dx ? SIDE_LEFT : SIDE_UP));
}

// The region both cells are in, null where they are in two, or either is wide water (no ground to walk: no gate is cut across it).
function edge_region(C, cx, cy, nx, ny) {
  const G = gate_region(C, cx, cy);
  if (G === null || G !== gate_region(C, nx, ny)) return null;
  return land_wide_at(C, cx, cy) || land_wide_at(C, nx, ny) ? null : G;
}

// The edge from cell (cx, cy) to (cx + dx, cy + 1 - dx): opened if the map calls it open and the tiles of it do not walk.
function open_edge(C, K, cx, cy, dx) {
  const nx = cx + dx;
  const ny = cy + 1 - dx;
  const G = edge_region(C, cx, cy, nx, ny);
  if (G === null) return;
  const a = (cy % MH) * MW + (cx % MW);
  const b = (ny % MH) * MW + (nx % MW);
  if (!map_opens(G, a, b, dx)) return;
  K.dx = dx;
  K.base = dx ? cy * CH : cx * CW;
  K.line = dx ? nx * CW : ny * CH;
  const off = port_offset(C.seed, G.ax, G.ay, edge_of_step(a, b));
  const trail = trail_edge(C, cx, cy, nx, ny);
  if (edge_walks(K, dx ? CH : CW, off, trail, G.ford[a] !== 0 || G.ford[b] !== 0)) return;
  cut_side(K, K.base + off, trail, -1);
  cut_side(K, K.base + off, trail, 0);
}

// The gates of the window of the cell (X, Y) (the window set by land_gates_window). Clears K.gate and K.gaps, opens the gates, then cuts
// the pond causeways. Returns K.gate.
export function land_open_gates(C, K, X, Y) {
  K.gate.fill(0);
  K.gaps.fill(0);
  for (let j = 0; j < WIN_Y - 1; j++) {
    for (let i = 0; i < WIN_X - 1; i++) {
      open_edge(C, K, X - HX + i, Y - HY + j, 1);
      open_edge(C, K, X - HX + i, Y - HY + j, 0);
    }
  }
  land_pond_causeways(C, K, X, Y);
  return K.gate;
}
