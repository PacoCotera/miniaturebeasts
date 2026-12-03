// The window readers the gates and the pond causeways share (reference gen7/place.mjs lines 381-387: the closures at, walkAt, put and
// cellRegion of openGates, as functions of the gate's record K).
// K is the record of gates.mjs; land_open_gates sets its window view for the call: t (the terrain), W, H, gx0, gy0 (the window's place in
// world tiles) and ford (the water a stream drew, or null).
import { RW, RH, MW, MH, ATLAS } from './realm-k.mjs';
import { TV_SAND, TV_PATH, TV_GRASS, TV_DEEP, TV_WATER, TV_CLIFF, TV_SCRUB, TV_LITTER, TV_FORD } from './terrain-k.mjs';
import { COAST_REACH } from './ctx-k.mjs';
import { land_inland } from './levels-coast.mjs';

// The tile at world (gx, gy) of the array a (the window's terrain or a copy of it), -1 outside the window.
export function gate_at(K, a, gx, gy) {
  const x = gx - K.gx0;
  const y = gy - K.gy0;
  return x < 0 || y < 0 || x >= K.W || y >= K.H ? -1 : a[y * K.W + x];
}

// Ground the walker takes: grass, sand, path, the litter and the grounds above it, scrub, and a cliff that has cliff on all four sides.
export function gate_walk(K, a, gx, gy) {
  const v = gate_at(K, a, gx, gy);
  if (v === TV_GRASS || v === TV_SAND || v === TV_PATH || v >= TV_LITTER || v === TV_SCRUB) return true;
  return v === TV_CLIFF && gate_at(K, a, gx - 1, gy) === TV_CLIFF && gate_at(K, a, gx + 1, gy) === TV_CLIFF
    && gate_at(K, a, gx, gy - 1) === TV_CLIFF && gate_at(K, a, gx, gy + 1) === TV_CLIFF;
}

// A tile a gate never cuts: raised land, deep water, the coast band.
function gate_refuses(v, gx, gy) {
  return v === TV_CLIFF || v === TV_DEEP || land_inland(gx, gy) < COAST_REACH;
}

// Lays `ground` on the tile and marks it as a gate tile; false where the tile is outside the window or refused. Water that a stream
// drew becomes ford.
export function gate_put(K, gx, gy, ground) {
  const x = gx - K.gx0;
  const y = gy - K.gy0;
  if (x < 0 || y < 0 || x >= K.W || y >= K.H) return false;
  const i = y * K.W + x;
  if (gate_refuses(K.t[i], gx, gy)) return false;
  const ford = K.ford !== null && K.ford[i] !== 0 && K.t[i] === TV_WATER;
  K.t[i] = ford ? TV_FORD : ground;
  K.gate[i] = 1;
  return true;
}

// The region record of a world cell, null outside the realm.
export function gate_region(C, cx, cy) {
  if (cx < 0 || cy < 0 || cx >= RW || cy >= RH) return null;
  return C.W.regions[Math.floor(cy / MH) * ATLAS + Math.floor(cx / MW)];
}
