// One way up per raised piece per place (gen7/levels.mjs:1116-1158, pieceWays). A piece is a 4-connected part of the terraced field
// inside one
// place; a piece that holds no realm stair's way gets a site on its own south face (6 columns lipped on one row, the rows above raised,
// the foot
// rows low and dry), the way's two columns inside the place. Where the piece reaches the place's south edge and the part goes on across
// it, a
// site within STRADDLE rows below the edge comes first. Read from the field only: the same in every window.
//   piece_arrays(V)        the cache of the cells' lists and the scratch
//   piece_ways(V, X, Y)    the slot of the cell's list in V.pw: V.pw_n[slot] picks, V.pw_x0 / V.pw_lip at slot * PW_MAX + k (world tiles)
import { CW, CH, CELL_TILES } from './levels-k.mjs';
import { land_wet_flag } from './levels-probe.mjs';
import { raster_foot_room } from './levels-raster-pat.mjs';
import { SITE_W, SITE_UP, STRADDLE, NB4X, NB4Y, PW_MAX } from './levels-window-k.mjs';
import { cmap_new, cmap_find, cmap_add, in_realm } from './levels-window-cmap.mjs';
import { field_rf, field_at } from './levels-window-field.mjs';
import { site_of, site_raisable_held } from './levels-sites.mjs';

const BOXES = 64;
const MIN_PIECE = 12;

export function piece_arrays(V) {
  Object.assign(V, {
    pw: cmap_new(V.lim.pw), pw_n: new Int32Array(V.lim.pw + 2),
    pw_x0: new Int32Array((V.lim.pw + 2) * PW_MAX), pw_lip: new Int32Array((V.lim.pw + 2) * PW_MAX),
    pc_lab: new Int32Array(CELL_TILES), pc_q: new Int32Array(CELL_TILES), pc_len: new Int32Array(CELL_TILES),
        pc_has: new Uint8Array(CELL_TILES),
    pc_box: new Int32Array(BOXES * 4), pc_nbox: 0, pc_pick: new Int32Array(2), pc_rf: new Uint8Array(CELL_TILES),
  });
}

// The 4-connected pieces of the cell's field: V.pc_lab (the piece of a tile, -1 none) and V.pc_len (the tiles of each); returns the count.
function piece_label(V, rf) {
  V.pc_lab.fill(-1);
  let count = 0;
  for (let i = 0; i < CELL_TILES; i++) {
    if (rf[i] && V.pc_lab[i] < 0) V.pc_len[count] = label_grow(V, rf, i, count++);
  }
  return count;
}

// Piece `id` grown from tile i: labelled in V.pc_lab; returns its tiles.
function label_grow(V, rf, i, id) {
  const q = V.pc_q;
  const lab = V.pc_lab;
  let n = 1;
  q[0] = i;
  lab[i] = id;
  for (let h = 0; h < n; h++) {
    const x = q[h] % CW;
    const y = (q[h] / CW) | 0;
    for (let d = 0; d < 4; d++) {
      const a = x + NB4X[d];
      const b = y + NB4Y[d];
      if (a < 0 || b < 0 || a >= CW || b >= CH || !rf[b * CW + a] || lab[b * CW + a] >= 0) continue;
      lab[b * CW + a] = id;
      q[n++] = b * CW + a;
    }
  }
  return n;
}

// The pieces the realm's stairs near the cell serve, and the stairs' held rows (boxes the pieces' sites keep off).
function piece_stairs(V, X, Y, x0c, y0c, foot) {
  V.pc_nbox = 0;
  for (let i = 0; i < V.st_n; i++) {
    if (V.st_x[i] < X - 2 || V.st_x[i] > X + 2 || V.st_y[i] < Y - 2 || V.st_y[i] > Y + 1) continue;
    site_of(V, i);
    const b = V.pc_nbox++ * 4;
    V.pc_box[b] = V.st_x0[i];
    V.pc_box[b + 1] = V.st_x0[i] + SITE_W - 1;
    V.pc_box[b + 2] = V.st_lip[i] - SITE_UP;
    V.pc_box[b + 3] = V.st_lip[i] + foot;
    for (let dx = 2; dx <= 3; dx++) stair_serves(V, V.st_x0[i] + dx - x0c, V.st_lip[i] - y0c, x0c, y0c);
  }
}

// The stair's way column x at row y (cell tiles) serves the piece there, or the piece the column ties to below the cell's south edge.
function stair_serves(V, x, y, x0c, y0c) {
  const lab = V.pc_lab;
  if (x < 0 || x >= CW) return;
  if (y >= 0 && y < CH) {
    if (lab[y * CW + x] >= 0) V.pc_has[lab[y * CW + x]] = 1;
  } else if (y >= CH && y <= CH + STRADDLE) {
    const id = lab[(CH - 1) * CW + x];
    if (id >= 0 && column_tied(V, x0c + x, y0c, y)) V.pc_has[id] = 1;
  }
}

// The field is raised in the column from the cell's south edge down to row y.
function column_tied(V, gx, y0c, y) {
  for (let yy = CH; yy <= y; yy++) if (field_at(V, gx, y0c + yy) !== 1) return false;
  return true;
}

