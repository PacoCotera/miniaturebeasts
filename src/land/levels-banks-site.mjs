// The earth bank's site on a part (gen7/levels.mjs:997-1016, 1081-1089: bankSiteAt, siteOn): the way up's 2 columns on the contour on the
// lip
// row, the other 4 within a row of it, 6 wide raised above and low below (the stair rule's test, read on the part's own field), no water,
// off
// every stair site.
//   bank_site_arrays(V)
//   bank_site_at(V, x0, ly, loose)       the site at x0 (first column) and lip row ly (world tiles) is good
//   bank_site_on(V, id, box)             the first site on the part's south faces inside the box [x0, y0, x1, y1] (the closed land the bank
//                                        is for): V.bsite = [x0, ly, loose]; 1 when there is one
import { CW, CH, WTW, WTH } from './levels-k.mjs';
import { land_wet_flag } from './levels-probe.mjs';
import { raster_foot_room } from './levels-raster-pat.mjs';
import { SITE_W, SITE_UP, NAT_FOOT, NAT_PART, NB4X, NB4Y } from './levels-window-k.mjs';
import { hset_new, hset_reset, hset_has, hset_add } from './levels-window-cmap.mjs';
import { field_at } from './levels-window-field.mjs';
import { site_of, site_raisable_held } from './levels-sites.mjs';
import { bank_runs } from './levels-banks-parts.mjs';

export function bank_site_arrays(V) {
  Object.assign(V, { bsite: new Int32Array(3), bk_qx: new Int32Array(256), bk_qy: new Int32Array(256), hs_bank: hset_new(10) });
}

// The contour test: the six columns as the field has them (loose: the way's two columns, and half the six raised two rows above and low
// three rows below).
function contour_strict(V, x0, ly) {
  const up = SITE_UP + 2;
  const down = raster_foot_room(V.rule.faceRows) + NAT_FOOT - 1;
  for (let c = x0; c < x0 + SITE_W; c++) {
    const e = c === x0 + 2 || c === x0 + 3 ? 0 : 1;
    for (let r = ly - up; r <= ly - e; r++) if (!field_at(V, c, r)) return false;
    for (let r = ly + 1 + e; r <= ly + down; r++) if (field_at(V, c, r)) return false;
  }
  return true;
}

function contour_way(V, x0, ly) {
  for (let c = x0 + 2; c <= x0 + 3; c++) {
    for (let r = ly - 2; r <= ly; r++) if (!field_at(V, c, r)) return false;
    for (let r = ly + 1; r <= ly + 4; r++) if (field_at(V, c, r)) return false;
  }
  return true;
}

function site_contour(V, x0, ly, loose) {
  if (!loose) return contour_strict(V, x0, ly);
  if (!contour_way(V, x0, ly)) return false;
  let hi = 0;
  let lo = 0;
  for (let c = x0; c < x0 + SITE_W; c++) {
    if (field_at(V, c, ly - 2)) hi++;
    if (!field_at(V, c, ly + 3)) lo++;
  }
  return hi >= 3 && lo >= 3;
}

// No water at the foot: the foot rows' middle columns, and the rows down to `down` with a column each side.
function site_dry(V, x0, ly) {
  const foot = raster_foot_room(V.rule.faceRows);
  const down = foot + NAT_FOOT - 1;
  for (let r = ly + 1; r <= ly + foot; r++) for (let c = x0 + 1; c < x0 + SITE_W - 1; c++) if (land_wet_flag(V.L, c, r)) return false;
  for (let r = ly + 1; r <= ly + down; r++) for (let c = x0 - 1; c <= x0 + SITE_W; c++) if (land_wet_flag(V.L, c, r)) return false;
  return true;
}

// The low land under the foot goes on: the field's low part from the foot holds NAT_PART tiles (or reaches the realm's rim).
function site_wide(V, x, y) {
  const hs = V.hs_bank;
  const qx = V.bk_qx;
  const qy = V.bk_qy;
  hset_reset(hs);
  hset_add(hs, y * 8192 + x);
  qx[0] = x;
  qy[0] = y;
  let n = 1;
  for (let k = 0; k < n; k++) {
    if (n >= NAT_PART) return true;
    for (let d = 0; d < 4; d++) {
      const xx = qx[k] + NB4X[d];
      const yy = qy[k] + NB4Y[d];
      if (xx < 0 || yy < 0 || xx >= WTW || yy >= WTH) return true;
      const key = yy * 8192 + xx;
      if (hset_has(hs, key) || field_at(V, xx, yy)) continue;
      hset_add(hs, key);
      qx[n] = xx;
      qy[n] = yy;
      n++;
    }
  }
  return false;
}

// Off every stair site near (a site within SITE_W + 2 columns and the rows between).
function site_off_stairs(V, x0, ly) {
  const foot = raster_foot_room(V.rule.faceRows);
  for (let i = 0; i < V.st_n; i++) {
    if (Math.abs(V.st_x[i] - Math.floor(x0 / CW)) > 2 || Math.abs(V.st_y[i] - Math.floor(ly / CH)) > 2) continue;
    site_of(V, i);
    if (Math.abs(V.st_x0[i] - x0) < SITE_W + 2 && V.st_lip[i] - SITE_UP - 2 < ly + foot + 2 &&
        ly - SITE_UP - 2 < V.st_lip[i] + foot + 2) return false;
  }
  return true;
}

export function bank_site_at(V, x0, ly, loose) {
  if (!site_contour(V, x0, ly, loose)) return false;
  if (!site_raisable_held(V, x0, ly) || !site_dry(V, x0, ly)) return false;
  const down = raster_foot_room(V.rule.faceRows) + NAT_FOOT - 1;
  if (!site_wide(V, x0 + 2, ly + down)) return false;
  return site_off_stairs(V, x0, ly);
}

// The first site, loose or not, on a run of the part's south faces: base the run's middle, lip rows run.y, +1, -1, columns nearest first.
function in_box(box, x0, ly) {
  return x0 >= box[0] - 1 && x0 + SITE_W - 1 <= box[2] + 1 && ly - SITE_UP >= box[1] - 1 && ly <= box[3] + 1;
}

function site_on_run(V, run, loose, box) {
  const base = V.run_x0[run] + ((V.run_n[run] - 2) >> 1) - 2;
  for (let k = 0; k < 3; k++) {
    const ly = V.run_y[run] + (k === 0 ? 0 : k === 1 ? 1 : -1);
    for (let d = 0; d <= 12; d++) {
      for (let s = 1; s >= (d ? -1 : 1); s -= 2) {
        const x0 = base + s * d;
        if (!in_box(box, x0, ly) || !bank_site_at(V, x0, ly, loose)) continue;
        V.bsite[0] = x0;
        V.bsite[1] = ly;
        V.bsite[2] = loose ? 1 : 0;
        return true;
      }
    }
  }
  return false;
}

export function bank_site_on(V, id, box) {
  const n = bank_runs(V, id);
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 0; k < n; k++) {
      const run = V.run_idx[k];
      if (pass === 0 && V.run_n[run] < 4) continue;
      if (site_on_run(V, run, pass === 1, box)) return 1;
    }
  }
  return 0;
}
