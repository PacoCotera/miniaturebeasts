// What a sector holds besides its blocks (reference gen7/place.mjs:1330-1385: secPort, secPt, secStreams, secMarks, and the lines, marks,
// destinations and ramps of sectorOf): the realm's trail and streams at map scale, the bridges and fords, the destinations and the stairs
// that start in a cell, all in world tile coordinates.
// The record of one sector, made once by land_sector_new():
//   cls, lv (Uint8Array 16: the ground class and the level bit of each block, row by row)
//   nl lines, of them n_trails trails first; l_kind[line] (SL_*), l_n[line] (the numbers a line holds: 4 for a trail, 2 to 6 for a stream),
//   l_pts[line * SEC_PTS ...] (x, y pairs: the ports and the bend point, in world tiles; a port stands half a tile into the cell, so the
//   numbers are doubles)
//   nm marks: m_kind (SM_*), m_x, m_y, m_ax (0 across, 1 down)
//   nd destinations: d_kind (the roads' destination kind code, roads-k.mjs ROAD_DEST_WORDS)
//   nr ramps: r_x, r_y (world tiles, doubles), r_hia (1 when the cell is the higher of the two the stair joins)
//   over: what a fixed list refused
// A trail: each neighbour the realm's trails join the cell to is a port; two ports meet at a bend point 3 to 6 tiles off their straight
// line, one or three or more at the cell's hub.
import { RW, RH, clamp } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { dice_start, dice_str, dice_int, dice_end } from '../rules/dice.mjs';
import { port_at } from './region-hash.mjs';
import { land_cell_idx } from './ctx-cells.mjs';
import { PORT_E, PORT_S, PORT_W, PORT_N } from './ctx-k.mjs';
import { L_WATER } from './realm-level-k.mjs';
import {
  SEC_LINES, SEC_PTS, SEC_MARKS, SEC_DESTS, SEC_RAMPS, SEC_ANCHORS, SEC_BEND_MIN, SEC_BEND_SPAN, SEC_BEND_EDGE, SEC_HUB_SPAN, SEC_HUB_OFF,
  SEC_MID_X, SEC_MID_Y, SL_TRAIL, SL_STREAM, SM_BRIDGE, SM_FORD, SEC_NB,
} from './sector-k.mjs';

const KEY_SPAN = 1000;   // the reference's key of a world cell: x * 1000 + y

export function land_sector_new() {
  return {
    cls: new Uint8Array(SEC_NB), lv: new Uint8Array(SEC_NB),
    nl: 0, n_trails: 0, l_kind: new Uint8Array(SEC_LINES), l_n: new Uint8Array(SEC_LINES), l_pts: new Float64Array(SEC_LINES * SEC_PTS),
    nm: 0, m_kind: new Uint8Array(SEC_MARKS), m_x: new Int32Array(SEC_MARKS), m_y: new Int32Array(SEC_MARKS),
    m_ax: new Uint8Array(SEC_MARKS),
    nd: 0, d_kind: new Uint8Array(SEC_DESTS),
    nr: 0, r_x: new Float64Array(SEC_RAMPS), r_y: new Float64Array(SEC_RAMPS), r_hia: new Uint8Array(SEC_RAMPS),
    over: 0,
  };
}

// The scratch of the lines: the neighbour keys, the ports (x, y a port) and the bend point, the two cells of a port (from x, y, to x, y).
export function land_sector_lines_arrays(ctx) {
  ctx.sec_anchor = new Int32Array(SEC_ANCHORS);
  ctx.sec_ports = new Float64Array(SEC_ANCHORS * 2);
  ctx.sec_bend = new Float64Array(2);
  ctx.sec_ends = new Int32Array(4);
}

// The hash of the reference's sector points: hash(seed, 'gen7', word, x, y).
function hash_cell(seed, word, cell_x, cell_y) {
  return dice_end(dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), word), cell_x), cell_y));
}

function ends_set(ctx, from_x, from_y, to_x, to_y) {
  ctx.sec_ends[0] = from_x;
  ctx.sec_ends[1] = from_y;
  ctx.sec_ends[2] = to_x;
  ctx.sec_ends[3] = to_y;
}

// The point where the line between the two neighbouring world cells of ctx.sec_ends crosses their edge (the realm's port: the tile row or
// column both places agree on) into pts at at.
function port_point(ctx, pts, at) {
  const ends = ctx.sec_ends;
  if (ends[1] === ends[3]) {
    const left = Math.min(ends[0], ends[2]);
    pts[at] = (left + 1) * CW;
    pts[at + 1] = ends[1] * CH + port_at(ctx.seed, left, ends[1], false) + 0.5;
    return;
  }
  const top = Math.min(ends[1], ends[3]);
  pts[at] = ends[0] * CW + port_at(ctx.seed, ends[0], top, true) + 0.5;
  pts[at + 1] = (top + 1) * CH;
}