// No held row of a realm stair near.
function piece_clear(V, gx, ly, foot) {
  for (let k = 0; k < V.pc_nbox; k++) {
    const b = k * 4;
    if (gx <= V.pc_box[b + 1] && gx + SITE_W - 1 >= V.pc_box[b] && ly + foot >= V.pc_box[b + 2] &&
        ly - SITE_UP <= V.pc_box[b + 3]) return false;
  }
  return true;
}

// A site's test, in tiers: 0 the six columns as the field has them; 1 the way's two columns as the field has them and the four others
// within
// a row of it; 2 the way's two columns as the field has them, the four others whatever the field says.
function col_ok(V, x, ly, e, foot) {
  for (let y = ly - SITE_UP; y <= ly - e; y++) if (!field_at(V, x, y)) return false;
  for (let y = ly + 1 + e; y <= ly + foot; y++) if (field_at(V, x, y)) return false;
  return true;
}

function piece_ok(V, gx, ly, tier, foot) {
  if (!piece_clear(V, gx, ly, foot)) return false;
  for (let x = gx; x < gx + SITE_W; x++) {
    const way = x === gx + 2 || x === gx + 3;
    if ((tier < 2 || way) && !col_ok(V, x, ly, tier === 0 || way ? 0 : 1, foot)) return false;
    if (foot_wet(V, x, ly, foot)) return false;
  }
  return site_raisable_held(V, gx, ly);
}

function foot_wet(V, x, ly, foot) {
  for (let y = ly + 1; y <= ly + foot; y++) if (land_wet_flag(V.L, x, y)) return true;
  return false;
}

// The way's two columns tie the piece to a lip row below the place's south edge: raised tiles from the last row down to ly.
function piece_tied(V, x0c, y0c, tx, ly) {
  for (let y = CH; y <= ly; y++) if (field_at(V, x0c + tx + 2, y0c + y) !== 1 || field_at(V, x0c + tx + 3, y0c + y) !== 1) return false;
  return true;
}

// The first site of the piece id in tier `tier`: its x0 in V.nat[0], its lip in V.nat[1]; 1 when there is one.
function piece_pick(V, id, tier, x0c, y0c, foot) {
  for (let ly = CH; ly <= CH + STRADDLE; ly++) {
    if (pick_row(V, id, tier, x0c, y0c, foot, CH - 1, ly)) return 1;
  }
  for (let y = CH - 1; y >= 0; y--) {
    if (pick_row(V, id, tier, x0c, y0c, foot, y, -1)) return 1;
  }
  return 0;
}

// The way's two columns at tx lie in the piece on row y of the cell.
function way_in(V, id, y, tx) {
  return tx + 2 >= 0 && tx + 3 < CW && V.pc_lab[y * CW + tx + 2] === id && V.pc_lab[y * CW + tx + 3] === id;
}

// One row's picks, from the middle out: the site's lip is on row y of the cell (ly < 0), or below the cell's south edge at row ly, tied
// to the piece by the way's two columns (ly >= 0), the way's two columns taken from row y of the cell.
function pick_row(V, id, tier, x0c, y0c, foot, y, ly) {
  const lip = ly < 0 ? y : ly;
  for (let d = 0; d <= CW; d++) {
    for (let sg = 1; sg >= (d ? -1 : 1); sg -= 2) {
      const tx = (CW >> 1) - 3 + sg * d;
      if (!way_in(V, id, y, tx)) continue;
      if (ly >= 0 && !piece_tied(V, x0c, y0c, tx, ly)) continue;
      if (piece_ok(V, x0c + tx, y0c + lip, tier, foot)) return piece_set(V, x0c + tx, y0c + lip);
    }
  }
  return 0;
}

function piece_set(V, x0, lip) {
  V.pc_pick[0] = x0;
  V.pc_pick[1] = lip;
  return 1;
}

function piece_make(V, X, Y, slot) {
  const x0c = X * CW;
  const y0c = Y * CH;
  const foot = raster_foot_room(V.rule.faceRows);
  const rs = field_rf(V, X, Y);
  for (let i = 0; i < CELL_TILES; i++) V.pc_rf[i] = V.rf_r[rs * CELL_TILES + i];
  const count = piece_label(V, V.pc_rf);
  V.pc_has.fill(0, 0, count);
  piece_stairs(V, X, Y, x0c, y0c, foot);
  let n = 0;
  for (let id = 0; id < count; id++) {
    if (V.pc_has[id] || V.pc_len[id] < MIN_PIECE) continue;
    let found = 0;
    for (let tier = 0; tier < 3 && !found; tier++) found = piece_pick(V, id, tier, x0c, y0c, foot);
    if (!found) continue;
    if (n >= PW_MAX) {
      V.over++;
      continue;
    }
    V.pw_x0[slot * PW_MAX + n] = V.pc_pick[0];
    V.pw_lip[slot * PW_MAX + n] = V.pc_pick[1];
    n++;
  }
  V.pw_n[slot] = n;
}

export function piece_ways(V, X, Y) {
  const hit = cmap_find(V.pw, X, Y);
  if (hit >= 0) return hit;
  const slot = cmap_add(V.pw, X, Y);
  V.pw_n[slot] = 0;
  if (in_realm(X, Y)) piece_make(V, X, Y, slot);
  return slot;
}
