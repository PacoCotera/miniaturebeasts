// Where each kind may stand (the reference's decor.mjs `stands`, `maskedNear`, `pocket`): never on a tile beside water, thicket or the
// cliff's lip, never beside a trail, at a way up or near the Hollow Tree's
// clearing, and only on a plain tile. The places' rings (the mask) keep the scenery off the set pieces: 0 free, 1 nothing tall (trees,
// bushes, tall grass), 2 nothing at all.
import { TERR, FAM_TREES, FAM_ROCKS, FAM_BUSHES, FAM_SWEEPS, DISP, in_map, is_open } from './decor-k.mjs';
import { flags_of, is_foot, extent_clear_world, near9, plain_of, way_zone } from './decor-class.mjs';
import { hollow_near } from './decor-hollow.mjs';

const R5 = 5;
const W5 = 2 * R5 + 1;

// The mask's answer for a tile of a family: does it keep the family off?
function masked_off(D, fi, x, y) {
  const mk = D.L.mask(D.L.rec, x, y);
  return mk === 2 || (mk === 1 && (fi === FAM_TREES || fi === FAM_BUSHES || fi === FAM_SWEEPS));
}

// Can the family's ground stand on the tile's ground?
function ground_ok(fi, t) {
  return is_open(t) || t === TERR.LITTER || (fi === FAM_ROCKS && (t === TERR.SAND || t === TERR.SCREE));
}

// The tall grass's own rule: open ground, plain, off a lip and the Hollow Tree.
function sweeps_stand(D, x, y) {
  return is_open(D.L.g(D.L.rec, x, y)) && plain_of(D, x, y) && !near9(D, x, y, 4) && !hollow_near(D, x, y, false);
}

// The other families' rule: their ground, a clear extent, plain, off water, thicket, a lip and a trail, a way up and the Hollow Tree.
function member_stand(D, fi, x, y) {
  if (!ground_ok(fi, D.L.g(D.L.rec, x, y)) || !extent_clear_world(D, x, y, fi)) return false;
  return plain_of(D, x, y) && !near9(D, x, y, 1) && !near9(D, x, y, 2) && !way_zone(D, x, y) && !hollow_near(D, x, y, fi === FAM_TREES);
}

// May a member of the family stand on the tile? useMask: the places' rings count (a cluster made without them is the count a ring took
// from).
export function stands(D, fi, x, y, useMask) {
  if (!in_map(D.L, x, y) || is_foot(D, x, y)) return false;
  if (useMask && masked_off(D, fi, x, y)) return false;
  return fi === FAM_SWEEPS ? sweeps_stand(D, x, y) : member_stand(D, fi, x, y);
}

// Does a ring the places keep clear lie within the reach of this seed's cluster (and the DISP tiles a displaced member may stand beyond
// it)?
export function masked_near(D, s) {
  const R = Math.ceil(s.rmax + DISP);
  for (let y = s.y - R; y <= s.y + R; y++) for (let x = s.x - R; x <= s.x + R; x++) if (in_map(D.L, x, y) &&
      D.L.mask(D.L.rec, x, y) > 0) return true;
  return false;
}

export function pocket_make() {
  return { blocked: new Uint8Array(W5 * W5), out: new Uint8Array(W5 * W5), qx: new Int32Array(W5 * W5), qy: new Int32Array(W5 * W5), n: 0 };
}

function pk_at(cx, cy, x, y) {
  return (y - cy + R5) * W5 + x - cx + R5;
}

function pk_push(Q, cx, cy, x, y) {
  const k = pk_at(cx, cy, x, y);
  if (Q.blocked[k] || Q.out[k]) return;
  Q.out[k] = 1;
  Q.qx[Q.n] = x;
  Q.qy[Q.n] = y;
  Q.n++;
}

// The tiles of the 11 x 11 look-out's edge that are open, then everything open that can be reached from them by the four steps.
function pk_flood(Q, cx, cy) {
  Q.n = 0;
  for (let i = 0; i < W5; i++) {
    pk_push(Q, cx, cy, cx - R5 + i, cy - R5);
    pk_push(Q, cx, cy, cx - R5 + i, cy + R5);
    pk_push(Q, cx, cy, cx - R5, cy - R5 + i);
    pk_push(Q, cx, cy, cx + R5, cy - R5 + i);
  }
  for (let h = 0; h < Q.n; h++) {
    const qx = Q.qx[h], qy = Q.qy[h];
    if (Math.abs(qx + 1 - cx) <= R5) pk_push(Q, cx, cy, qx + 1, qy);
    if (Math.abs(qx - 1 - cx) <= R5) pk_push(Q, cx, cy, qx - 1, qy);
    if (Math.abs(qy + 1 - cy) <= R5) pk_push(Q, cx, cy, qx, qy + 1);
    if (Math.abs(qy - 1 - cy) <= R5) pk_push(Q, cx, cy, qx, qy - 1);
  }
}

// Would a tile added to a cluster close a pocket: a free tile within two of it that the cluster's trunks (the members mx, my, n) and
// the walls leave no way out of (a 5 x 5 look-out is enough).
export function pocket(D, mx, my, n, cx, cy) {
  const Q = D.pocket;
  Q.blocked.fill(0);
  Q.out.fill(0);
  for (let y = cy - R5; y <= cy + R5; y++) for (let x = cx - R5; x <= cx + R5; x++) if (flags_of(D, x, y) & 1) Q.blocked[pk_at(cx, cy,
      x, y)] = 1;
  for (let i = 0; i < n; i++) if (Math.abs(mx[i] - cx) <= R5 && Math.abs(my[i] - cy) <= R5) Q.blocked[pk_at(cx, cy, mx[i], my[i])] = 1;
  Q.blocked[pk_at(cx, cy, cx, cy)] = 1;
  pk_flood(Q, cx, cy);
  return pk_shut(Q, cx, cy);
}

// Is there a free tile within two of the centre that the flood did not reach?
function pk_shut(Q, cx, cy) {
  for (let y = cy - 2; y <= cy + 2; y++) {
    for (let x = cx - 2; x <= cx + 2; x++) {
      const k = pk_at(cx, cy, x, y);
      if (!Q.blocked[k] && !Q.out[k]) return true;
    }
  }
  return false;
}