// A new line of the kind into out: its index, or -1 when the list is full.
function line_add(out, kind) {
  if (out.nl === SEC_LINES) {
    out.over++;
    return -1;
  }
  out.l_kind[out.nl] = kind;
  return out.nl++;
}

// The neighbour key of a list's cell, into the sorted keys of ctx.sec_anchor (count of them so far); a key already there is not added.
// Answers the new count.
function note_neighbour(ctx, out, count, cell) {
  const key = (cell % RW) * KEY_SPAN + ((cell / RW) | 0);
  const keys = ctx.sec_anchor;
  let at = 0;
  while (at < count && keys[at] < key) at++;
  if (at < count && keys[at] === key) return count;
  if (count === SEC_ANCHORS) {
    out.over++;
    return count;
  }
  for (let slot = count; slot > at; slot--) keys[slot] = keys[slot - 1];
  keys[at] = key;
  return count + 1;
}

// The neighbours the realm's trails take the cell to, by key (x * 1000 + y) in ascending order into ctx.sec_anchor. Answers how many.
function trail_neighbours(ctx, out, cell) {
  let count = 0;
  for (let hit = ctx.tr_by_start[cell]; hit < ctx.tr_by_start[cell + 1]; hit++) {
    const list = ctx.tr_by_t[hit];
    const place = ctx.tr_by_k[hit];
    const first = ctx.tr_start[list];
    if (place > 0) count = note_neighbour(ctx, out, count, ctx.tr_cells[first + place - 1]);
    if (place + 1 < ctx.tr_count[list]) count = note_neighbour(ctx, out, count, ctx.tr_cells[first + place + 1]);
  }
  return count;
}

// The bend point of the two ports (ctx.sec_ports 0..3), into ctx.sec_bend: 3 to 6 tiles off their straight
// line, clamped to the cell's inside.
function bend_point(ctx, cell_x, cell_y) {
  const ports = ctx.sec_ports;
  const mid_x = (ports[0] + ports[2]) / 2;
  const mid_y = (ports[1] + ports[3]) / 2;
  const horizontal = Math.abs(ports[0] - ports[2]) >= Math.abs(ports[1] - ports[3]);
  const hash = hash_cell(ctx.seed, 'bend', cell_x, cell_y);
  const side = hash & 1 ? 1 : -1;
  const off = SEC_BEND_MIN + ((hash >>> 4) % SEC_BEND_SPAN);
  const near = SEC_BEND_EDGE;
  ctx.sec_bend[0] = clamp(mid_x + (horizontal ? 0 : side * off), cell_x * CW + near, cell_x * CW + CW - near - 1);
  ctx.sec_bend[1] = clamp(mid_y + (horizontal ? side * off : 0), cell_y * CH + near, cell_y * CH + CH - near - 1);
}

// The cell's hub, where one, three or more ports meet.
function hub_point(ctx, cell_x, cell_y) {
  const hash = hash_cell(ctx.seed, 'hub', cell_x, cell_y);
  ctx.sec_bend[0] = cell_x * CW + SEC_MID_X + (hash % SEC_HUB_SPAN) - SEC_HUB_OFF;
  ctx.sec_bend[1] = cell_y * CH + SEC_MID_Y + ((hash >>> 4) % SEC_HUB_SPAN) - SEC_HUB_OFF;
}

// The trail lines of the cell: one from each port to the bend or hub point.
export function sector_trails(ctx, out, cell_x, cell_y) {
  out.n_trails = 0;
  if (cell_x < 0 || cell_x >= RW || cell_y < 0 || cell_y >= RH) return;
  const count = trail_neighbours(ctx, out, cell_y * RW + cell_x);
  if (count === 0) return;
  for (let anchor = 0; anchor < count; anchor++) {
    const key = ctx.sec_anchor[anchor];
    ends_set(ctx, cell_x, cell_y, Math.floor(key / KEY_SPAN), key % KEY_SPAN);
    port_point(ctx, ctx.sec_ports, 2 * anchor);
  }
  if (count === 2) bend_point(ctx, cell_x, cell_y);
  else hub_point(ctx, cell_x, cell_y);
  for (let anchor = 0; anchor < count; anchor++) {
    const line = line_add(out, SL_TRAIL);
    if (line < 0) continue;
    out.l_n[line] = 4;
    out.l_pts[line * SEC_PTS] = ctx.sec_ports[2 * anchor];
    out.l_pts[line * SEC_PTS + 1] = ctx.sec_ports[2 * anchor + 1];
    out.l_pts[line * SEC_PTS + 2] = ctx.sec_bend[0];
    out.l_pts[line * SEC_PTS + 3] = ctx.sec_bend[1];
    out.n_trails++;
  }
}

