// The stairs' held sites (gen7/levels.mjs:782-861): a stair of the realm on the edge between the cell (X, Y) and the one south of it gets
// its site before the passes: 6 columns held, the lip row and 4 rows above raised, the foot rows below low; the way up takes the middle 2.
// The site is made from the field only (the contour the threshold draws, water held low), so every window finds the same one.
//   sites_arrays(V)           the tables and scratch this module owns
//   sites_set(V, stairs, n)   the realm's stairs [{ X, Y, port }] in the reference's Map order (a later stair on the same edge replaces
//                             the earlier one in its place)
//   site_of(V, i)             makes stair i's site (once): V.st_x0[i], V.st_lip[i] (world tiles), V.st_ok[i] = 1 when one was found
//   site_seen(...)            whether every window the seam compares on the cells an edit touches shows it whole
//   site_wet(V, x, y)         the raw wet flag of a world tile
import { CW, CH, CELL_TILES, RAISE_OFF } from './levels-k.mjs';
import { land_inland } from './levels-coast.mjs';
import { land_q_cell, land_wet_cell, STAIRS_MAX } from './levels-field.mjs';
import { raster_foot_room } from './levels-raster-pat.mjs';
import { land_wet_flag } from './levels-probe.mjs';
import { SITE_W, SITE_UP, NAT_FOOT, NAT_PART, NAT_DEEP, STAIR_RIM, STAIR_REACH, NB4X, NB4Y } from './levels-window-k.mjs';
import { hset_new, hset_reset, hset_has, hset_add } from './levels-window-cmap.mjs';
import { field_at } from './levels-window-field.mjs';

const NAT_MARGIN = 16;

export function sites_arrays(V) {
  const rad = V.rule.smooth | 0;
  const up = SITE_UP + 2;
  const foot = raster_foot_room(V.rule.faceRows);
  const bw = 3 * CW - SITE_W - 4 + SITE_W + 2 * rad + 2 * NAT_MARGIN + 2;
  const bh = CH + NAT_DEEP - 10 + foot + NAT_FOOT + up + 2 * rad + 2 * NAT_MARGIN + 4;
  Object.assign(V, {
    st_n: 0, st_x: new Int32Array(STAIRS_MAX), st_y: new Int32Array(STAIRS_MAX), st_port: new Int32Array(STAIRS_MAX),
    st_lip: new Int32Array(STAIRS_MAX), st_x0: new Int32Array(STAIRS_MAX), st_ok: new Uint8Array(STAIRS_MAX),
        st_made: new Uint8Array(STAIRS_MAX),
    qa: new Int32Array(2 * CELL_TILES), nat_s: new Int8Array(bw * bh), nat: new Int32Array(8), nat_qx: new Int32Array(256),
        nat_qy: new Int32Array(256), hs_nat: hset_new(10),
  });
}

// The realm's stairs, deduplicated by their edge as the reference's Map keyed X * 1000 + Y does.
export function sites_set(V, stairs, n) {
  V.st_n = 0;
  V.st_made.fill(0);
  V.st_ok.fill(0);
  for (let k = 0; k < n; k++) {
    let at = -1;
    for (let i = 0; i < V.st_n && at < 0; i++) if (V.st_x[i] === stairs[k].X && V.st_y[i] === stairs[k].Y) at = i;
    if (at < 0) at = V.st_n++;
    V.st_x[at] = stairs[k].X;
    V.st_y[at] = stairs[k].Y;
    V.st_port[at] = stairs[k].port;
  }
}

// The stair at the edge (X, Y), or -1.
export function site_find(V, X, Y) {
  for (let i = 0; i < V.st_n; i++) if (V.st_x[i] === X && V.st_y[i] === Y) return i;
  return -1;
}

export function site_wet(V, x, y) {
  const cx = Math.floor(x / CW);
  const cy = Math.floor(y / CH);
  return V.L.wet[land_wet_cell(V.L, cx, cy) + (y - cy * CH) * CW + x - cx * CW];
}

// A tile the site may not stand on: water in its 3 x 3, or the coast's band.
function site_held(V, x, y) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (site_wet(V, x + dx, y + dy)) return true;
  return land_inland(x, y) < RAISE_OFF + 1;
}

