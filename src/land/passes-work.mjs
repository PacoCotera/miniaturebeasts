// The scratch and the small helpers the six plain passes share (passes.mjs, passes-2.mjs; reference gen7/place.mjs lines 224-373;
// docs/land-maker-port.md, job 5).
// A window is W x H bytes (7 x 9 cells: 168 x 252 tiles). The work arrays are a record the caller holds, sized for the
// window, so a pass allocates nothing.
export const NVAL = 16;       // the counting passes' slots; a value of 16 or more is lost (the reference counts into 16 slots)
export const R_N = 0;         // the work record's `r`: tiles in the body, then its flags and box
export const R_FLAG = 1;      // dropPools: the body reaches the window's rim; fillPockets: the ground stays
export const R_BIG = 2;       // dropPools: a 3 x 3 block of water is in the body
export const R_X0 = 3;
export const R_X1 = 4;
export const R_Y0 = 5;
export const R_Y1 = 6;

export const DX4 = Int8Array.from([1, -1, 0, 0]);
export const DY4 = Int8Array.from([0, 0, 1, -1]);

// The scratch of the passes for a window of W x H: the copy of the window, the flood's seen flags and queue, the counts, one block, the
// masks of the bays, the flood's numbers.
export function land_work_make(W, H) {
  const n = W * H;
  return {
    w: W, h: H, src: new Uint8Array(n), seen: new Uint8Array(n), q: new Int32Array(n), cnt: new Int16Array(NVAL), blk: new Uint8Array(4),
    mask: new Uint8Array(n), tmp: new Uint8Array(n), ero: new Uint8Array(n), opn: new Uint8Array(n), r: new Int32Array(8),
  };
}

export function clampi(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

// The tile at (x, y) of grid g, the coordinates clamped to the window.
export function at(g, W, H, x, y) {
  return g[clampi(y, 0, H - 1) * W + clampi(x, 0, W - 1)];
}

export function on_rim(x, y, W, H) {
  return x === 0 || y === 0 || x === W - 1 || y === H - 1;
}

// cnt[v]++ for the values the counts hold.
export function count_add(cnt, v) {
  if (v < NVAL) cnt[v]++;
}