// The neighbour of the cell on a piece's port side (PORT_*), as the cell next door x and y.
function side_cell(side, cell_x, cell_y, which) {
  if (which === 0) return cell_x + (side === PORT_E ? 1 : side === PORT_W ? -1 : 0);
  return cell_y + (side === PORT_S ? 1 : side === PORT_N ? -1 : 0);
}

// One stream piece of the cell as a line: [port in, bend, port out], a port only where the stream comes from or goes to a neighbour cell.
function stream_line(ctx, out, piece, cell_x, cell_y) {
  const line = line_add(out, SL_STREAM);
  if (line < 0) return;
  const pts = out.l_pts;
  const base = line * SEC_PTS;
  let at = base;
  const side_in = ctx.sp_in_side[piece];
  const side_out = ctx.sp_out_side[piece];
  if (side_in >= 0) {
    ends_set(ctx, side_cell(side_in, cell_x, cell_y, 0), side_cell(side_in, cell_x, cell_y, 1), cell_x, cell_y);
    port_point(ctx, pts, at);
    at += 2;
  }
  pts[at] = cell_x * CW + ctx.sp_bend_x[piece];
  pts[at + 1] = cell_y * CH + ctx.sp_bend_y[piece];
  at += 2;
  if (side_out >= 0) {
    ends_set(ctx, cell_x, cell_y, side_cell(side_out, cell_x, cell_y, 0), side_cell(side_out, cell_x, cell_y, 1));
    port_point(ctx, pts, at);
    at += 2;
  }
  out.l_n[line] = at - base;
}

// The streams' pieces in the cell as lines, in the order the streams run (a stream that comes out of raised land starts at its port in the
// face, not on the land above).
export function sector_streams(ctx, out, cell_x, cell_y) {
  const cell = land_cell_idx(cell_x, cell_y);
  for (let at = ctx.sp_by_start[cell]; at < ctx.sp_by_start[cell + 1]; at++) stream_line(ctx, out, ctx.sp_by[at], cell_x, cell_y);
}

function mark_add(out, kind, cell_x, cell_y, across) {
  if (out.nm === SEC_MARKS) {
    out.over++;
    return;
  }
  out.m_kind[out.nm] = kind;
  out.m_x[out.nm] = cell_x * CW + SEC_MID_X;
  out.m_y[out.nm] = cell_y * CH + SEC_MID_Y;
  out.m_ax[out.nm] = across;
  out.nm++;
}

// The bridges, river fords and trail-over-stream fords of the cell: a bridge for each bridge whose span holds it (axis 0 across, else 1),
// a ford where the realm has a ford on water, and a ford where the trail runs over a stream that no bridge or ford marks.
export function sector_marks(ctx, out, cell_x, cell_y) {
  const cell = cell_y * RW + cell_x;
  for (let bridge = 0; bridge < ctx.tr_nb; bridge++) {
    for (let span = 0; span < ctx.tr_br_n[bridge]; span++) {
      if (ctx.tr_br_cells[bridge * 2 + span] === cell) mark_add(out, SM_BRIDGE, cell_x, cell_y, ctx.tr_br_axis[bridge] === 1 ? 0 : 1);
    }
  }
  const realm = ctx.W.realm;
  if (realm.ford[cell] && realm.land[cell] === L_WATER) mark_add(out, SM_FORD, cell_x, cell_y, 0);
  const streams = ctx.sp_by_start[cell + 1] > ctx.sp_by_start[cell];
  if (streams && ctx.W.R.g.on[cell] && out.nm === 0) mark_add(out, SM_FORD, cell_x, cell_y, 0);
}

// The realm's destinations in the cell, by their kind code, in the realm's order.
export function sector_dest(ctx, out, cell_x, cell_y) {
  const cell = cell_y * RW + cell_x;
  const roads = ctx.W.R;
  for (let at = 0; at < roads.nd; at++) {
    if (roads.d_c[at] !== cell) continue;
    if (out.nd === SEC_DESTS) out.over++;
    else out.d_kind[out.nd++] = roads.d_kind[at];
  }
}

// The stairs that start in the cell (every south stair: the way up is seated beside its port), each at the stair's
// port on the cell's south edge.
export function sector_ramps(ctx, out, cell_x, cell_y) {
  const own = land_cell_idx(cell_x, cell_y);
  const below = land_cell_idx(cell_x, cell_y + 1);
  for (let stair = 0; stair < ctx.st_n; stair++) {
    if (ctx.st_ax[stair] !== cell_x || ctx.st_ay[stair] !== cell_y || ctx.st_south[stair] === 0) continue;
    if (out.nr === SEC_RAMPS) {
      out.over++;
      continue;
    }
    out.r_x[out.nr] = cell_x * CW + ctx.st_port[stair] + 0.5;
    out.r_y[out.nr] = (cell_y + 1) * CH;
    out.r_hia[out.nr] = ctx.lvC[own] > ctx.lvC[below] ? 1 : 0;
    out.nr++;
  }
}