// The site at x0 with its lip row lip keeps off water: the raised rows hold no held tile, the foot no water.
function site_clear(V, x0, lip) {
  for (let y = lip - SITE_UP; y <= lip; y++) for (let x = x0 - 1; x < x0 + SITE_W + 1; x++) if (site_held(V, x, y)) return false;
  const foot = raster_foot_room(V.rule.faceRows);
  for (let y = lip + 1; y <= lip + foot; y++) for (let x = x0 + 1; x < x0 + SITE_W - 1; x++) if (site_wet(V, x, y)) return false;
  return true;
}

// The field q of stair i's upper cell and the one below, at (x, y) in the two cells; NaN beyond them (the reference's undefined).
function qa_at(V, x, y) {
  if (x < 0 || x >= CW || y < 0 || y >= 2 * CH) return NaN;
  return V.qa[y * CW + x];
}

function site_qcells(V, i) {
  const a = land_q_cell(V.L, V.st_x[i], V.st_y[i]);
  V.qa.set(V.L.q.subarray(a, a + CELL_TILES), 0);
  const b = land_q_cell(V.L, V.st_x[i], V.st_y[i] + 1);
  V.qa.set(V.L.q.subarray(b, b + CELL_TILES), CELL_TILES);
}

// The lip row: where the field falls under the threshold going south on both middle columns, nearest the cell edge; else below the upper
// cell's middle.
function lip_at(V, tx, y) {
  if (!(qa_at(V, tx, y) >= 0 && qa_at(V, tx + 1, y) >= 0)) return false;
  return qa_at(V, tx, y + 1) < 0 || qa_at(V, tx + 1, y + 1) < 0;
}

function site_lip(V, tx) {
  for (let d = 0; d <= 12; d++) {
    for (let s = 1; s >= (d ? -1 : 1); s -= 2) {
      const y = CH - 1 + s * d;
      if (y >= 10 && y <= CH + 5 && lip_at(V, tx, y)) return y;
    }
  }
  let y = CH >> 1;
  for (; y < 2 * CH; y++) if (qa_at(V, tx, y) < 0 || qa_at(V, tx + 1, y) < 0) break;
  return y - 1;
}

// ---- the natural site (the field's own contour) ----

// The terraced field at a world tile, read through the box the natural site searches (kept: 1 raised, 0 low, -1 not read).
function nat_up1(V, gx, gy) {
  const N = V.nat;
  const k = (gy - N[1]) * N[2] + gx - N[0];
  const v = V.nat_s[k];
  if (v >= 0) return v;
  return (V.nat_s[k] = field_at(V, gx, gy));
}

// The low land under the foot (v 0) and the raised land over the top (v 1) go on: the field's part holds NAT_PART tiles or reaches the
// box's rim.
function nat_wide(V, x, y, v) {
  const N = V.nat;
  const rad = V.rule.smooth | 0;
  const hs = V.hs_nat;
  const qx = V.nat_qx;
  const qy = V.nat_qy;
  hset_reset(hs);
  hset_add(hs, y * 4096 + x);
  qx[0] = x;
  qy[0] = y;
  let n = 1;
  for (let k = 0; k < n; k++) {
    if (n >= NAT_PART) return true;
    for (let d = 0; d < 4; d++) {
      const xx = qx[k] + NB4X[d];
      const yy = qy[k] + NB4Y[d];
      if (xx - rad < N[0] + rad || yy - rad < N[1] + rad || xx + rad >= N[0] + N[2] - rad || yy + rad >= N[1] + N[3] - rad) return true;
      const key = yy * 4096 + xx;
      if (hset_has(hs, key) || nat_up1(V, xx, yy) !== v) continue;
      hset_add(hs, key);
      qx[n] = xx;
      qy[n] = yy;
      n++;
    }
  }
  return false;
}

