// The zone a plan keeps the scenery off (reference gen7/places.mjs:275-286): over the frame and ZM tiles round it, 2 = nothing at all (a
// spot, one tile round it, the spine), 1 = nothing tall (three tiles round a spot, the heart's sight line and a tile either side), 0 free.
//   land_zone(P, W)   lays P.zone from the plan's spots, sight line and spine (W.srcs[0 .. W.nspine) lists the spine's tiles)
import { PW, PH, ZM, ZW, QUIET } from './plan-k.mjs';

function mark(P, x, y, v) {
  if (x < -ZM || y < -ZM || x >= PW + ZM || y >= PH + ZM) return;
  const k = (y + ZM) * ZW + x + ZM;
  if (P.zone[k] < v) P.zone[k] = v;
}

function mark_rect(P, x0, y0, x1, y1, v) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) mark(P, x, y, v);
}

export function land_zone(P, W) {
  P.zone.fill(0);
  for (let i = 0; i < P.ns; i++) {
    mark_rect(P, P.x[i] - QUIET, P.y[i] - QUIET, P.x[i] + P.w[i] + QUIET, P.y[i] + P.h[i] + QUIET, 1);
    mark_rect(P, P.x[i] - 1, P.y[i] - 1, P.x[i] + P.w[i] + 1, P.y[i] + P.h[i] + 1, 2);
  }
  for (let i = 0; i < P.line.n; i++) mark_rect(P, P.line.x[i] - 1, P.line.y[i] - 1, P.line.x[i] + 2, P.line.y[i] + 2, 1);
  for (let i = 0; i < W.nspine; i++) mark(P, W.srcs[i] % PW, (W.srcs[i] / PW) | 0, 2);
}

// The zone's value for the tile of the frame's own coordinates (x, y), which lies in the frame or ZM tiles round it.
export function zone_at(P, x, y) {
  return P.zone[(y + ZM) * ZW + x + ZM];
}

