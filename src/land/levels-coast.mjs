// The wandering border line (gen7/levels.mjs:18-46). Along each side the line stands off the straight cell line by o(along) tiles,
// -COAST_IN .. COAST_OUT,
// laid in stretches of 3 tiles, each differing from the one before by 1 or 2. One function of the world tile alone (no seed), so the
// tables are made once when the module loads.
// coastMix ends in a division to a share (a double): kept as the reference has it; the table is Int8 whole numbers.
import { WTW, WTH, BORDER_X, BORDER_Y, COAST_IN, COAST_OUT } from './levels-k.mjs';

const TABLE_BASE = 7001;
const TABLE_STEP = 7919;
const SHARE_BASE = 0.5;
const SHARE_SLOPE = 0.06;
const SHARE_MID = 2.5;
const SHARE_LOW = 0.1;
const SHARE_HIGH = 0.9;
const STRETCH = 3;
const COAST_SIDES = [WTH, WTH, WTW, WTW];

// A hash of (a, b) and a stream number to a share in [0, 1).
function coast_mix(a, b, s) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + s, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// The next offset from o: a step of 1 or 2 the way the hash says, turned round when it leaves the band, kept when both leave it.
function coast_step(o, k, s) {
  const mag = coast_mix(k, 13, s) < 0.5 ? 1 : 2;
  const pull = Math.max(SHARE_LOW, Math.min(SHARE_HIGH, SHARE_BASE + (o - SHARE_MID) * SHARE_SLOPE));
  const sg = coast_mix(k, 17, s) < pull ? -1 : 1;
  let o2 = o + sg * mag;
  if (o2 > COAST_OUT || o2 < -COAST_IN) o2 = o - sg * mag;
  if (o2 > COAST_OUT || o2 < -COAST_IN) o2 = o;
  return o2;
}

function coast_fill(tb, side, n) {
  const s = TABLE_BASE + side * TABLE_STEP;
  let o = Math.floor(coast_mix(1, 2, s) * (COAST_IN + COAST_OUT + 1)) - COAST_IN;
  let pos = 0;
  for (let k = 0; pos < n; k++) {
    o = coast_step(o, k, s);
    for (let j = 0; j < STRETCH && pos < n; j++) tb[pos++] = o;
  }
}

const TB = [new Int8Array(WTH), new Int8Array(WTH), new Int8Array(WTW), new Int8Array(WTW)];
for (let side = 0; side < 4; side++) coast_fill(TB[side], side, COAST_SIDES[side]);

function along_of(tb, a) {
  return tb[a < 0 ? 0 : a >= tb.length ? tb.length - 1 : a];
}

// The side nearest the tile (0 west, 1 east, 2 north, 3 south): out[0] = the tiles to the wandering line from it, out[1] = the side;
// returns out[0].
export function land_coast_side(gx, gy, out) {
  const dW = gx - BORDER_X - along_of(TB[0], gy);
  const dE = WTW - 1 - BORDER_X - gx - along_of(TB[1], gy);
  const dN = gy - BORDER_Y - along_of(TB[2], gx);
  const dS = WTH - 1 - BORDER_Y - gy - along_of(TB[3], gx);
  const m = Math.min(dW, dE, dN, dS);
  out[0] = m;
  out[1] = m === dW ? 0 : m === dE ? 1 : m === dN ? 2 : 3;
  return m;
}

const SCRATCH = new Int32Array(2);
const FAR = 40;

// The tiles from the border line to the tile (gx, gy): 0 on the first tile past the line, negative in the sea and beyond the realm.
export function land_inland(gx, gy) {
  const m = Math.min(gx - BORDER_X, WTW - 1 - BORDER_X - gx, gy - BORDER_Y, WTH - 1 - BORDER_Y - gy);
  return m >= FAR ? m : land_coast_side(gx, gy, SCRATCH);
}

// The offset table of a side, a copy of one entry (the checker and the tests read it).
export function land_coast_offset(side, along) {
  return along_of(TB[side], along);
}