// The site at (x0, ly) as the field draws it: the way up's 2 columns on the contour on the lip row, the other 4 within a row of it
// (loose: as
// the field has them); 6 wide raised above and low below, no water at the foot, clear, and the land above and below goes on.
function nat_cols(V, x0, ly, loose, up, down) {
  for (let c = x0; c < x0 + SITE_W; c++) {
    const way = c === x0 + 2 || c === x0 + 3;
    const e = way ? 0 : 1;
    if (loose && !way) continue;
    for (let r = ly - up; r <= ly - e; r++) if (!nat_up1(V, c, r)) return false;
    for (let r = ly + 1 + e; r <= ly + down; r++) if (nat_up1(V, c, r)) return false;
  }
  return true;
}

function nat_dry(V, x0, ly, down) {
  for (let r = ly + 1; r <= ly + down; r++) for (let c = x0 - 1; c <= x0 + SITE_W; c++) if (site_wet(V, c, r)) return false;
  return true;
}

function nat_ok(V, x0, ly, loose) {
  const up = SITE_UP + 2;
  const down = raster_foot_room(V.rule.faceRows) + NAT_FOOT - 1;
  if (!nat_cols(V, x0, ly, loose, up, down) || !nat_dry(V, x0, ly, down)) return false;
  return site_clear(V, x0, ly) && nat_wide(V, x0 + 2, ly + down, 0) && nat_wide(V, x0 + 2, ly - up, 1);
}

// The natural site of stair i: V.nat[4] = x0, V.nat[5] = lip; 1 when there is one.
function site_natural(V, i) {
  const rad = V.rule.smooth | 0;
  const foot = raster_foot_room(V.rule.faceRows);
  const up = SITE_UP + 2;
  const down = foot + NAT_FOOT - 1;
  const X = V.st_x[i];
  const Y = V.st_y[i];
  const xa = (X - 1) * CW + 2;
  const xb = (X + 2) * CW - SITE_W - 2;
  const ya = Y * CH + 10;
  const yb = (Y + 1) * CH + NAT_DEEP;
  const N = V.nat;
  N[0] = xa - rad - NAT_MARGIN;
  N[1] = ya - up - rad - NAT_MARGIN;
  N[2] = xb + SITE_W + rad + NAT_MARGIN - N[0];
  N[3] = yb + down + 1 + rad + NAT_MARGIN - N[1];
  V.nat_s.fill(-1, 0, N[2] * N[3]);
  const base = X * CW + V.st_port[i] - 2;
  for (let pass = 0; pass < 2; pass++) {
    for (let d = 0; base + d <= xb || base - d >= xa; d++) {
      for (let s = 1; s >= (d ? -1 : 1); s -= 2) {
        const x0 = base + s * d;
        if (x0 >= xa && x0 <= xb && nat_column(V, i, x0, ya, yb, pass === 1)) return 1;
      }
    }
  }
  return 0;
}

// The lip rows of the column x0, nearest the cell's last row first; the first that fits is kept in V.nat.
function nat_column(V, i, x0, ya, yb, loose) {
  for (let d = 0; d <= 22; d++) {
    for (let s = 1; s >= (d ? -1 : 1); s -= 2) {
      const y = V.st_y[i] * CH + CH - 1 + s * d;
      if (y < ya || y > yb || !nat_ok(V, x0, y, loose)) continue;
      V.nat[4] = x0;
      V.nat[5] = y;
      return true;
    }
  }
  return false;
}

// ---- the fallback: a clear site near the port ----

// The columns of the site over the field: hi raised two rows above the lip, lo low three rows below it, 3 or more of each.
function site_straight(V, X, lr, x0) {
  let hi = 0;
  let lo = 0;
  for (let c = x0 - X * CW; c < x0 - X * CW + SITE_W; c++) {
    if (qa_at(V, c, lr - 2) >= 0) hi++;
    if (qa_at(V, c, lr + 3) < 0) lo++;
  }
  return hi >= 3 && lo >= 3;
}

// Room at the foot: under the foot rows 3 rows of walkable low ground across the way up's 2 columns and 1 each side, no water.
function site_room(V, X, Y, lip, x0) {
  const lr = lip - Y * CH + V.rule.faceRows + 1;
  for (let r = lr + 1; r <= lr + 3; r++) {
    for (let c = x0 - X * CW + 1; c <= x0 - X * CW + SITE_W - 2; c++) {
      if (qa_at(V, c, r) >= 0) return false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (site_wet(V, X * CW + c + dx, Y * CH + r + dy)) return false;
    }
  }
  return true;
}

// The site of stair i at x0 is good for this try (strict: straight over the field; room: room at the foot).
function fallback_fits(V, i, x0, strict, room) {
  const X = V.st_x[i];
  const Y = V.st_y[i];
  const lip = V.st_lip[i];
  if (x0 < X * CW + 2 || x0 > X * CW + CW - SITE_W - 2) return false;
  if (strict && !site_straight(V, X, lip - Y * CH, x0)) return false;
  return site_clear(V, x0, lip) && !(room && !site_room(V, X, Y, lip, x0));
}

function site_fallback(V, i) {
  const base = V.st_x0[i];
  for (let room = 1; room >= 0; room--) {
    for (let strict = 1; strict >= 0; strict--) {
      for (let d = 0; d <= 11; d++) {
        for (let s = 1; s >= (d ? -1 : 1); s -= 2) {
          if (!fallback_fits(V, i, base + s * d, strict, room)) continue;
          V.st_x0[i] = base + s * d;
          V.st_ok[i] = 1;
          return;
        }
      }
    }
  }
}

// Stair i's site, made once: its first column x0 and lip row (world tiles) and whether one was found.
export function site_of(V, i) {
  if (V.st_made[i]) return;
  V.st_made[i] = 1;
  const X = V.st_x[i];
  const Y = V.st_y[i];
  site_qcells(V, i);
  const lip = site_lip(V, V.st_port[i]);
  V.st_lip[i] = Y * CH + Math.max(10, Math.min(CH + 6, lip));
  V.st_x0[i] = X * CW + V.st_port[i] - 2;
  if (site_natural(V, i)) {
    V.st_x0[i] = V.nat[4];
    V.st_lip[i] = V.nat[5];
    V.st_ok[i] = 1;
    return;
  }
  site_fallback(V, i);
}

// The tile the land holds low: water in its 3 x 3 (the rule's own hold) or the coast's band.
function held_tile(V, gx, gy) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (land_wet_flag(V.L, gx + dx, gy + dy)) return true;
  return land_inland(gx, gy) < RAISE_OFF + 1;
}

// A site at (lx, ly) in world tiles whose raised rows hold no held tile (the reference's raisableSite).
export function site_raisable_held(V, lx, ly) {
  for (let y = ly - SITE_UP; y <= ly; y++) for (let x = lx; x < lx + SITE_W; x++) if (held_tile(V, x, y)) return false;
  return true;
}

// A pocket stair's site is made only where every tile it holds raised may be raised.
export function site_raisable(noRaise, W, lx, ly) {
  for (let y = ly - SITE_UP; y <= ly; y++) for (let x = lx; x < lx + SITE_W; x++) if (noRaise[y * W + x]) return false;
  return true;
}

// Whether every window the seam compares on the cells an edit touches shows the part (box cb) and the edit (box e) whole: the windows
// centred on the cells' neighbours span cells c - WR .. c + WR and the part, with 6 tiles, lies STAIR_RIM tiles in from each one's rim.
export function site_seen(gx0, gy0, WR, cb, e) {
  const fx0 = gx0 + Math.min(cb[0], e[0]) - 6;
  const fx1 = gx0 + Math.max(cb[2], e[2]) + 6;
  const fy0 = gy0 + Math.min(cb[1], e[1]) - 6;
  const fy1 = gy0 + Math.max(cb[3], e[3]) + 6;
  const cx0 = Math.floor((gx0 + e[0] - STAIR_REACH) / CW);
  const cx1 = Math.floor((gx0 + e[2] + STAIR_REACH) / CW);
  const cy0 = Math.floor((gy0 + e[1] - STAIR_REACH) / CH);
  const cy1 = Math.floor((gy0 + e[3] + STAIR_REACH) / CH);
  return fx0 >= (cx1 + 1 - WR) * CW + STAIR_RIM && fx1 <= (cx0 + WR) * CW - 1 - STAIR_RIM
    && fy0 >= (cy1 + 1 - WR) * CH + STAIR_RIM && fy1 <= (cy0 + WR) * CH - 1 - STAIR_RIM;
}
